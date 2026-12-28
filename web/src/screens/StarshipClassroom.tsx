import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Player, type PlayerRef } from '@remotion/player'
import gsap from 'gsap'
import {
  ArrowLeft,
  BookText,
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  MessageCircleQuestion,
  Monitor,
  Music,
  Pause,
  Play,
  Presentation as PresentationIcon,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react'
import type {
  AgeBand,
  HeroDefinition,
  MissionRecord,
  SubmitMissionResponse,
} from '../types'
import { SpaceScene, type SpaceSceneProps } from '../components/SpaceScene'
import { PresentationStage } from '../components/PresentationStage'
import { AskHeroDrawer } from '../components/AskHeroDrawer'
import { ComicNotes } from '../components/ComicNotes'
import { exportMissionPptx, submitMission } from '../lib/api'
import {
  isSpeechCached,
  preloadHeroSpeech,
  speakAsHero,
  stopSpeaking,
  unlockAudio,
} from '../lib/speech'
import {
  isSfxEnabled,
  setSfxEnabled,
  sfxCorrect,
  sfxHeroSting,
  sfxImpact,
  sfxVictory,
  sfxWhoosh,
  sfxWrong,
  sfxZap,
} from '../lib/sfx'

const Deck3DStage = lazy(() => import('../components/Deck3DStage'))

interface StarshipClassroomProps {
  mission: MissionRecord
  hero: HeroDefinition
  explorerId: string
  callsign: string
  ageBand: AgeBand
  calmMode: boolean
  readToMe: boolean
  themeId: string
  onToggleReadToMe: () => void
  onBackToLaunchpad: () => void
  onOpenStarMap: () => void
  onMissionCompleted: (result: SubmitMissionResponse) => void
}

const FPS = 30

export function StarshipClassroom({
  mission,
  hero,
  explorerId,
  callsign,
  ageBand,
  calmMode,
  readToMe,
  themeId,
  onToggleReadToMe,
  onBackToLaunchpad,
  onOpenStarMap,
  onMissionCompleted,
}: StarshipClassroomProps) {
  const scenes = mission.payload.scenes
  const [sceneIndex, setSceneIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [checkpointOpen, setCheckpointOpen] = useState(false)
  const [askOpen, setAskOpen] = useState(false)
  const [viewMode, setViewMode] = useState<'ppt' | 'deck3d' | 'comic'>('ppt')
  const [notesOpen, setNotesOpen] = useState(false)
  const [sfxOn, setSfxOn] = useState(() => isSfxEnabled())
  const [voiceSource, setVoiceSource] = useState<'neural' | 'browser' | null>(null)
  const [voiceLoading, setVoiceLoading] = useState(false)
  const [voiceReady, setVoiceReady] = useState(false)
  const [exportingPptx, setExportingPptx] = useState(false)
  const [pptxStatus, setPptxStatus] = useState<string | null>(null)
  const [wrongAttempts, setWrongAttempts] = useState<Record<string, number>>({})
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [feedback, setFeedback] = useState<{
    correct: boolean
    selected: string
    message: string
  } | null>(null)
  const [imageFailed, setImageFailed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [completion, setCompletion] = useState<SubmitMissionResponse | null>(null)

  const shortMode = false
  const deck3dMode = viewMode === 'deck3d'
  const slideMode = viewMode === 'ppt' || viewMode === 'deck3d'

  const playerRef = useRef<PlayerRef>(null)
  const stageRef = useRef<HTMLElement>(null)
  const quizCardRef = useRef<HTMLDivElement>(null)
  const activeScene = scenes[sceneIndex] || scenes[0]
  const durationInFrames = Math.max(FPS * 6, (activeScene?.duration_seconds || 10) * FPS)
  const hasQuiz = Boolean(
    activeScene?.checkpoint_question &&
      (activeScene.correct_option === 'A' || activeScene.correct_option === 'B')
  )
  const quizSolved = hasQuiz && answers[String(activeScene.scene_id)] === activeScene.correct_option

  // Reset image fallback & attempts when mission changes
  useEffect(() => {
    setSceneIndex(0)
    setAnswers({})
    setWrongAttempts({})
    setFeedback(null)
    setCheckpointOpen(false)
    setCompletion(null)
    setImageFailed(false)
    setIsPlaying(false)
    setVoiceSource(null)
    stopSpeaking()
  }, [mission.mission_id])

  // GSAP transform/opacity-only entrance (skipped in Calm Mode and slide deck modes)
  useEffect(() => {
    if (calmMode || slideMode || !stageRef.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        stageRef.current,
        { scale: 0.96, y: 12, opacity: 0.6 },
        { scale: 1, y: 0, opacity: 1, duration: 0.38, ease: 'back.out(1.4)', clearProps: 'transform' }
      )
    })
    return () => ctx.revert()
  }, [sceneIndex, viewMode, calmMode, slideMode])

  useEffect(() => {
    if (!checkpointOpen || calmMode || !quizCardRef.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        quizCardRef.current,
        { scale: 0.88, y: 20, opacity: 0 },
        { scale: 1, y: 0, opacity: 1, duration: 0.32, ease: 'back.out(1.6)', clearProps: 'transform' }
      )
    })
    return () => ctx.revert()
  }, [checkpointOpen, calmMode])

  // Preload current and next scene neural voiceovers so pressing Play starts instantly
  const voiceId = hero.voice_key || hero.id
  useEffect(() => {
    if (!activeScene || !readToMe) {
      setVoiceReady(false)
      return
    }
    const currentText = `${activeScene.headline}. ${activeScene.narration_script}`
    let alive = true
    setVoiceReady(isSpeechCached(voiceId, currentText))
    void preloadHeroSpeech(voiceId, currentText).then((url) => {
      if (alive && url) setVoiceReady(true)
    })
    const nextScene = scenes[sceneIndex + 1]
    if (nextScene) {
      void preloadHeroSpeech(voiceId, `${nextScene.headline}. ${nextScene.narration_script}`)
    }
    return () => {
      alive = false
    }
  }, [activeScene, scenes, sceneIndex, voiceId, readToMe])

  // Stop narration when Read to Me is muted or modal drawers open
  useEffect(() => {
    if (!readToMe || checkpointOpen || askOpen) {
      stopSpeaking()
      setVoiceSource(null)
      setVoiceLoading(false)
    }
  }, [readToMe, checkpointOpen, askOpen])

  // Cleanup audio on unmount
  useEffect(() => {
    return () => stopSpeaking()
  }, [])

  // Auto-pause at the end of scene to present checkpoint quiz or advance
  useEffect(() => {
    const player = playerRef.current
    if (!player) return

    const onEnded = () => {
      setIsPlaying(false)
      stopSpeaking()
      setVoiceSource(null)
      setVoiceLoading(false)
      if (hasQuiz && !quizSolved) {
        sfxImpact()
        setCheckpointOpen(true)
      }
    }
    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)

    player.addEventListener('ended', onEnded)
    player.addEventListener('play', onPlay)
    player.addEventListener('pause', onPause)
    return () => {
      player.removeEventListener('ended', onEnded)
      player.removeEventListener('play', onPlay)
      player.removeEventListener('pause', onPause)
    }
  }, [sceneIndex, hasQuiz, quizSolved])

  const startSceneNarration = useCallback(() => {
    if (!activeScene || !readToMe) return
    unlockAudio()
    const narration = `${activeScene.headline}. ${activeScene.narration_script}`
    void speakAsHero(voiceId, narration, {
      onLoading: () => setVoiceLoading(true),
      onStart: (src) => {
        setVoiceLoading(false)
        setVoiceSource(src)
      },
      onEnd: () => {
        setVoiceLoading(false)
        setVoiceSource(null)
        if (slideMode) {
          setIsPlaying(false)
          if (hasQuiz && !quizSolved) {
            sfxImpact()
            setCheckpointOpen(true)
          }
        }
      },
    })
  }, [activeScene, readToMe, voiceId, slideMode, hasQuiz, quizSolved])

  const jumpToScene = useCallback((idx: number) => {
    stopSpeaking()
    setVoiceSource(null)
    setVoiceLoading(false)
    sfxWhoosh()
    setSceneIndex(idx)
    setCheckpointOpen(false)
    setFeedback(null)
    setIsPlaying(false)
    window.setTimeout(() => {
      playerRef.current?.seekTo(0)
    }, 30)
  }, [])

  const togglePlayback = () => {
    if (checkpointOpen) return
    if (isPlaying) {
      playerRef.current?.pause()
      stopSpeaking()
      setVoiceSource(null)
      setVoiceLoading(false)
      setIsPlaying(false)
    } else {
      unlockAudio()
      sfxHeroSting(voiceId)
      setIsPlaying(true)
      startSceneNarration()
      if (!slideMode && playerRef.current) {
        playerRef.current.play()
      }
    }
  }

  const handleExportPptx = async () => {
    if (exportingPptx) return
    setExportingPptx(true)
    setPptxStatus(null)
    try {
      await exportMissionPptx(mission, themeId)
      setPptxStatus('PPTX downloaded!')
      window.setTimeout(() => setPptxStatus(null), 3000)
    } catch {
      setPptxStatus('Could not export PPTX offline — try again online.')
      window.setTimeout(() => setPptxStatus(null), 4000)
    } finally {
      setExportingPptx(false)
    }
  }

  const handleOpenAsk = useCallback(() => {
    playerRef.current?.pause()
    stopSpeaking()
    setVoiceSource(null)
    sfxZap()
    setIsPlaying(false)
    setAskOpen(true)
  }, [])

  // Accessible keyboard controls (ignored when typing inside inputs/dialogs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (askOpen || notesOpen || completion) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.code === 'Space' && !checkpointOpen) {
        e.preventDefault()
        togglePlayback()
      } else if (e.key === 'ArrowRight' && sceneIndex < scenes.length - 1) {
        e.preventDefault()
        jumpToScene(sceneIndex + 1)
      } else if (e.key === 'ArrowLeft' && sceneIndex > 0) {
        e.preventDefault()
        jumpToScene(sceneIndex - 1)
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault()
        handleOpenAsk()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const handleAnswer = (choice: 'A' | 'B') => {
    if (!activeScene) return
    const sid = String(activeScene.scene_id)
    const isCorrect = choice === activeScene.correct_option
    setAnswers((prev) => ({
      ...prev,
      [sid]:
        prev[sid] === activeScene.correct_option ? activeScene.correct_option : choice,
    }))
    if (isCorrect) {
      sfxCorrect()
      const msg = 'Spot on, cadet! +20 bonus star XP earned!'
      setFeedback({ correct: true, selected: choice, message: msg })
      if (readToMe) void speakAsHero(voiceId, msg)
    } else {
      sfxWrong()
      const count = (wrongAttempts[sid] || 0) + 1
      setWrongAttempts((prev) => ({ ...prev, [sid]: count }))
      // Adaptive hint sequence (educator-toolkit): escalating clue per retry
      const msg =
        count >= 2
          ? `Hero Hint: Look right at "${activeScene.visual_keyword}"—remember: ${activeScene.caption_text}`
          : 'Almost there! Re-read the speech box clue and give the other option a shot.'
      setFeedback({ correct: false, selected: choice, message: msg })
      if (readToMe) void speakAsHero(voiceId, msg)
    }
  }

  const handleFinishMission = async () => {
    if (submitting) return
    playerRef.current?.pause()
    stopSpeaking()
    setSubmitting(true)
    try {
      const result = await submitMission({
        mission,
        explorer_id: explorerId,
        callsign,
        age_band: ageBand,
        answers,
      })
      sfxVictory()
      setCompletion(result)
      onMissionCompleted(result)
      if (readToMe) {
        void speakAsHero(
          voiceId,
          `Mission complete! You scored ${result.score} percent and earned ${result.xp_awarded || 50} X P!`
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  const inputProps: SpaceSceneProps = useMemo(
    () => ({
      scene: activeScene,
      missionTitle: mission.payload.mission_title,
      nasaImageUrl: mission.nasa_image_url,
      hero,
      calmMode,
      imageFailed,
      onImageError: () => setImageFailed(true),
      shortMode,
    }),
    [activeScene, mission.payload.mission_title, mission.nasa_image_url, hero, calmMode, imageFailed, shortMode]
  )

  const totalQuestions = scenes.filter(
    (s) => s.checkpoint_question && (s.correct_option === 'A' || s.correct_option === 'B')
  ).length
  const solvedCount = scenes.filter(
    (s) =>
      s.checkpoint_question &&
      (s.correct_option === 'A' || s.correct_option === 'B') &&
      answers[String(s.scene_id)] === s.correct_option
  ).length

  if (completion) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 pb-10">
        <section className="no-print deck-card star-backdrop animate-burst rounded-3xl p-6 text-center sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#F5B942]/20 text-[#F5B942]">
            <Trophy className="h-9 w-9" />
          </div>
          <h1 className="font-comic mt-3 text-4xl tracking-wide text-[#F8FAFC] sm:text-5xl">
            Mission Complete, {callsign}!
          </h1>
          <p className="mt-1.5 text-sm text-[#C6D2F0] sm:text-base">
            {hero.name} saved <strong className="text-[#F8FAFC]">{mission.payload.mission_title}</strong> and inked your printable Comic Study Notes below!
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/15 bg-[#0B1026]/75 p-4">
              <div className="text-xs font-bold uppercase text-[#C6D2F0]">Score</div>
              <div className="font-display mt-1 text-3xl font-bold text-[#2DD4BF]">
                {completion.score}%
              </div>
              <div className="text-xs text-[#C6D2F0]">
                {completion.correct_answers} / {completion.total_questions} checkpoints
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#0B1026]/75 p-4">
              <div className="text-xs font-bold uppercase text-[#C6D2F0]">XP Earned</div>
              <div className="font-display mt-1 text-3xl font-bold text-[#F5B942]">
                +{completion.xp_awarded || 0}
              </div>
              <div className="text-xs text-[#C6D2F0]">
                {completion.xp_awarded === 0 ? 'Replay mastered!' : 'Star XP added'}
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#0B1026]/75 p-4">
              <div className="text-xs font-bold uppercase text-[#C6D2F0]">Total XP</div>
              <div className="font-display mt-1 text-3xl font-bold text-[#F8FAFC]">
                {completion.total_xp}
              </div>
              <div className="text-xs text-[#C6D2F0]">
                {completion.missions_completed} missions done
              </div>
            </div>
          </div>

          {completion.newly_unlocked_badges.length > 0 && (
            <div className="mt-5 rounded-2xl border border-[#F5B942]/45 bg-[#F5B942]/12 p-4">
              <div className="inline-flex items-center gap-2 text-sm font-extrabold text-[#F5B942]">
                <Sparkles className="h-4 w-4" />
                New Planet Badge Unlocked!
              </div>
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                {completion.newly_unlocked_badges.map((badge) => (
                  <span
                    key={badge.id}
                    className="rounded-full px-4 py-1.5 text-sm font-bold text-[#0B1026]"
                    style={{ backgroundColor: badge.color }}
                  >
                    {badge.planet}: {badge.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onOpenStarMap}
              className="tap-target rounded-2xl bg-[#F5B942] px-6 py-3 font-display text-lg font-bold text-[#0B1026] transition hover:brightness-110"
            >
              Open Star Map
            </button>
            <button
              type="button"
              onClick={onBackToLaunchpad}
              className="tap-target rounded-2xl border border-white/20 bg-white/10 px-6 py-3 font-display text-lg font-bold text-[#F8FAFC] transition hover:bg-white/20"
            >
              New Mission
            </button>
          </div>
        </section>

        {/* Automatic Comic-Style Learning Notes Issue */}
        <ComicNotes
          mission={mission}
          hero={hero}
          callsign={callsign}
          score={completion.score}
          embedded
        />
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 pb-8">
      {/* Top classroom bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToLaunchpad}
          className="tap-target inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#131B3A] px-3.5 py-2 text-sm font-bold text-[#F8FAFC] transition hover:border-white/35"
        >
          <ArrowLeft className="h-4 w-4" />
          Launchpad
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-[#C6D2F0]">
            Checkpoints: {solvedCount}/{totalQuestions}
          </span>
          {mission.cached_offline && (
            <span className="rounded-full bg-[#2DD4BF]/15 px-3 py-1.5 text-xs font-bold text-[#2DD4BF]">
              Saved Offline
            </span>
          )}
          {mission.source_pdf_name && (
            <span className="rounded-full border border-[#FDE047]/40 bg-[#FDE047]/15 px-3 py-1.5 text-xs font-bold text-[#FDE047]">
              📄 {mission.source_pdf_name}
            </span>
          )}
          <div
            role="group"
            aria-label="Lesson presentation mode"
            className="inline-flex items-center rounded-xl border border-white/15 bg-[#131B3A] p-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setViewMode('ppt')
                setIsPlaying(false)
                stopSpeaking()
                sfxWhoosh()
              }}
              aria-pressed={viewMode === 'ppt'}
              className={`tap-target inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                viewMode === 'ppt'
                  ? 'bg-[#F5B942] text-[#0B1026]'
                  : 'text-[#C6D2F0] hover:text-white'
              }`}
            >
              <PresentationIcon className="h-3.5 w-3.5" />
              PPT Slides
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('deck3d')
                setIsPlaying(false)
                stopSpeaking()
                sfxWhoosh()
              }}
              aria-pressed={viewMode === 'deck3d'}
              className={`tap-target inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                viewMode === 'deck3d'
                  ? 'bg-[#2DD4BF] text-[#0B1026]'
                  : 'text-[#C6D2F0] hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D Deck
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('comic')
                setIsPlaying(false)
                stopSpeaking()
                sfxWhoosh()
              }}
              aria-pressed={viewMode === 'comic'}
              className={`tap-target inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                viewMode === 'comic'
                  ? 'bg-[#FB7185] text-[#0B1026]'
                  : 'text-[#C6D2F0] hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Comic
            </button>
          </div>
          <button
            type="button"
            onClick={() => setNotesOpen(true)}
            className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-[#F5B942]/50 bg-[#F5B942]/15 px-3 py-2 text-sm font-bold text-[#F5B942] transition hover:bg-[#F5B942]/25"
          >
            <BookText className="h-4 w-4" />
            Comic Notes
          </button>
          <button
            type="button"
            disabled={exportingPptx}
            onClick={() => void handleExportPptx()}
            title="Download mission as a themed PowerPoint (.pptx) deck with speaker notes"
            className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-[#C084FC]/50 bg-[#C084FC]/15 px-3 py-2 text-sm font-bold text-[#E9D5FF] transition hover:bg-[#C084FC]/25 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exportingPptx ? 'Building…' : 'PPTX'}
          </button>
          <button
            type="button"
            onClick={onToggleReadToMe}
            aria-pressed={readToMe}
            className={`tap-target inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold transition ${
              readToMe
                ? 'border-[#2DD4BF] bg-[#2DD4BF]/15 text-[#2DD4BF]'
                : 'border-white/15 bg-[#131B3A] text-[#C6D2F0]'
            }`}
          >
            {readToMe ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            Read to Me
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !sfxOn
              setSfxOn(next)
              setSfxEnabled(next)
            }}
            aria-pressed={sfxOn}
            title="Toggle sound effects"
            className={`tap-target inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold transition ${
              sfxOn
                ? 'border-[#60A5FA] bg-[#60A5FA]/15 text-[#60A5FA]'
                : 'border-white/15 bg-[#131B3A] text-[#C6D2F0]'
            }`}
          >
            <Music className="h-4 w-4" />
            SFX
          </button>
          <button
            type="button"
            onClick={handleOpenAsk}
            className="tap-target inline-flex items-center gap-2 rounded-xl bg-[#F5B942] px-4 py-2 text-sm font-extrabold text-[#0B1026] shadow transition hover:brightness-110"
          >
            <MessageCircleQuestion className="h-4 w-4" />
            Ask {hero.name}
          </button>
        </div>
      </div>

      {/* Mission Heading + Educator Objective */}
      <div className="px-1">
        <h1
          className="text-3xl font-bold tracking-tight text-[var(--ink)] sm:text-4xl"
          style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
        >
          {mission.payload.mission_title}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">{mission.payload.hero_intro}</p>
        <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-bold text-[var(--ink-muted)]">
          <span className="text-[var(--orbital-teal)]">MISSION GOAL:</span>
          <span>
            Master <strong>{mission.topic}</strong> across {scenes.length} explained slides and solve{' '}
            {totalQuestions} checkpoint{totalQuestions === 1 ? '' : 's'} with {hero.name}.
          </span>
        </div>
      </div>

      {/* Interactive Presentation Stage (PPT Slides default | 3D Deck | Optional Comic) */}
      <section ref={stageRef} className="deck-card relative overflow-hidden rounded-3xl p-2 sm:p-3">
        <div className="relative mx-auto w-full overflow-hidden rounded-2xl">
          {viewMode === 'ppt' ? (
            <PresentationStage
              scenes={scenes}
              activeIndex={sceneIndex}
              missionTitle={mission.payload.mission_title}
              topic={mission.topic}
              nasaImageUrl={mission.nasa_image_url}
              sourceFactSummary={mission.source_fact_summary}
              hero={hero}
              imageFailed={imageFailed}
              onImageError={() => setImageFailed(true)}
              onOpenQuiz={() => {
                setIsPlaying(false)
                stopSpeaking()
                sfxImpact()
                setCheckpointOpen(true)
              }}
              hasUnsolvedQuiz={hasQuiz && !quizSolved}
              quizSolved={quizSolved}
            />
          ) : viewMode === 'deck3d' ? (
            <Suspense
              fallback={
                <div className="flex aspect-video w-full items-center justify-center rounded-2xl bg-[#070B1E] text-sm font-bold text-[#2DD4BF]">
                  Charging 3D holographic deck…
                </div>
              }
            >
              <Deck3DStage
                scenes={scenes}
                activeIndex={sceneIndex}
                onSelectScene={(idx) => jumpToScene(idx)}
                onOpenQuiz={() => {
                  setIsPlaying(false)
                  stopSpeaking()
                  sfxImpact()
                  setCheckpointOpen(true)
                }}
                missionTitle={mission.payload.mission_title}
                nasaImageUrl={mission.nasa_image_url}
                hero={hero}
                calmMode={calmMode}
                hasUnsolvedQuiz={hasQuiz && !quizSolved}
              />
            </Suspense>
          ) : (
            <div className="aspect-video w-full overflow-hidden rounded-2xl bg-[#0B1026]">
              <Player
                key={`${mission.mission_id}-${sceneIndex}-comic`}
                ref={playerRef}
                component={SpaceScene}
                inputProps={inputProps}
                durationInFrames={durationInFrames}
                fps={FPS}
                compositionWidth={1280}
                compositionHeight={720}
                style={{ width: '100%', height: '100%' }}
                controls={false}
                acknowledgeRemotionLicense
              />
            </div>
          )}

          {/* Auto-pausing Checkpoint Overlay */}
          {checkpointOpen && hasQuiz && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B1026]/92 p-4 backdrop-blur-sm">
              <div
                ref={quizCardRef}
                className="w-full max-w-xl rounded-3xl border border-[#F5B942]/50 bg-[#131B3A] p-5 shadow-2xl sm:p-6"
              >
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#F5B942]">
                  Checkpoint Quiz · Scene {activeScene.scene_id}
                </div>
                <h2 className="font-display mt-2 text-xl font-bold text-[#F8FAFC] sm:text-2xl">
                  {activeScene.checkpoint_question}
                </h2>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(['A', 'B'] as const).map((opt) => {
                    const text = opt === 'A' ? activeScene.option_a : activeScene.option_b
                    const picked = feedback?.selected === opt
                    const isRight = opt === activeScene.correct_option
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleAnswer(opt)}
                        className={`tap-target flex items-center gap-3 rounded-2xl border p-4 text-left text-sm font-bold transition sm:text-base ${
                          picked && feedback?.correct
                            ? 'border-[#34D399] bg-[#34D399]/20 text-[#F8FAFC]'
                            : picked && !feedback?.correct
                              ? 'border-[#FB7185] bg-[#FB7185]/20 text-[#F8FAFC]'
                              : 'border-white/20 bg-[#0B1026]/80 text-[#F8FAFC] hover:border-[#F5B942]'
                        }`}
                      >
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold"
                          style={{
                            backgroundColor:
                              picked && isRight ? '#34D399' : picked ? '#FB7185' : '#233061',
                            color: picked ? '#0B1026' : '#F8FAFC',
                          }}
                        >
                          {opt}
                        </span>
                        <span className="flex-1">{text}</span>
                      </button>
                    )
                  })}
                </div>

                {feedback && (
                  <div
                    role="status"
                    className={`mt-4 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ${
                      feedback.correct
                        ? 'bg-[#34D399]/18 text-[#34D399]'
                        : 'bg-[#FB7185]/18 text-[#FB7185]'
                    }`}
                  >
                    {feedback.correct ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0" />
                    )}
                    <span>{feedback.message}</span>
                  </div>
                )}

                <div className="mt-4 flex justify-end gap-2">
                  {feedback?.correct && (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckpointOpen(false)
                        if (sceneIndex < scenes.length - 1) {
                          jumpToScene(sceneIndex + 1)
                        } else {
                          void handleFinishMission()
                        }
                      }}
                      className="tap-target rounded-xl bg-[#F5B942] px-5 py-2.5 text-sm font-extrabold text-[#0B1026] transition hover:brightness-110"
                    >
                      {sceneIndex < scenes.length - 1 ? 'Next Scene →' : 'Claim Star XP →'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Playback Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-2 pb-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlayback}
              className="tap-target inline-flex items-center gap-2 rounded-xl bg-[#F5B942] px-4 py-2 text-sm font-extrabold text-[#0B1026] transition hover:brightness-110"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isPlaying ? 'Pause' : deck3dMode ? 'Narrate Slide' : 'Play Scene'}
            </button>
            <button
              type="button"
              onClick={() => jumpToScene(sceneIndex)}
              aria-label="Replay current scene"
              className="tap-target flex items-center justify-center rounded-xl border border-white/15 bg-[#0B1026]/80 text-[#F8FAFC] hover:border-white/35"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            {hasQuiz && (
              <button
                type="button"
                onClick={() => {
                  playerRef.current?.pause()
                  setIsPlaying(false)
                  setCheckpointOpen(true)
                }}
                className="tap-target rounded-xl border border-[#2DD4BF]/50 bg-[#2DD4BF]/15 px-3.5 py-2 text-sm font-bold text-[#2DD4BF] transition hover:bg-[#2DD4BF]/25"
              >
                {quizSolved ? '✓ Quiz Done' : 'Take Checkpoint Quiz'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={sceneIndex === 0}
              onClick={() => jumpToScene(sceneIndex - 1)}
              className="tap-target inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#0B1026]/80 px-3 py-2 text-sm font-bold text-[#F8FAFC] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            {sceneIndex < scenes.length - 1 ? (
              <button
                type="button"
                onClick={() => jumpToScene(sceneIndex + 1)}
                className="tap-target inline-flex items-center gap-1 rounded-xl border border-white/25 bg-[#233061] px-4 py-2 text-sm font-bold text-[#F8FAFC] hover:border-[#F5B942]"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinishMission()}
                className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-[#34D399] px-4 py-2 text-sm font-extrabold text-[#0B1026] transition hover:brightness-110"
              >
                <Trophy className="h-4 w-4" />
                {submitting ? 'Saving…' : 'Finish & Claim XP'}
              </button>
            )}
          </div>
        </div>

        {/* Live voice status + keyboard shortcuts */}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-2 pb-1 text-xs text-[#C6D2F0]/80">
          <div className="flex flex-wrap items-center gap-2">
            {readToMe && !isPlaying && !checkpointOpen && !askOpen && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-2.5 py-0.5 font-semibold text-[#C6D2F0]">
                <span
                  className={`h-2 w-2 rounded-full ${voiceReady ? 'bg-[#34D399]' : 'bg-[#F5B942] animate-pulse'}`}
                  aria-hidden="true"
                />
                {voiceReady ? 'Voice ready (instant play)' : 'Buffering voice…'}
              </span>
            )}
            {readToMe && isPlaying && !checkpointOpen && !askOpen && (
              <span
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2DD4BF]/15 px-2.5 py-0.5 font-bold text-[#2DD4BF]"
              >
                <span className="inline-flex h-3 items-center gap-0.5" aria-hidden="true">
                  <span className="animate-voice-bar h-2 w-0.5 rounded-full bg-[#2DD4BF]" />
                  <span className="animate-voice-bar h-3 w-0.5 rounded-full bg-[#2DD4BF] [animation-delay:120ms]" />
                  <span className="animate-voice-bar h-2 w-0.5 rounded-full bg-[#2DD4BF] [animation-delay:240ms]" />
                </span>
                {voiceLoading
                  ? 'Connecting voice…'
                  : voiceSource === 'neural'
                    ? `${hero.name} Neural Voice`
                    : `${hero.name} Browser Voice`}
              </span>
            )}
            {pptxStatus && (
              <span
                role="status"
                className="rounded-full bg-[#C084FC]/20 px-2.5 py-0.5 font-bold text-[#E9D5FF]"
              >
                {pptxStatus}
              </span>
            )}
          </div>
          <div className="hidden items-center gap-3 sm:flex">
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">Space</kbd> Play/Pause</span>
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">←/→</kbd> Scenes</span>
            <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px]">A</kbd> Ask {hero.name}</span>
          </div>
        </div>
      </section>

      {/* Slide Deck Navigator Pills */}
      <nav aria-label="Mission slides" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {scenes.map((s, idx) => {
          const active = idx === sceneIndex
          const sHasQuiz = Boolean(s.checkpoint_question && (s.correct_option === 'A' || s.correct_option === 'B'))
          const sSolved = sHasQuiz && answers[String(s.scene_id)] === s.correct_option
          return (
            <button
              key={s.scene_id}
              type="button"
              onClick={() => jumpToScene(idx)}
              className={`tap-target flex flex-col items-start rounded-2xl border p-3 text-left transition ${
                active
                  ? 'border-[#F5B942] bg-[#1A244B]'
                  : 'border-white/12 bg-[#131B3A]/85 hover:border-white/30'
              }`}
            >
              <div className="flex w-full items-center justify-between text-xs font-bold">
                <span className={active ? 'text-[#F5B942]' : 'text-[#C6D2F0]'}>
                  Slide {s.scene_id}
                </span>
                {sHasQuiz && (
                  <span className={sSolved ? 'text-[#34D399]' : 'text-[#2DD4BF]'}>
                    {sSolved ? '✓ Quiz' : '★ Quiz'}
                  </span>
                )}
              </div>
              <span className="mt-1 line-clamp-1 text-sm font-bold text-[#F8FAFC]">
                {s.headline}
              </span>
            </button>
          )
        })}
      </nav>

      {/* Grounded Fact Card */}
      <section className="rounded-2xl border border-white/12 bg-[#131B3A]/75 p-4 text-sm leading-relaxed text-[#C6D2F0]">
        <strong className="text-[#F8FAFC]">Mission Fact File: </strong>
        {mission.source_fact_summary}
      </section>

      <AskHeroDrawer
        open={askOpen}
        onClose={() => setAskOpen(false)}
        missionId={mission.mission_id}
        hero={hero}
        sceneContext={`${activeScene?.headline ?? ''}: ${activeScene?.narration_script ?? ''}`}
        ageBand={ageBand}
        readToMe={readToMe}
      />

      {notesOpen && (
        <ComicNotes
          mission={mission}
          hero={hero}
          callsign={callsign}
          onClose={() => setNotesOpen(false)}
        />
      )}
    </div>
  )
}
