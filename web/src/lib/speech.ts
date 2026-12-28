export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function stopSpeaking(): void {
  if (!canSpeak()) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    // Ignore synth errors in restricted browsers
  }
}

export function speakText(text: string, onEnd?: () => void): void {
  if (!canSpeak() || !text.trim()) {
    onEnd?.()
    return
  }
  stopSpeaking()
  try {
    const utter = new SpeechSynthesisUtterance(text)
    utter.rate = 0.96
    utter.pitch = 1.06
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
