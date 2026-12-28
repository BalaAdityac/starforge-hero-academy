import { Suspense, lazy, useEffect, useState } from 'react'
import { BookOpen, Compass, Moon, Palette, Rocket, Tv, WifiOff } from 'lucide-react'
import {
  DEFAULT_HEROES,
  type ExplorerProfile,
  type ExplorerProgressResponse,
  type HeroDefinition,
  type MissionRecord,
  type ScreenId,
  type SubmitMissionResponse,
} from './types'
import {
  defaultProfile,
  deleteCustomHero,
  deleteHeroOverride,
  listOfflineMissions,
  loadCustomHeroes,
  loadExplorerProfile,
  loadHeroOverrides,
  saveCustomHero,
  saveExplorerProfile,
  saveHeroOverride,
} from './lib/db'
import {
  fetchExplorerProgress,
  fetchHeroes,
  generateMission,
  generateMissionFromPdf,
} from './lib/api'
import { Launchpad } from './screens/Launchpad'
import { ReloadPrompt } from './components/ReloadPrompt'

const THEMES = [
  { id: 'midnight-galaxy', label: 'Midnight Galaxy' },
  { id: 'tech-innovation', label: 'Tech Innovation' },
  { id: 'ocean-depths', label: 'Ocean Depths' },
  { id: 'golden-hour', label: 'Golden Hour' },
] as const

const OrbitalCanvas = lazy(() => import('./components/OrbitalCanvas'))
const StarshipClassroom = lazy(() =>
  import('./screens/StarshipClassroom').then((m) => ({ default: m.StarshipClassroom }))
)
const StarMap = lazy(() =>
  import('./screens/StarMap').then((m) => ({ default: m.StarMap }))
)

export function App() {
  const [screen, setScreen] = useState<ScreenId>('launchpad')
  const [profile, setProfile] = useState<ExplorerProfile>(() => defaultProfile())
  const [themeId, setThemeId] = useState<string>(() => {
    try {
      return localStorage.getItem('starforge-theme') || 'midnight-galaxy'
    } catch {
      return 'midnight-galaxy'
    }
  })
  const [builtInHeroes, setBuiltInHeroes] = useState<HeroDefinition[]>(DEFAULT_HEROES)
  const [customHeroes, setCustomHeroes] = useState<HeroDefinition[]>([])
  const [heroOverrides, setHeroOverrides] = useState<Record<string, string>>({})
  const [activeMission, setActiveMission] = useState<MissionRecord | null>(null)
  const [offlineMissions, setOfflineMissions] = useState<MissionRecord[]>([])
  const [progress, setProgress] = useState<ExplorerProgressResponse | null>(null)
  const [launching, setLaunching] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  const heroes = [
    ...builtInHeroes.map((h) =>
      heroOverrides[h.id] ? { ...h, avatar_url: heroOverrides[h.id] } : h
    ),
    ...customHeroes,
  ]

  // Hydrate anonymous explorer profile, hero roster, custom heroes, overrides, and offline vault
  useEffect(() => {
    let mounted = true
    ;(async () => {
      const [loadedProfile, loadedHeroes, loadedCustom, loadedOverrides, cached] =
        await Promise.all([
          loadExplorerProfile(),
          fetchHeroes(),
          loadCustomHeroes(),
          loadHeroOverrides(),
          listOfflineMissions(),
        ])
      if (!mounted) return
      setProfile(loadedProfile)
      setBuiltInHeroes(loadedHeroes)
      setCustomHeroes(loadedCustom)
      setHeroOverrides(loadedOverrides)
      setOfflineMissions(cached)
      const prog = await fetchExplorerProgress(
        loadedProfile.explorer_id,
        loadedProfile.callsign,
        loadedProfile.age_band
      )
      if (mounted) setProgress(prog)
    })()
    return () => {
      mounted = false
    }
  }, [])

  // Sync accessibility modes and theme-factory preset onto <body>
  useEffect(() => {
    document.body.classList.toggle('easy-read', profile.easy_read)
    document.body.classList.toggle('calm-mode', profile.calm_mode)
    document.body.dataset.theme = themeId
    try {
      localStorage.setItem('starforge-theme', themeId)
    } catch {
      // Ignore storage failures
    }
  }, [profile.easy_read, profile.calm_mode, themeId])

  // Track online/offline state for clear status indicator
  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const updateProfile = (patch: Partial<ExplorerProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch }
      void saveExplorerProfile(next)
      return next
    })
  }

  const handleAddCustomHero = (hero: HeroDefinition) => {
    setCustomHeroes((prev) => [...prev, hero])
    void saveCustomHero(hero)
    updateProfile({ preferred_hero_id: hero.id })
  }

  const handleDeleteCustomHero = (heroId: string) => {
    setCustomHeroes((prev) => prev.filter((h) => h.id !== heroId))
    void deleteCustomHero(heroId)
    if (profile.preferred_hero_id === heroId) {
      updateProfile({ preferred_hero_id: 'iron-man' })
    }
  }

  const handleSwapHeroPortrait = (heroId: string, dataUrl: string) => {
    setHeroOverrides((prev) => ({ ...prev, [heroId]: dataUrl }))
    void saveHeroOverride(heroId, dataUrl)
  }

  const handleResetHeroPortrait = (heroId: string) => {
    setHeroOverrides((prev) => {
      const next = { ...prev }
      delete next[heroId]
      return next
    })
    void deleteHeroOverride(heroId)
  }

  const refreshVaultAndProgress = async () => {
    const [cached, prog] = await Promise.all([
      listOfflineMissions(),
      fetchExplorerProgress(profile.explorer_id, profile.callsign, profile.age_band),
    ])
    setOfflineMissions(cached)
    setProgress(prog)
  }

  const handleLaunchMission = async (topic: string) => {
    setLaunching(true)
    setErrorMessage(null)
    const selectedHero = heroes.find((h) => h.id === profile.preferred_hero_id)
    const customHeroSpec = selectedHero?.is_custom
      ? {
          id: selectedHero.id,
          name: selectedHero.name,
          title: selectedHero.title,
          tagline: selectedHero.tagline,
          accent_color: selectedHero.accent_color,
          secondary_color: selectedHero.secondary_color,
          badge_emoji: selectedHero.badge_emoji,
          teaching_style: selectedHero.sample_style,
          voice_key: selectedHero.voice_key || 'iron-man',
        }
      : null
    try {
      const mission = await generateMission({
        explorer_id: profile.explorer_id,
        callsign: profile.callsign.trim() || 'Comet-47',
        age_band: profile.age_band,
        hero_id: profile.preferred_hero_id,
        topic,
        custom_hero: customHeroSpec,
      })
      setActiveMission(mission)
      setScreen('classroom')
      void refreshVaultAndProgress()
    } catch {
      // Offer instant replay from vault if offline
      setErrorMessage(
        isOnline
          ? 'Could not launch that mission right now. Please try again in a moment!'
          : 'You are offline—open your Star Map to replay any saved mission without Wi-Fi!'
      )
    } finally {
      setLaunching(false)
    }
  }

  const handleLaunchPdfMission = async (file: File, topicHint: string) => {
    setLaunching(true)
    setErrorMessage(null)
    const selectedHero = heroes.find((h) => h.id === profile.preferred_hero_id)
    const customHeroSpec = selectedHero?.is_custom
      ? {
          id: selectedHero.id,
          name: selectedHero.name,
          title: selectedHero.title,
          tagline: selectedHero.tagline,
          accent_color: selectedHero.accent_color,
          secondary_color: selectedHero.secondary_color,
          badge_emoji: selectedHero.badge_emoji,
          teaching_style: selectedHero.sample_style,
          voice_key: selectedHero.voice_key || 'iron-man',
        }
      : null
    try {
      const mission = await generateMissionFromPdf({
        file,
        explorer_id: profile.explorer_id,
        callsign: profile.callsign.trim() || 'Comet-47',
        age_band: profile.age_band,
        hero_id: profile.preferred_hero_id,
        topic_hint: topicHint,
        custom_hero: customHeroSpec,
      })
      setActiveMission(mission)
      setScreen('classroom')
      void refreshVaultAndProgress()
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not read that PDF right now. Please try a text-based PDF under 10 MB.'
      )
    } finally {
      setLaunching(false)
    }
  }

  const handleMissionCompleted = (_result: SubmitMissionResponse) => {
    void refreshVaultAndProgress()
  }

  const handleReplayMission = (mission: MissionRecord) => {
    setActiveMission(mission)
    setScreen('classroom')
  }

  const activeHero =
    heroes.find((h) => h.id === (activeMission?.hero_id || profile.preferred_hero_id)) ||
    heroes[0]

  return (
    <div className="relative min-h-screen text-[var(--ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#F5B942] focus:px-4 focus:py-2 focus:font-bold focus:text-[#0B1026]"
      >
        Skip to main content
      </a>

      <Suspense fallback={null}>
        <OrbitalCanvas accentColor={activeHero.accent_color} calmMode={profile.calm_mode} />
      </Suspense>

      <div className="relative z-10">
      {/* Header Navigation */}
      <header
        className="sticky top-0 z-40 border-b border-white/10 backdrop-blur-md"
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg-space) 88%, transparent)' }}
      >
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => setScreen('launchpad')}
            className="tap-target flex items-center gap-2.5 rounded-2xl pr-2 text-left"
          >
            <img
              src="/pwa-192x192.png"
              alt="StarForge icon"
              className="h-10 w-10 rounded-xl shadow-md"
            />
            <div>
              <div className="font-display text-lg font-bold leading-none text-[#F8FAFC]">
                StarForge
              </div>
              <div className="text-[11px] font-bold text-[#F5B942]">Hero Space Academy</div>
            </div>
          </button>

          {/* 3-Screen Navigation */}
          <nav aria-label="Primary navigation" className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setScreen('launchpad')}
              className={`tap-target inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition sm:text-sm ${
                screen === 'launchpad'
                  ? 'bg-[#F5B942] text-[#0B1026]'
                  : 'bg-white/5 text-[#C6D2F0] hover:bg-white/12 hover:text-white'
              }`}
            >
              <Rocket className="h-4 w-4" />
              <span className="hidden sm:inline">Launchpad</span>
            </button>
            <button
              type="button"
              disabled={!activeMission}
              onClick={() => activeMission && setScreen('classroom')}
              className={`tap-target inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition disabled:opacity-35 sm:text-sm ${
                screen === 'classroom'
                  ? 'bg-[#F5B942] text-[#0B1026]'
                  : 'bg-white/5 text-[#C6D2F0] hover:bg-white/12 hover:text-white'
              }`}
            >
              <Tv className="h-4 w-4" />
              <span className="hidden sm:inline">Classroom</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void refreshVaultAndProgress()
                setScreen('starmap')
              }}
              className={`tap-target inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition sm:text-sm ${
                screen === 'starmap'
                  ? 'bg-[#F5B942] text-[#0B1026]'
                  : 'bg-white/5 text-[#C6D2F0] hover:bg-white/12 hover:text-white'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span className="hidden sm:inline">Star Map</span>
            </button>
          </nav>

          {/* Accessibility & Theme Toggles */}
          <div className="flex items-center gap-1.5">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FB7185]/20 px-2.5 py-1 text-xs font-bold text-[#FB7185]">
                <WifiOff className="h-3.5 w-3.5" />
                Offline
              </span>
            )}
            <label className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#131B3A]/85 px-2 py-1 text-xs font-bold text-[#C6D2F0]">
              <Palette className="h-3.5 w-3.5 shrink-0 text-[#F5B942]" aria-hidden="true" />
              <select
                aria-label="Choose visual theme"
                value={themeId}
                onChange={(e) => setThemeId(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#F8FAFC] focus:outline-none"
              >
                {THEMES.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#0B1026] text-[#F8FAFC]">
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => updateProfile({ easy_read: !profile.easy_read })}
              aria-pressed={profile.easy_read}
              title="Toggle Easy Read font & spacing"
              className={`tap-target inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                profile.easy_read
                  ? 'border-[#2DD4BF] bg-[#2DD4BF]/20 text-[#2DD4BF]'
                  : 'border-white/15 bg-transparent text-[#C6D2F0] hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span className="hidden md:inline">Easy Read</span>
            </button>
            <button
              type="button"
              onClick={() => updateProfile({ calm_mode: !profile.calm_mode })}
              aria-pressed={profile.calm_mode}
              title="Toggle Calm Mode (reduced motion)"
              className={`tap-target inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                profile.calm_mode
                  ? 'border-[#60A5FA] bg-[#60A5FA]/20 text-[#60A5FA]'
                  : 'border-white/15 bg-transparent text-[#C6D2F0] hover:text-white'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span className="hidden md:inline">Calm Mode</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="mx-auto w-full max-w-6xl px-4 pt-6">
        {screen === 'launchpad' && (
          <Launchpad
            profile={profile}
            heroes={heroes}
            heroOverrides={heroOverrides}
            launching={launching}
            errorMessage={errorMessage}
            onUpdateProfile={updateProfile}
            onLaunchMission={(topic) => void handleLaunchMission(topic)}
            onLaunchPdfMission={(file, hint) => void handleLaunchPdfMission(file, hint)}
            onAddCustomHero={handleAddCustomHero}
            onDeleteCustomHero={handleDeleteCustomHero}
            onSwapHeroPortrait={handleSwapHeroPortrait}
            onResetHeroPortrait={handleResetHeroPortrait}
          />
        )}
        <Suspense
          fallback={
            <div className="deck-card mx-auto max-w-xl rounded-3xl p-8 text-center text-sm font-bold text-[#C6D2F0]">
              Preparing starship deck…
            </div>
          }
        >
          {screen === 'classroom' && activeMission && (
            <StarshipClassroom
              mission={activeMission}
              hero={activeHero}
              explorerId={profile.explorer_id}
              callsign={profile.callsign}
              ageBand={profile.age_band}
              calmMode={profile.calm_mode}
              readToMe={profile.read_to_me}
              themeId={themeId}
              onToggleReadToMe={() => updateProfile({ read_to_me: !profile.read_to_me })}
              onBackToLaunchpad={() => setScreen('launchpad')}
              onOpenStarMap={() => {
                void refreshVaultAndProgress()
                setScreen('starmap')
              }}
              onMissionCompleted={handleMissionCompleted}
            />
          )}
          {screen === 'starmap' && (
            <StarMap
              callsign={profile.callsign}
              progress={progress}
              offlineMissions={offlineMissions}
              heroes={heroes}
              onReplayMission={handleReplayMission}
              onGoToLaunchpad={() => setScreen('launchpad')}
            />
          )}
        </Suspense>
      </main>
      </div>

      <ReloadPrompt />
    </div>
  )
}

export default App
