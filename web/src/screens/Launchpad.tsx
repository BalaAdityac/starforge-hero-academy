import React, { useEffect, useState } from 'react'
import { Compass, Dices, Plus, Rocket, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import {
  STARTER_TOPICS,
  type AgeBand,
  type ExplorerProfile,
  type HeroDefinition,
} from '../types'
import { generateRandomCallsign } from '../lib/db'
import { CreateHeroModal } from '../components/CreateHeroModal'

interface LaunchpadProps {
  profile: ExplorerProfile
  heroes: HeroDefinition[]
  launching: boolean
  errorMessage: string | null
  onUpdateProfile: (patch: Partial<ExplorerProfile>) => void
  onLaunchMission: (topic: string) => void
  onAddCustomHero: (hero: HeroDefinition) => void
  onDeleteCustomHero: (heroId: string) => void
}

const AGE_BANDS: Array<{ value: AgeBand; label: string; desc: string }> = [
  { value: '6-8', label: '6–8', desc: 'Junior Cadet' },
  { value: '9-12', label: '9–12', desc: 'Star Explorer' },
  { value: '13+', label: '13+', desc: 'Orbit Pilot' },
]

const LOADING_MESSAGES = [
  'Charging warp drive…',
  'Scanning NASA space archives…',
  'Briefing your hero mentor…',
  'Packing interactive checkpoints…',
]

export function Launchpad({
  profile,
  heroes,
  launching,
  errorMessage,
  onUpdateProfile,
  onLaunchMission,
  onAddCustomHero,
  onDeleteCustomHero,
}: LaunchpadProps) {
  const [topic, setTopic] = useState('')
  const [loadingIdx, setLoadingIdx] = useState(0)
  const [creatorOpen, setCreatorOpen] = useState(false)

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
              photography, narrated video scenes, and quick star checkpoints—no account needed.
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
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 id="hero-heading" className="font-display text-xl font-bold text-[#F8FAFC]">
            2. Choose Your Hero Mentor
          </h2>
          {selectedHero && (
            <span className="text-sm font-bold" style={{ color: selectedHero.accent_color }}>
              Co-pilot: {selectedHero.name}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {heroes.map((hero) => {
            const active = profile.preferred_hero_id === hero.id
            return (
              <div key={hero.id} className="relative">
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ preferred_hero_id: hero.id })}
                  aria-pressed={active}
                  className={`tap-target group flex h-full w-full flex-col items-start gap-3 rounded-3xl border p-4 text-left transition ${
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
                    <img
                      src={hero.avatar_url}
                      alt={`${hero.name}, ${hero.title}`}
                      className={`aspect-square w-full object-cover transition duration-300 ${
                        profile.calm_mode ? '' : 'group-hover:scale-105'
                      }`}
                    />
                    {hero.is_custom && (
                      <span className="absolute left-2 top-2 rounded-full bg-[#050814]/85 px-2 py-0.5 text-[10px] font-black uppercase text-[#FDE047]">
                        Custom
                      </span>
                    )}
                    {active && (
                      <span
                        className="absolute right-2 top-2 rounded-full px-2.5 py-1 text-xs font-extrabold text-[#0B1026]"
                        style={{ backgroundColor: hero.accent_color }}
                      >
                        ✓ Selected
                      </span>
                    )}
                  </div>
                  <div className="w-full">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display line-clamp-1 text-lg font-bold text-[#F8FAFC]">
                        {hero.name}
                      </h3>
                      <span className="text-lg" aria-hidden="true">
                        {hero.badge_emoji}
                      </span>
                    </div>
                    <p
                      className="text-xs font-bold uppercase tracking-wide"
                      style={{ color: hero.accent_color }}
                    >
                      {hero.title}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-[#C6D2F0]">
                      {hero.tagline}
                    </p>
                  </div>
                </button>
                {hero.is_custom && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteCustomHero(hero.id)
                    }}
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

      {/* Step 3: Study Topic & Launch */}
      <section aria-labelledby="topic-heading" className="deck-card rounded-3xl p-5 sm:p-7">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-[#2DD4BF]" />
          <h2 id="topic-heading" className="font-display text-xl font-bold text-[#F8FAFC]">
            3. Pick Any Study Topic
          </h2>
        </div>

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
