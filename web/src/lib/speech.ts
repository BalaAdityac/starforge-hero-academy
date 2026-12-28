/**
 * Zero-delay, autoplay-safe hero voice engine for StarForge.
 *
 * Fixes both root causes of audio delay / silent playback:
 * 1. Background preloading (`preloadHeroSpeech`) caches MP3 blobs in memory BEFORE Play is clicked.
 * 2. One persistent unlocked HTMLAudioElement primed inside the user's click gesture (`unlockAudio`)
 *    prevents Safari / Chrome / mobile browsers from blocking `audio.play()` after async fetches.
 * 3. Monotonic `playbackSeq` eliminates race conditions across rapid scene switches & StrictMode.
 * 4. Deduplicated in-flight fetches + 4.5s timeout fall back cleanly to browser speechSynthesis.
 */

const audioBlobCache = new Map<string, string>()
const pendingFetches = new Map<string, Promise<string | null>>()

let sharedAudio: HTMLAudioElement | null = null
let activeSeq = 0

// Tiny valid silent WAV (44 bytes) used to unlock browser audio inside a click gesture
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'

function getSharedAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
  if (!sharedAudio) {
    sharedAudio = new Audio()
    sharedAudio.preload = 'auto'
  }
  return sharedAudio
}

/**
 * Call synchronously inside any Play/Click handler to unlock HTMLAudioElement
 * autoplay permission before async fetches finish.
 */
export function unlockAudio(): void {
  const audio = getSharedAudio()
  if (!audio) return
  if (audio.dataset.unlocked === '1') return
  try {
    audio.src = SILENT_WAV_DATA_URI
    audio.muted = true
    const p = audio.play()
    if (p && typeof p.then === 'function') {
      p.then(() => {
        audio.pause()
        audio.currentTime = 0
        audio.muted = false
        audio.dataset.unlocked = '1'
      }).catch(() => {
        audio.muted = false
      })
    } else {
      audio.muted = false
      audio.dataset.unlocked = '1'
    }
  } catch {
    audio.muted = false
  }
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && ('Audio' in window || 'speechSynthesis' in window)
}

export function stopSpeaking(): void {
  activeSeq += 1
  if (sharedAudio) {
    try {
      sharedAudio.onended = null
      sharedAudio.onerror = null
      sharedAudio.pause()
      sharedAudio.currentTime = 0
    } catch {
      // Ignore pause race
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // Ignore synth errors in restricted browsers
    }
  }
}

function makeKey(heroId: string, text: string): string {
  return `${heroId}|${text.trim().slice(0, 600)}`
}

export function isSpeechCached(heroId: string, text: string): boolean {
  if (!text.trim()) return false
  return audioBlobCache.has(makeKey(heroId, text))
}

/**
 * Prefetch and cache a scene's neural voiceover MP3 in memory without interrupting playback.
 * Deduplicates simultaneous calls for the same hero/text pair.
 */
export function preloadHeroSpeech(heroId: string, text: string): Promise<string | null> {
  const clean = text.trim().slice(0, 600)
  if (!clean || typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null)
  }
  const key = makeKey(heroId, clean)
  const cached = audioBlobCache.get(key)
  if (cached) return Promise.resolve(cached)

  const existing = pendingFetches.get(key)
  if (existing) return existing

  const promise = (async (): Promise<string | null> => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 14000)
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hero_id: heroId, text: clean }),
        signal: controller.signal,
      })
      if (!res.ok) return null
      const blob = await res.blob()
      if (blob.size < 256) return null
      const blobUrl = URL.createObjectURL(blob)
      // Keep memory footprint bounded on Lenovo G50-80 (max ~24 clips)
      if (audioBlobCache.size >= 24) {
        const oldestKey = audioBlobCache.keys().next().value
        if (oldestKey) {
          const oldUrl = audioBlobCache.get(oldestKey)
          if (oldUrl) URL.revokeObjectURL(oldUrl)
          audioBlobCache.delete(oldestKey)
        }
      }
      audioBlobCache.set(key, blobUrl)
      return blobUrl
    } catch {
      return null
    } finally {
      window.clearTimeout(timer)
      pendingFetches.delete(key)
    }
  })()

  pendingFetches.set(key, promise)
  return promise
}

export function speakText(text: string, onEnd?: () => void, seq?: number): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onEnd?.()
    return
  }
  try {
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.rate = 0.98
    utter.pitch = 1.03
    const voices = window.speechSynthesis.getVoices()
    const preferred =
      voices.find((v) => v.lang.startsWith('en') && /natural|google|samantha|aria/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en'))
    if (preferred) utter.voice = preferred
    const finish = () => {
      if (seq === undefined || seq === activeSeq) onEnd?.()
    }
    utter.onend = finish
    utter.onerror = finish
    window.speechSynthesis.speak(utter)
  } catch {
    onEnd?.()
  }
}

/**
 * Play realistic character-tuned neural voiceover with instant cached replay,
 * pre-unlocked audio playback, race-safe sequencing, and quick fallback to
 * browser speechSynthesis if /api/tts stalls beyond 4.5 seconds.
 */
export async function speakAsHero(
  heroId: string,
  text: string,
  options?: {
    onStart?: (source: 'neural' | 'browser') => void
    onLoading?: () => void
    onEnd?: () => void
  }
): Promise<void> {
  const clean = text.trim().slice(0, 600)
  if (!clean) {
    options?.onEnd?.()
    return
  }

  stopSpeaking()
  const mySeq = activeSeq
  const key = makeKey(heroId, clean)

  let blobUrl = audioBlobCache.get(key) || null
  if (!blobUrl) {
    options?.onLoading?.()
    const timeoutFallback = new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 4500)
    })
    blobUrl = await Promise.race([preloadHeroSpeech(heroId, clean), timeoutFallback])
  }

  // Another Play/Stop/Scene change superseded this request
  if (mySeq !== activeSeq) return

  if (blobUrl) {
    const audio = getSharedAudio()
    if (audio) {
      try {
        audio.onended = () => {
          if (mySeq === activeSeq) options?.onEnd?.()
        }
        audio.onerror = () => {
          if (mySeq !== activeSeq) return
          options?.onStart?.('browser')
          speakText(clean, options?.onEnd, mySeq)
        }
        audio.src = blobUrl
        audio.currentTime = 0
        audio.muted = false
        options?.onStart?.('neural')
        await audio.play()
        return
      } catch {
        // Fall through to browser speechSynthesis if autoplay or decode fails
        if (mySeq !== activeSeq) return
      }
    }
  }

  if (mySeq !== activeSeq) return
  options?.onStart?.('browser')
  speakText(clean, options?.onEnd, mySeq)
}

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
  results: {
    0: SpeechRecognitionResultLike
  }
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

export function canListen(): boolean {
  return getRecognitionCtor() !== null
}

export function startVoiceCapture(
  onTranscript: (text: string) => void,
  onDone: () => void
): (() => void) | null {
  const Ctor = getRecognitionCtor()
  if (!Ctor) {
    onDone()
    return null
  }
  const recognition = new Ctor()
  recognition.lang = 'en-US'
  recognition.interimResults = false
  recognition.maxAlternatives = 1
  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || ''
    if (transcript.trim()) onTranscript(transcript.trim())
  }
  recognition.onerror = () => onDone()
  recognition.onend = () => onDone()
  try {
    recognition.start()
  } catch {
    onDone()
    return null
  }
  return () => {
    try {
      recognition.stop()
    } catch {
      // Ignore stop race
    }
  }
}
