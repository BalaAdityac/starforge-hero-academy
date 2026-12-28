import React, { useMemo, useRef, useState } from 'react'
import { ShieldCheck, Sparkles, Upload, Volume2, X } from 'lucide-react'
import type { HeroDefinition } from '../types'
import {
  CUSTOM_HERO_COLORS,
  CUSTOM_HERO_EMOJIS,
  CUSTOM_HERO_VOICES,
  buildCustomHeroPoster,
  resizeAvatarFile,
} from '../lib/customHero'
import { speakAsHero } from '../lib/speech'
import { sfxCorrect, sfxZap } from '../lib/sfx'

interface CreateHeroModalProps {
  open: boolean
  onClose: () => void
  onSaveHero: (hero: HeroDefinition) => void
}

export function CreateHeroModal({ open, onClose, onSaveHero }: CreateHeroModalProps) {
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [teachingStyle, setTeachingStyle] = useState('')
  const [colorIdx, setColorIdx] = useState(0)
  const [emoji, setEmoji] = useState(CUSTOM_HERO_EMOJIS[0])
  const [voiceKey, setVoiceKey] = useState('iron-man')
  const [uploadedAvatar, setUploadedAvatar] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const theme = CUSTOM_HERO_COLORS[colorIdx] || CUSTOM_HERO_COLORS[0]

  const previewPoster = useMemo(
    () =>
      uploadedAvatar ||
      buildCustomHeroPoster(name || 'Your Hero', emoji, theme.accent, theme.secondary),
    [uploadedAvatar, name, emoji, theme.accent, theme.secondary]
  )

  if (!open) return null

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    try {
      const resized = await resizeAvatarFile(file)
      setUploadedAvatar(resized)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load that image.')
    }
  }

  const handlePreviewVoice = async () => {
    setPreviewing(true)
    sfxZap()
    const line = `Greetings, explorer! I am ${name.trim() || 'your custom hero'}, ready to guide your next space mission!`
    await speakAsHero(voiceKey, line, {
      onEnd: () => setPreviewing(false),
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = name.trim()
    if (cleanName.length < 2) {
      setError('Give your hero a cool name (at least 2 letters)!')
      return
    }
    const cleanTitle = title.trim() || 'Custom Hero Mentor'
    const cleanStyle =
      teachingStyle.trim() ||
      'Friendly, curious, encouraging mentor who uses fun everyday examples.'

    const id = `custom-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}-${Date.now().toString(36)}`
    const hero: HeroDefinition = {
      id,
      name: cleanName.slice(0, 32),
      title: cleanTitle.slice(0, 40),
      tagline: cleanStyle.slice(0, 120),
      accent_color: theme.accent,
      secondary_color: theme.secondary,
      avatar_url: previewPoster,
      badge_emoji: emoji,
      sample_style: cleanStyle.slice(0, 220),
      is_custom: true,
      voice_key: voiceKey,
    }
    sfxCorrect()
    onSaveHero(hero)
    // Reset for next hero
    setName('')
    setTitle('')
    setTeachingStyle('')
    setUploadedAvatar(null)
    setError(null)
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create your own hero mentor"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#050814]/82 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="comic-panel mx-auto my-4 w-full max-w-2xl overflow-hidden rounded-3xl bg-[#131B3A] text-[#F8FAFC]">
        {/* Header */}
        <div
          className="comic-halftone flex items-center justify-between gap-3 border-b-4 border-[#050814] p-4 sm:p-5"
          style={{ backgroundColor: theme.accent }}
        >
          <div>
            <div className="inline-flex items-center gap-1.5 border-2 border-[#050814] bg-[#050814] px-2.5 py-0.5 text-[11px] font-black uppercase text-[#FDE047]">
              <Sparkles className="h-3.5 w-3.5" />
              StarForge Hero Lab
            </div>
            <h2 className="font-comic mt-1 text-3xl leading-none text-[#050814]">
              Create Your Own Mentor!
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hero creator"
            className="tap-target flex items-center justify-center rounded-xl border-[3px] border-[#050814] bg-[#FFFDF4] text-[#050814] hover:bg-[#050814] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 p-4 sm:grid-cols-[200px_1fr] sm:p-6">
          {/* Live Comic Poster Preview */}
          <div className="flex flex-col items-center gap-3">
            <img
              src={previewPoster}
              alt="Custom hero preview"
              className="comic-panel aspect-square w-44 rounded-2xl bg-[#050814] object-cover sm:w-full"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handlePhotoUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="tap-target inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-[#F8FAFC] hover:border-[#F5B942]"
            >
              <Upload className="h-4 w-4" />
              {uploadedAvatar ? 'Change Photo' : 'Upload Hero Art'}
            </button>
            {uploadedAvatar && (
              <button
                type="button"
                onClick={() => setUploadedAvatar(null)}
                className="text-xs font-bold text-[#C6D2F0] hover:text-[#FB7185]"
              >
                Use Comic Poster
              </button>
            )}
            <p className="text-center text-[11px] leading-snug text-[#C6D2F0]/80">
              <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[#2DD4BF]" />
              Saved only on this device. No real names or photos of yourself!
            </p>
          </div>

          {/* Fields */}
          <div className="flex flex-col gap-3.5">
            <div>
              <label htmlFor="custom-hero-name" className="text-xs font-extrabold uppercase text-[#C6D2F0]">
                Hero Name *
              </label>
              <input
                id="custom-hero-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={32}
                placeholder='e.g. "Captain Pizza", "Astro Cat", "Dr. Comet"'
                className="tap-target mt-1 w-full rounded-xl border border-white/20 bg-[#0B1026] px-3.5 py-2 text-sm font-bold text-[#F8FAFC] focus:border-[#F5B942]"
              />
            </div>

            <div>
              <label htmlFor="custom-hero-title" className="text-xs font-extrabold uppercase text-[#C6D2F0]">
                Hero Title
              </label>
              <input
                id="custom-hero-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={40}
                placeholder='e.g. "Space Chef" or "Math Wizard"'
                className="tap-target mt-1 w-full rounded-xl border border-white/20 bg-[#0B1026] px-3.5 py-2 text-sm text-[#F8FAFC] focus:border-[#F5B942]"
              />
            </div>

            <div>
              <label htmlFor="custom-hero-style" className="text-xs font-extrabold uppercase text-[#C6D2F0]">
                How Should They Teach?
              </label>
              <textarea
                id="custom-hero-style"
                rows={2}
                value={teachingStyle}
                onChange={(e) => setTeachingStyle(e.target.value)}
                maxLength={220}
                placeholder='e.g. "Explains using cricket matches, silly jokes, and cool lab experiments!"'
                className="mt-1 w-full rounded-xl border border-white/20 bg-[#0B1026] px-3.5 py-2 text-sm text-[#F8FAFC] focus:border-[#F5B942]"
              />
            </div>

            {/* Voice Picker + Live Audition */}
            <div>
              <label htmlFor="custom-hero-voice" className="text-xs font-extrabold uppercase text-[#C6D2F0]">
                Hero Neural Voice
              </label>
              <div className="mt-1 flex gap-2">
                <select
                  id="custom-hero-voice"
                  value={voiceKey}
                  onChange={(e) => setVoiceKey(e.target.value)}
                  className="tap-target min-w-0 flex-1 rounded-xl border border-white/20 bg-[#0B1026] px-3 text-sm font-bold text-[#F8FAFC] focus:border-[#F5B942]"
                >
                  {CUSTOM_HERO_VOICES.map((v) => (
                    <option key={v.key} value={v.key}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handlePreviewVoice()}
                  disabled={previewing}
                  className="tap-target inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-3 text-xs font-extrabold text-[#0B1026] hover:brightness-110 disabled:opacity-50"
                >
                  <Volume2 className="h-4 w-4" />
                  {previewing ? 'Playing…' : 'Test'}
                </button>
              </div>
            </div>

            {/* Colors & Emoji */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-xs font-extrabold uppercase text-[#C6D2F0]">Theme Color</div>
                <div className="flex flex-wrap gap-1.5">
                  {CUSTOM_HERO_COLORS.map((c, idx) => (
                    <button
                      key={c.name}
                      type="button"
                      title={c.name}
                      aria-label={c.name}
                      aria-pressed={idx === colorIdx}
                      onClick={() => setColorIdx(idx)}
                      className={`h-8 w-8 rounded-full border-2 transition ${
                        idx === colorIdx ? 'scale-110 border-white shadow-lg' : 'border-black/40'
                      }`}
                      style={{ backgroundColor: c.accent }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs font-extrabold uppercase text-[#C6D2F0]">Badge Icon</div>
                <div className="flex flex-wrap gap-1">
                  {CUSTOM_HERO_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      aria-pressed={emoji === em}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base transition ${
                        emoji === em
                          ? 'border-[#F5B942] bg-[#F5B942]/25'
                          : 'border-white/10 bg-[#0B1026]/70 hover:border-white/30'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#FB7185]/60 bg-[#FB7185]/15 px-3 py-2 text-xs font-bold text-[#F8FAFC]"
              >
                {error}
              </div>
            )}

            <div className="mt-1 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="tap-target rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-sm font-bold text-[#C6D2F0] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="tap-target comic-badge inline-flex items-center gap-2 rounded-xl bg-[#F5B942] px-5 py-2 font-comic text-xl tracking-wide text-[#050814] hover:brightness-110"
              >
                <Sparkles className="h-4 w-4" />
                Save My Hero!
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
