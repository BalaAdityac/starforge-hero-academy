const audioBlobCache = new Map<string, string>()
let activeAudio: HTMLAudioElement | null = null
let activeAbort: AbortController | null = null

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && ('Audio' in window || 'speechSynthesis' in window)
}

export function stopSpeaking(): void {
  if (activeAbort) {
    activeAbort.abort()
    activeAbort = null
  }
  if (activeAudio) {
    try {
      activeAudio.pause()
      activeAudio.currentTime = 0
    } catch {
      // Ignore pause race
    }
    activeAudio = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // Ignore synth errors in restricted browsers
    }
  }
}

export function speakText(text: string, onEnd?: () => void): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onEnd?.()
    return
  }
  stopSpeaking()
  try {
    const utter = new SpeechSynthesisUtterance(text)
    utter.rate = 0.98
    utter.pitch = 1.03
    const voices = window.speechSynthesis.getVoices()
    const preferred =
      voices.find((v) => v.lang.startsWith('en') && /natural|google|samantha|aria/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en'))
    if (preferred) {
      utter.voice = preferred
    }
    if (onEnd) {
      utter.onend = onEnd
      utter.onerror = onEnd
    }
    window.speechSynthesis.speak(utter)
  } catch {
    onEnd?.()
  }
}

/**
 * Play realistic character-tuned neural voiceover via POST /api/tts (edge-tts).
 * Caches blob URLs in memory for instant replay, and falls back smoothly to
 * browser speechSynthesis when offline or unavailable.
 */
export async function speakAsHero(
  heroId: string,
  text: string,
  options?: {
    onStart?: (source: 'neural' | 'browser') => void
    onEnd?: () => void
  }
): Promise<void> {
  const clean = text.trim()
  if (!clean) {
    options?.onEnd?.()
    return
  }
  stopSpeaking()

  const cacheKey = `${heroId}|${clean}`
  let blobUrl = audioBlobCache.get(cacheKey)

  if (!blobUrl) {
    const controller = new AbortController()
    activeAbort = controller
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hero_id: heroId, text: clean.slice(0, 600) }),
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`TTS HTTP ${res.status}`)
      const blob = await res.blob()
      if (blob.size < 256) throw new Error('Empty TTS audio')
      blobUrl = URL.createObjectURL(blob)
      audioBlobCache.set(cacheKey, blobUrl)
    } catch {
      if (controller.signal.aborted) return
      options?.onStart?.('browser')
      speakText(clean, options?.onEnd)
      return
    } finally {
      if (activeAbort === controller) activeAbort = null
    }
  }

  try {
    const audio = new Audio(blobUrl)
    activeAudio = audio
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null
      options?.onEnd?.()
    }
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null
      options?.onStart?.('browser')
      speakText(clean, options?.onEnd)
    }
    options?.onStart?.('neural')
    await audio.play()
  } catch {
    options?.onStart?.('browser')
    speakText(clean, options?.onEnd)
  }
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
