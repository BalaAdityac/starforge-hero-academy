import { useState } from 'react'
import { BookText, HardDriveDownload, Lock, Play, Rocket, Star, Trophy } from 'lucide-react'
import type {
  ExplorerProgressResponse,
  HeroDefinition,
  MissionRecord,
} from '../types'
import { ComicNotes } from '../components/ComicNotes'

interface StarMapProps {
  callsign: string
  progress: ExplorerProgressResponse | null
  offlineMissions: MissionRecord[]
  heroes: HeroDefinition[]
  onReplayMission: (mission: MissionRecord) => void
  onGoToLaunchpad: () => void
}

export function StarMap({
  callsign,
  progress,
  offlineMissions,
  heroes,
  onReplayMission,
  onGoToLaunchpad,
}: StarMapProps) {
  const [heroFilter, setHeroFilter] = useState<string>('all')
  const [notesMission, setNotesMission] = useState<MissionRecord | null>(null)
  const totalXp = progress?.total_xp ?? 0
  const missionsCompleted = progress?.missions_completed ?? 0
  const badges = progress?.badges ?? []
  const nextBadge = badges.find((b) => !b.unlocked)
  const xpTarget = nextBadge ? nextBadge.xp_required : 800
  const xpPercent = Math.min(100, Math.round((totalXp / xpTarget) * 100))

  const heroMap = new Map(heroes.map((h) => [h.id, h]))
  const masteryRank =
    totalXp >= 800
      ? { label: 'Cosmic Champion', color: '#60A5FA' }
      : totalXp >= 500
        ? { label: 'Avenger Scholar', color: '#F97316' }
        : totalXp >= 150
          ? { label: 'Star Wingman', color: '#2DD4BF' }
          : { label: 'Academy Cadet', color: '#F5B942' }
  const filteredMissions =
    heroFilter === 'all'
      ? offlineMissions
      : offlineMissions.filter((m) => m.hero_id === heroFilter)
  const activeHeroIds = Array.from(new Set(offlineMissions.map((m) => m.hero_id)))

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-8">
      {/* Explorer XP Summary */}
      <section className="deck-card star-backdrop rounded-3xl p-5 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#2DD4BF]">
                Star Map · Offline Vault
              </p>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase text-[#0B1026]"
                style={{ backgroundColor: masteryRank.color }}
              >
                Rank: {masteryRank.label}
              </span>
            </div>
            <h1 className="font-display mt-1 text-3xl font-bold text-[#F8FAFC] sm:text-4xl">
              {callsign}'s Galaxy Log
            </h1>
            <p className="mt-1 text-sm text-[#C6D2F0]">
              {nextBadge
                ? `${Math.max(0, nextBadge.xp_required - totalXp)} XP until you unlock ${nextBadge.planet}: ${nextBadge.name}!`
                : 'Every planet badge unlocked—Master Cosmic Explorer!'}
            </p>
          </div>
          <div className="flex gap-3">
            <div className="rounded-2xl border border-white/15 bg-[#0B1026]/80 px-5 py-3 text-center">
              <div className="inline-flex items-center gap-1 text-xs font-bold uppercase text-[#C6D2F0]">
                <Star className="h-3.5 w-3.5 text-[#F5B942]" />
                XP Stars
              </div>
              <div className="font-display mt-0.5 text-3xl font-bold text-[#F5B942]">
                {totalXp}
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#0B1026]/80 px-5 py-3 text-center">
              <div className="inline-flex items-center gap-1 text-xs font-bold uppercase text-[#C6D2F0]">
                <Trophy className="h-3.5 w-3.5 text-[#2DD4BF]" />
                Missions
              </div>
              <div className="font-display mt-0.5 text-3xl font-bold text-[#2DD4BF]">
                {missionsCompleted}
              </div>
            </div>
          </div>
        </div>

        {/* XP progress bar */}
        <div className="mt-5">
          <div className="mb-1.5 flex justify-between text-xs font-bold text-[#C6D2F0]">
            <span>{totalXp} XP</span>
            <span>{nextBadge ? `${nextBadge.planet} (${xpTarget} XP)` : 'Max Rank'}</span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={xpPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="XP progress to next planet badge"
            className="h-4 w-full overflow-hidden rounded-full bg-[#0B1026]"
          >
            <div
              className="h-full rounded-full bg-[#F5B942] transition-all duration-500"
              style={{ width: `${xpPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* Planet Badges */}
      <section aria-labelledby="badges-heading">
        <h2 id="badges-heading" className="font-display mb-3 px-1 text-xl font-bold text-[#F8FAFC]">
          Planet Badges
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`flex flex-col items-center rounded-3xl border p-4 text-center transition ${
                badge.unlocked
                  ? 'bg-[#1A244B]'
                  : 'border-white/10 bg-[#131B3A]/70 opacity-75'
              }`}
              style={{
                borderColor: badge.unlocked ? badge.color : undefined,
              }}
            >
              <div
                className="flex h-16 w-16 items-center justify-center rounded-full shadow-lg"
                style={{
                  background: badge.unlocked
                    ? `radial-gradient(circle at 32% 30%, #FFFFFF80, ${badge.color} 68%)`
                    : '#0B1026',
                  border: badge.unlocked ? '2px solid #F8FAFC' : '2px dashed rgba(198,210,240,0.3)',
                }}
              >
                {badge.unlocked ? (
                  <Star className="h-7 w-7 text-[#0B1026]" fill="#0B1026" />
                ) : (
                  <Lock className="h-6 w-6 text-[#C6D2F0]/60" />
                )}
              </div>
              <div className="font-display mt-3 text-base font-bold text-[#F8FAFC]">
                {badge.planet}
              </div>
              <div
                className="text-xs font-extrabold"
                style={{ color: badge.unlocked ? badge.color : '#C6D2F0' }}
              >
                {badge.name}
              </div>
              <p className="mt-1 text-xs text-[#C6D2F0]">
                {badge.unlocked ? '✓ Unlocked' : `${badge.xp_required} XP needed`}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Offline Mission Vault */}
      <section aria-labelledby="vault-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <HardDriveDownload className="h-5 w-5 text-[#2DD4BF]" />
            <h2 id="vault-heading" className="font-display text-xl font-bold text-[#F8FAFC]">
              Offline Replay Vault ({offlineMissions.length})
            </h2>
          </div>
          <span className="text-xs font-bold text-[#C6D2F0]">
            Stored on this device for replay without Wi-Fi
          </span>
        </div>

        {offlineMissions.length === 0 ? (
          <div className="deck-card flex flex-col items-center rounded-3xl p-8 text-center">
            <Rocket className="h-10 w-10 text-[#F5B942]" />
            <h3 className="font-display mt-3 text-xl font-bold text-[#F8FAFC]">
              Your Star Map is ready for its first launch!
            </h3>
            <p className="mt-1 max-w-md text-sm text-[#C6D2F0]">
              Every mission you launch is saved right here so you can replay it anytime—even on a
              car ride or airplane with no Wi-Fi.
            </p>
            <button
              type="button"
              onClick={onGoToLaunchpad}
              className="tap-target mt-5 rounded-2xl bg-[#F5B942] px-6 py-3 font-display text-base font-bold text-[#0B1026] transition hover:brightness-110"
            >
              Go to Launchpad
            </button>
          </div>
        ) : (
          <>
            {activeHeroIds.length > 1 && (
              <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter missions by hero">
                <button
                  type="button"
                  onClick={() => setHeroFilter('all')}
                  aria-pressed={heroFilter === 'all'}
                  className={`tap-target rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition ${
                    heroFilter === 'all'
                      ? 'border-[#F5B942] bg-[#F5B942] text-[#0B1026]'
                      : 'border-white/15 bg-[#131B3A] text-[#C6D2F0] hover:text-white'
                  }`}
                >
                  All Heroes ({offlineMissions.length})
                </button>
                {activeHeroIds.map((hid) => {
                  const h = heroMap.get(hid)
                  if (!h) return null
                  const active = heroFilter === hid
                  return (
                    <button
                      key={hid}
                      type="button"
                      onClick={() => setHeroFilter(hid)}
                      aria-pressed={active}
                      className={`tap-target rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition ${
                        active
                          ? 'bg-[#1A244B] text-[#F8FAFC]'
                          : 'border-white/15 bg-[#131B3A] text-[#C6D2F0] hover:text-white'
                      }`}
                      style={{ borderColor: active ? h.accent_color : undefined }}
                    >
                      {h.badge_emoji} {h.name}
                    </button>
                  )
                })}
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMissions.map((m) => {
              const hero = heroMap.get(m.hero_id)
              return (
                <article
                  key={m.mission_id}
                  className="deck-card flex flex-col justify-between gap-4 rounded-3xl p-4"
                >
                  <div>
                    <div className="flex items-center gap-3">
                      {hero && (
                        <img
                          src={hero.avatar_url}
                          alt={hero.name}
                          className="h-11 w-11 rounded-2xl border-2 object-cover"
                          style={{ borderColor: hero.accent_color }}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold uppercase text-[#C6D2F0]">
                          {hero?.name ?? 'Hero Mentor'} · {m.topic}
                        </div>
                        <h3 className="font-display line-clamp-1 text-base font-bold text-[#F8FAFC]">
                          {m.payload.mission_title}
                        </h3>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                      <span className="rounded-full bg-[#2DD4BF]/15 px-2.5 py-1 text-[#2DD4BF]">
                        ✓ Saved Offline
                      </span>
                      {m.completed ? (
                        <span className="rounded-full bg-[#34D399]/18 px-2.5 py-1 text-[#34D399]">
                          Score {m.score}%
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#F5B942]/18 px-2.5 py-1 text-[#F5B942]">
                          In Progress
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onReplayMission(m)}
                      className="tap-target inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#233061] px-3 py-2.5 text-sm font-extrabold text-[#F8FAFC] transition hover:bg-[#F5B942] hover:text-[#0B1026]"
                    >
                      <Play className="h-4 w-4" />
                      Replay
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotesMission(m)}
                      className="tap-target inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#F5B942]/45 bg-[#F5B942]/12 px-3 py-2.5 text-sm font-extrabold text-[#F5B942] transition hover:bg-[#F5B942] hover:text-[#0B1026]"
                    >
                      <BookText className="h-4 w-4" />
                      Notes
                    </button>
                  </div>
                </article>
              )
            })}
            </div>
          </>
        )}
      </section>

      {notesMission && (
        <ComicNotes
          mission={notesMission}
          hero={heroMap.get(notesMission.hero_id) || heroes[0]}
          callsign={callsign}
          onClose={() => setNotesMission(null)}
        />
      )}
    </div>
  )
}
