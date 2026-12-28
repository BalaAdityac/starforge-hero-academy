/**
 * Lightweight procedural Web Audio SFX engine inspired by sound-effects skill recipes.
 * Zero external MP3 downloads, works 100% offline, ultra-low CPU/memory for Lenovo G50-80.
 */

let audioCtx: AudioContext | null = null
let sfxEnabled = true

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabled = enabled
}

export function isSfxEnabled(): boolean {
  return sfxEnabled
}

function getCtx(): AudioContext | null {
  if (!sfxEnabled || typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      audioCtx = new Ctor()
    } catch {
      return null
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
  delaySec = 0
): void {
  const ctx = getCtx()
  if (!ctx) return
  try {
    const now = ctx.currentTime + delaySec
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freqStart, now)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + durationSec + 0.02)
  } catch {
    // Ignore audio context autoplay restrictions silently
  }
}

function playNoiseBurst(durationSec: number, filterFreqStart: number, filterFreqEnd: number, gainPeak: number): void {
  const ctx = getCtx()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec))
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(filterFreqStart, now)
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreqEnd), now + durationSec)
    filter.Q.value = 2.2

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

    source.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    source.start(now)
    source.stop(now + durationSec + 0.02)
  } catch {
    // Ignore restricted audio context
  }
}

/** Tactile comic button snap */
export function sfxClick(): void {
  playTone(540, 260, 0.06, 'triangle', 0.08)
}

/** Motion-comic panel whoosh transition */
export function sfxWhoosh(): void {
  playNoiseBurst(0.24, 340, 1950, 0.14)
  playTone(190, 420, 0.18, 'sine', 0.05)
}

/** Comic SFX slam impact thump */
export function sfxImpact(): void {
  playTone(165, 42, 0.19, 'sine', 0.18)
  playNoiseBurst(0.09, 900, 220, 0.1)
}

/** Hero energy zap (Ask Hero drawer / SFX stamp) */
export function sfxZap(): void {
  playTone(980, 280, 0.16, 'sawtooth', 0.06)
  playTone(1420, 460, 0.12, 'triangle', 0.05, 0.03)
}

/** Heroic ascending triad chime on correct quiz answer */
export function sfxCorrect(): void {
  playTone(523.25, 523.25, 0.16, 'triangle', 0.12, 0)
  playTone(659.25, 659.25, 0.16, 'triangle', 0.12, 0.09)
  playTone(783.99, 783.99, 0.22, 'triangle', 0.14, 0.18)
  playTone(1046.5, 1046.5, 0.34, 'sine', 0.13, 0.27)
}

/** Gentle encouraging boop on wrong answer */
export function sfxWrong(): void {
  playTone(280, 220, 0.14, 'triangle', 0.1, 0)
  playTone(220, 175, 0.2, 'sine', 0.09, 0.12)
}

/** Triumphant mission complete / badge unlock fanfare */
export function sfxVictory(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
  notes.forEach((n, idx) => {
    playTone(n, n, idx === notes.length - 1 ? 0.55 : 0.18, 'triangle', 0.12, idx * 0.085)
  })
}

/** Short signature intro sting tailored to each mentor archetype (100% offline Web Audio). */
export function sfxHeroSting(heroId: string): void {
  switch (heroId) {
    case 'iron-man':
      // Metallic arc-reactor power-up hum + bright chime
      playTone(220, 880, 0.28, 'sine', 0.08, 0)
      playTone(440, 1320, 0.24, 'triangle', 0.06, 0.06)
      playTone(1760, 1760, 0.12, 'sine', 0.04, 0.22)
      break
    case 'thor':
      // Low thunder rumble + crisp electric snap
      playNoiseBurst(0.32, 260, 85, 0.16)
      playTone(110, 48, 0.3, 'sawtooth', 0.08, 0)
      playTone(660, 220, 0.09, 'square', 0.03, 0.04)
      break
    case 'captain-america':
      // Noble brassy triad ping
      playTone(392, 392, 0.16, 'triangle', 0.09, 0)
      playTone(493.88, 493.88, 0.16, 'triangle', 0.09, 0.09)
      playTone(587.33, 587.33, 0.28, 'triangle', 0.11, 0.18)
      break
    case 'doctor-doom':
      // Deep regal emerald minor resonance
      playTone(146.83, 146.83, 0.38, 'sawtooth', 0.05, 0)
      playTone(174.61, 174.61, 0.34, 'triangle', 0.07, 0.08)
      playTone(220, 196, 0.32, 'sine', 0.08, 0.16)
      break
    case 'spider-man':
      // Quick elastic web-zip
      playNoiseBurst(0.11, 1800, 4200, 0.09)
      playTone(420, 1180, 0.12, 'sine', 0.07, 0.02)
      playTone(880, 560, 0.08, 'triangle', 0.05, 0.11)
      break
    case 'captain-marvel':
      // Radiant cosmic shimmer chord
      playTone(587.33, 880, 0.28, 'sine', 0.07, 0)
      playTone(880, 1174.66, 0.28, 'triangle', 0.06, 0.06)
      playTone(1318.5, 1318.5, 0.34, 'sine', 0.05, 0.14)
      break
    case 'black-panther':
      // Stealthy vibranium pulse
      playTone(196, 98, 0.24, 'sine', 0.11, 0)
      playTone(392, 293.66, 0.18, 'triangle', 0.07, 0.08)
      playTone(784, 784, 0.14, 'sine', 0.04, 0.16)
      break
    case 'hulk':
      // Deep grounded bass thump
      playTone(130, 38, 0.28, 'sine', 0.18, 0)
      playNoiseBurst(0.14, 420, 110, 0.11)
      break
    default:
      sfxImpact()
      break
  }
}
