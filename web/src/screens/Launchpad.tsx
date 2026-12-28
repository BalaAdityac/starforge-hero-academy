import React, { useEffect, useRef, useState } from 'react'
import { Camera, Compass, Dices, FileText, Plus, Rocket, RotateCcw, ShieldCheck, Sparkles, Trash2, Upload, X } from 'lucide-react'
import {
  STARTER_TOPICS,
  type AgeBand,
  type ExplorerProfile,
  type HeroDefinition,
} from '../types'
import { generateRandomCallsign } from '../lib/db'
import { resizeAvatarFile } from '../lib/customHero'
import { CreateHeroModal } from '../components/CreateHeroModal'

interface LaunchpadProps {
  profile: ExplorerProfile
  heroes: HeroDefinition[]
  heroOverrides: Record<string, string>
  launching: boolean
  errorMessage: string | null
  onUpdateProfile: (patch: Partial<ExplorerProfile>) => void
  onLaunchMission: (topic: string) => void
  onLaunchPdfMission: (file: File, topicHint: string) => void
  onAddCustomHero: (hero: HeroDefinition) => void
  onDeleteCustomHero: (heroId: string) => void
  onSwapHeroPortrait: (heroId: string, dataUrl: string) => void
  onResetHeroPortrait: (heroId: string) => void
}

const AGE_BANDS: Array<{ value: AgeBand; label: string; desc: string }> = [
  { value: '6-8', label: '6–8', desc: 'Junior Cadet' },
  { value: '9-12', label: '9–12', desc: 'Star Explorer' },
  { value: '13+', label: '13+', desc: 'Orbit Pilot' },
]

const LOADING_MESSAGES = [
  'Charging warp drive…',
  'Scanning pages & NASA archives…',
  'Calling your hero to ink comic panels…',
  'Building interactive checkpoints…',
]

export function Launchpad({
  profile,
  heroes,
  heroOverrides,
  launching,
  errorMessage,
  onUpdateProfile,
  onLaunchMission,
  onLaunchPdfMission,
  onAddCustomHero,
  onDeleteCustomHero,
  onSwapHeroPortrait,
  onResetHeroPortrait,
}: LaunchpadProps) {
  const [topic, setTopic] = useState('')
  const [loadingIdx, setLoadingIdx] = useState(0)
  const [creatorOpen, setCreatorOpen] = useState(false)
  const [inputMode, setInputMode] = useState<'topic' | 'pdf'>('topic')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfHint, setPdfHint] = useState('')
  const [pdfError, setPdfError] = useState<string | null>(null)
  const [portraitNote, setPortraitNote] = useState<string | null>(null)
  const pdfInputRef = useRef<HTMLInputElement>(null)
  const portraitInputRef = useRef<HTMLInputElement>(null)
  const portraitTargetIdRef = useRef<string | null>(null)

  const handlePortraitFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const targetId = portraitTargetIdRef.current
    e.target.value = ''
    if (!file || !targetId) return
    try {
      const dataUrl = await resizeAvatarFile(file)
      onSwapHeroPortrait(targetId, dataUrl)
      setPortraitNote('Portrait saved locally on this device only.')
      window.setTimeout(() => setPortraitNote(null), 3500)
    } catch (err) {
      setPortraitNote(err instanceof Error ? err.message : 'Could not load image.')
    }
  }

  useEffect(() => {
    if (!launching) {
      setLoadingIdx(0)
      return
    }
    const timer = window.setInterval(() => {
      setLoadingIdx((prev) => (prev + 1) % LOADING_MESSAGES.length)
    }, 1600)
    return () => window.clearInterval(timer)
  }, [launching])

  const selectedHero = heroes.find((h) => h.id === profile.preferred_hero_id) || heroes[0]

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!topic.trim() || launching) return
    onLaunchMission(topic.trim())
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-8">
      {/* Hero Banner */}
      <section className="deck-card star-backdrop relative overflow-hidden rounded-3xl p-5 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <h1 className="font-display text-3xl font-bold leading-tight text-[#F8FAFC] sm:text-5xl">
              Pick a hero. Launch a space mission.
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#C6D2F0] sm:text-lg">
              Choose your mentor and any topic you're curious about. Learn with real space
              photography, illustrated PPT slides with full explanations, hero voice narration, and
              quick star checkpoints—no account needed.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#2DD4BF]/12 px-3.5 py-1.5 text-xs font-bold text-[#2DD4BF]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Zero personal info · Safe callsign only
            </div>
          </div>

          {/* Anonymous Callsign Card */}
          <div className="flex shrink-0 flex-col gap-3 rounded-2xl border border-white/15 bg-[#0B1026]/80 p-4 sm:min-w-[240px]">
            <span className="text-xs font-bold uppercase tracking-wider text-[#C6D2F0]">
              Explorer Callsign
            </span>
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                aria-label="Anonymous explorer callsign"
                value={profile.callsign}
                maxLength={24}
                onChange={(e) => onUpdateProfile({ callsign: e.target.value })}
                className="tap-target min-w-0 flex-1 rounded-xl border border-white/15 bg-[#131B3A] px-3 text-base font-bold text-[#F5B942] focus:border-[#F5B942]"
              />
              <button
                type="button"
                onClick={() => onUpdateProfile({ callsign: generateRandomCallsign() })}
                aria-label="Generate random space callsign"
                title="Roll a new callsign"
                className="tap-target flex shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#F8FAFC] transition hover:bg-[#F5B942] hover:text-[#0B1026]"
              >
                <Dices className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-[#C6D2F0]/80">Never use your real name or email.</p>
          </div>
        </div>
      </section>

      {/* Step 1: Age Band */}
      <section aria-labelledby="age-heading" className="deck-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="age-heading" className="font-display text-xl font-bold text-[#F8FAFC]">
              1. Crew Age Band
            </h2>
            <p className="text-sm text-[#C6D2F0]">We adjust sentences and examples to fit you.</p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-3" role="radiogroup" aria-label="Age band">
            {AGE_BANDS.map((band) => {
              const active = profile.age_band === band.value
              return (
                <button
                  key={band.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onUpdateProfile({ age_band: band.value })}
                  className={`tap-target flex flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-center transition sm:min-w-[106px] ${
                    active
                      ? 'border-[#F5B942] bg-[#F5B942] text-[#0B1026] shadow-lg'
                      : 'border-white/15 bg-[#0B1026]/60 text-[#F8FAFC] hover:border-white/35'
                  }`}
                >
                  <span className="font-display text-base font-bold sm:text-lg">{band.label}</span>
                  <span
                    className={`text-[11px] font-bold ${
                      active ? 'text-[#0B1026]/80' : 'text-[#C6D2F0]'
                    }`}
                  >
                    {band.desc}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* Step 2: Hero Mentor Picker */}
      <section aria-labelledby="hero-heading">
        <input
          ref={portraitInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label="Upload custom local portrait image"
          onChange={(e) => void handlePortraitFile(e)}
        />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="hero-heading" className="font-display text-xl font-bold text-[#F8FAFC]">
              2. Choose Your Hero Mentor
            </h2>
            <span className="text-[11px] font-semibold text-[#C6D2F0]/80">
              Tap 📷 on any card to swap your own local portrait
            </span>
          </div>
          {selectedHero && (
            <span className="text-sm font-bold" style={{ color: selectedHero.accent_color }}>
              Co-pilot: {selectedHero.name}
            </span>
          )}
        </div>
        {portraitNote && (
          <div
            role="status"
            className="mb-3 rounded-xl border border-[#2DD4BF]/40 bg-[#2DD4BF]/12 px-3 py-1.5 text-xs font-bold text-[#2DD4BF]"
          >
            {portraitNote}
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {heroes.map((hero) => {
            const active = profile.preferred_hero_id === hero.id
            const hasOverride = !hero.is_custom && Boolean(heroOverrides[hero.id])
            return (
              <div
                key={hero.id}
                className={`group relative flex h-full flex-col items-start gap-3 rounded-3xl border p-4 text-left transition ${
                  active
                    ? 'bg-[#1A244B] shadow-xl'
                    : 'bg-[#131B3A]/90 border-white/12 hover:border-white/30 hover:bg-[#1A244B]/80'
                }`}
                style={{
                  borderColor: active ? hero.accent_color : undefined,
                  borderWidth: active ? 2 : 1,
                }}
              >
                <div className="relative w-full overflow-hidden rounded-2xl bg-[#0B1026]">
                  <button
                    type="button"
                    onClick={() => onUpdateProfile({ preferred_hero_id: hero.id })}
                    aria-pressed={active}
                    aria-label={`Select ${hero.name}, ${hero.title}`}
                    className="block w-full overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B942]"
                  >
                    <img
                      src={hero.avatar_url}
                      alt={`${hero.name}, ${hero.title}`}
                      className={`aspect-square w-full object-cover transition duration-300 ${
                        profile.calm_mode ? '' : 'group-hover:scale-105'
                      }`}
                    />
                  </button>
                  {hero.is_custom && (
                    <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-[#050814]/85 px-2 py-0.5 text-[10px] font-black uppercase text-[#FDE047]">
                      Custom
                    </span>
                  )}
                  {active && (
                    <span
                      className="pointer-events-none absolute right-2 top-2 rounded-full px-2.5 py-1 text-xs font-extrabold text-[#0B1026]"
                      style={{ backgroundColor: hero.accent_color }}
                    >
                      ✓ Selected
                    </span>
                  )}
                  {!hero.is_custom && (
                    <div className="absolute bottom-2 right-2 flex items-center gap-1">
                      {hasOverride && (
                        <button
                          type="button"
                          onClick={() => onResetHeroPortrait(hero.id)}
                          aria-label={`Reset ${hero.name} poster`}
                          title="Restore cinematic poster"
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-[#050814]/82 text-[#F8FAFC] backdrop-blur-sm transition hover:border-[#F5B942] hover:text-[#F5B942]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          portraitTargetIdRef.current = hero.id
                          portraitInputRef.current?.click()
                        }}
                        aria-label={`Swap portrait for ${hero.name}`}
                        title={`Use your own local image for ${hero.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-[#050814]/82 text-[#F8FAFC] backdrop-blur-sm transition hover:border-[#2DD4BF] hover:text-[#2DD4BF]"
                      >
                        <Camera className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ preferred_hero_id: hero.id })}
                  className="tap-target flex w-full flex-1 flex-col items-start text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B942] rounded-xl"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold leading-tight text-[#F8FAFC]">
                      {hero.name}
                    </h3>
                    <span className="shrink-0 text-lg" aria-hidden="true">
                      {hero.badge_emoji}
                    </span>
                  </div>
                  <p
                    className="mt-0.5 text-xs font-bold uppercase tracking-wide"
                    style={{ color: hero.accent_color }}
                  >
                    {hero.title}
                  </p>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-[#C6D2F0]">
                    {hero.tagline}
                  </p>
                </button>
                {hero.is_custom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomHero(hero.id)}
                    aria-label={`Delete custom hero ${hero.name}`}
                    title={`Remove ${hero.name}`}
                    className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0B1026]/90 text-[#C6D2F0] transition hover:border-[#FB7185] hover:text-[#FB7185]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            )
          })}

          {/* + Create Your Own Hero Card */}
          <button
            type="button"
            onClick={() => setCreatorOpen(true)}
            className="tap-target group flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-[#F5B942]/55 bg-[#131B3A]/70 p-6 text-center transition hover:border-[#F5B942] hover:bg-[#1A244B]"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5B942]/20 text-[#F5B942] transition group-hover:scale-110">
              <Plus className="h-9 w-9" />
            </div>
            <div>
              <h3 className="font-comic text-2xl tracking-wide text-[#FDE047]">
                Create Your Hero!
              </h3>
              <p className="mt-1 text-xs font-bold leading-snug text-[#C6D2F0]">
                Invent your own teacher, pick a neural voice &amp; comic poster!
              </p>
            </div>
          </button>
        </div>

        <CreateHeroModal
          open={creatorOpen}
          onClose={() => setCreatorOpen(false)}
          onSaveHero={onAddCustomHero}
        />
      </section>

      {/* Step 3: Study Topic OR Upload PDF */}
      <section aria-labelledby="topic-heading" className="deck-card rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-[#2DD4BF]" />
            <h2 id="topic-heading" className="font-display text-xl font-bold text-[#F8FAFC]">
              3. Pick a Topic or Upload a PDF
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Lesson source"
            className="inline-flex rounded-2xl border border-white/15 bg-[#0B1026]/80 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'topic'}
              onClick={() => {
                setInputMode('topic')
                setPdfError(null)
              }}
              className={`tap-target inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition sm:text-sm ${
                inputMode === 'topic'
                  ? 'bg-[#F5B942] text-[#0B1026]'
                  : 'text-[#C6D2F0] hover:text-white'
              }`}
            >
              <Rocket className="h-4 w-4" />
              Type a Topic
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'pdf'}
              onClick={() => {
                setInputMode('pdf')
                setPdfError(null)
              }}
              className={`tap-target inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition sm:text-sm ${
                inputMode === 'pdf'
                  ? 'bg-[#2DD4BF] text-[#0B1026]'
                  : 'text-[#C6D2F0] hover:text-white'
              }`}
            >
              <FileText className="h-4 w-4" />
              Teach From My PDF
            </button>
          </div>
        </div>

        {inputMode === 'topic' ? (
          <>
            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                aria-label="Study topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder='Try "fractions", "black holes", "photosynthesis", or "volcanoes"…'
                maxLength={80}
                className="tap-target min-w-0 flex-1 rounded-2xl border border-white/20 bg-[#0B1026] px-4 py-3 text-base text-[#F8FAFC] placeholder:text-[#C6D2F0]/55 focus:border-[#F5B942]"
              />
              <button
                type="submit"
                disabled={!topic.trim() || launching}
                className="tap-target inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#F5B942] px-6 py-3 font-display text-lg font-bold text-[#0B1026] shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {launching ? (
                  <>
                    <Sparkles className="h-5 w-5 animate-pulse" />
                    Launching…
                  </>
                ) : (
                  <>
                    <Rocket className="h-5 w-5" />
                    Launch Mission
                  </>
                )}
              </button>
            </form>

            {/* Starter chips */}
            <div className="mt-4 flex flex-wrap gap-2">
              {STARTER_TOPICS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  disabled={launching}
                  onClick={() => {
                    setTopic(starter)
                    onLaunchMission(starter)
                  }}
                  className="tap-target rounded-full border border-white/15 bg-[#0B1026]/70 px-4 py-2 text-sm font-bold text-[#F8FAFC] transition hover:border-[#2DD4BF] hover:bg-[#2DD4BF]/15"
                >
                  {starter}
                </button>
              ))}
            </div>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!pdfFile || launching) return
              onLaunchPdfMission(pdfFile, pdfHint.trim())
            }}
            className="mt-4 flex flex-col gap-4"
          >
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0] || null
                if (!picked) return
                if (!picked.name.toLowerCase().endsWith('.pdf') && picked.type !== 'application/pdf') {
                  setPdfError('Please pick a PDF file (.pdf).')
                  return
                }
                if (picked.size > 10 * 1024 * 1024) {
                  setPdfError('Please choose a PDF smaller than 10 MB.')
                  return
                }
                setPdfError(null)
                setPdfFile(picked)
              }}
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const dropped = e.dataTransfer.files?.[0]
                if (!dropped) return
                if (!dropped.name.toLowerCase().endsWith('.pdf') && dropped.type !== 'application/pdf') {
                  setPdfError('Please drop a PDF file (.pdf).')
                  return
                }
                if (dropped.size > 10 * 1024 * 1024) {
                  setPdfError('Please choose a PDF smaller than 10 MB.')
                  return
                }
                setPdfError(null)
                setPdfFile(dropped)
              }}
              className="comic-halftone flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#2DD4BF]/60 bg-[#0B1026]/80 p-6 text-center transition hover:border-[#2DD4BF]"
            >
              {pdfFile ? (
                <div className="flex w-full max-w-lg items-center justify-between gap-3 rounded-2xl border border-[#2DD4BF]/40 bg-[#131B3A] px-4 py-3 text-left">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="h-8 w-8 shrink-0 text-[#2DD4BF]" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-[#F8FAFC]">
                        {pdfFile.name}
                      </div>
                      <div className="text-xs font-bold text-[#C6D2F0]">
                        {(pdfFile.size / 1024).toFixed(0)} KB · Ready for {selectedHero?.name ?? 'your hero'}!
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPdfFile(null)}
                    aria-label="Remove selected PDF"
                    className="tap-target flex shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#C6D2F0] hover:text-[#FB7185]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2DD4BF]/15 text-[#2DD4BF]">
                    <Upload className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="font-display text-lg font-bold text-[#F8FAFC]">
                      Drop your study PDF here
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#C6D2F0]">
                      Text-based PDFs up to 10 MB (first 25 pages). Turned into a Marvel motion-comic lesson + printable Comic Notes!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="tap-target rounded-xl border border-[#2DD4BF]/60 bg-[#2DD4BF]/15 px-4 py-2 text-sm font-extrabold text-[#2DD4BF] transition hover:bg-[#2DD4BF] hover:text-[#0B1026]"
                  >
                    Choose PDF File
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                aria-label="Optional PDF focus hint"
                value={pdfHint}
                onChange={(e) => setPdfHint(e.target.value)}
                maxLength={80}
                placeholder='Optional focus (e.g. "Explain Chapter 2 formulas in comic style")…'
                className="tap-target min-w-0 flex-1 rounded-2xl border border-white/20 bg-[#0B1026] px-4 py-3 text-sm text-[#F8FAFC] placeholder:text-[#C6D2F0]/55 focus:border-[#2DD4BF]"
              />
              <button
                type="submit"
                disabled={!pdfFile || launching}
                className="tap-target comic-badge inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#2DD4BF] px-6 py-3 font-comic text-xl tracking-wide text-[#050814] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {launching ? (
                  <>
                    <Sparkles className="h-5 w-5 animate-pulse" />
                    Inking Comic…
                  </>
                ) : (
                  <>
                    <FileText className="h-5 w-5" />
                    Turn PDF Into Comic Lesson!
                  </>
                )}
              </button>
            </div>

            <p className="text-xs font-bold text-[#C6D2F0]/80">
              <ShieldCheck className="mr-1 inline h-4 w-4 text-[#2DD4BF]" />
              Zero-PII: Raw PDF bytes are never stored—only your hero&apos;s comic lesson and quiz notes are saved for offline replay.
            </p>

            {pdfError && (
              <div
                role="alert"
                className="rounded-2xl border border-[#FB7185]/60 bg-[#FB7185]/15 px-4 py-3 text-sm font-bold text-[#F8FAFC]"
              >
                {pdfError}
              </div>
            )}
          </form>
        )}

        {launching && (
          <div
            role="status"
            aria-live="polite"
            className="mt-5 flex items-center gap-3 rounded-2xl border border-[#2DD4BF]/40 bg-[#2DD4BF]/10 px-4 py-3 text-sm font-bold text-[#2DD4BF]"
          >
            <Rocket className="h-5 w-5 shrink-0" />
            <span>{LOADING_MESSAGES[loadingIdx]}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-[#FB7185]/60 bg-[#FB7185]/15 px-4 py-3 text-sm font-bold text-[#F8FAFC]"
          >
            {errorMessage}
          </div>
        )}
      </section>
    </div>
  )
}
