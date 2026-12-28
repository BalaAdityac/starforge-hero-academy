import { useState } from 'react'
import { ChevronDown, ChevronUp, HelpCircle, ImageOff, Sparkles } from 'lucide-react'
import type { HeroDefinition, VideoScene } from '../types'

export interface PresentationStageProps {
  scenes: VideoScene[]
  activeIndex: number
  missionTitle: string
  topic: string
  nasaImageUrl: string
  sourceFactSummary: string
  hero: HeroDefinition
  imageFailed: boolean
  onImageError: () => void
  onOpenQuiz?: () => void
  hasUnsolvedQuiz?: boolean
  quizSolved?: boolean
}

function splitExplanation(narration: string, caption: string): string[] {
  const source = narration.trim().length >= caption.trim().length ? narration.trim() : caption.trim()
  const parts = source
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length === 0) return [caption.trim() || 'Explore this key idea step by step.']
  return parts.slice(0, 3)
}

function cleanTitle(raw: string): string {
  return (raw || '').trim().replace(/\.+$/, '')
}

/**
 * Primary interactive 16:9 PPT slide stage built with Anthropic pptx skill standards:
 * - Rotating varied slide layouts (Two-Column Split, Visual Left + Steps, Takeaway + Split)
 * - Clean circular numbered badges as repeating visual motif (no edge bars or title underlines)
 * - Serif display headline + clean sans body hierarchy, generous breathing room, left-aligned copy
 * - Theme-aware via active theme-factory CSS custom properties
 * - Same-origin proxied NASA archive photography + toggleable Speaker Notes / Full Explanation
 */
export function PresentationStage({
  scenes,
  activeIndex,
  missionTitle,
  topic,
  nasaImageUrl,
  sourceFactSummary,
  hero,
  imageFailed,
  onImageError,
  onOpenQuiz,
  hasUnsolvedQuiz,
  quizSolved,
}: PresentationStageProps) {
  const [notesExpanded, setNotesExpanded] = useState(true)
  const scene = scenes[activeIndex] || scenes[0]
  if (!scene) return null

  const slideNumber = activeIndex + 1
  const layoutKind = activeIndex % 3
  const headline = cleanTitle(scene.headline)
  const points = splitExplanation(scene.narration_script, scene.caption_text)
  const proxiedUrl =
    nasaImageUrl && nasaImageUrl.startsWith('https://images-assets.nasa.gov/')
      ? `/api/image-proxy?url=${encodeURIComponent(nasaImageUrl)}`
      : nasaImageUrl

  const renderVisual = (heightClass: string) => (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-white/10 ${heightClass}`}
      style={{ backgroundColor: 'var(--bg-space)' }}
    >
      {!imageFailed && proxiedUrl ? (
        <img
          src={proxiedUrl}
          alt={`NASA space photo for ${scene.visual_keyword || topic}`}
          onError={onImageError}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center">
          <ImageOff className="h-8 w-8 text-[var(--ink-muted)]" />
          <span className="text-sm font-bold text-[var(--ink)]">{scene.visual_keyword || topic}</span>
          <span className="text-xs text-[var(--ink-muted)]">NASA image unavailable offline</span>
        </div>
      )}
      {scene.visual_keyword && (
        <div className="absolute bottom-2.5 left-2.5 rounded-lg bg-black/72 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
          {scene.visual_keyword}
        </div>
      )}
    </div>
  )

  return (
    <div className="flex flex-col gap-3">
      {/* 16:9 Slide Canvas */}
      <article
        aria-label={`Slide ${slideNumber} of ${scenes.length}: ${headline}`}
        className="relative flex min-h-[360px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-white/12 p-5 sm:aspect-video sm:p-8"
        style={{
          background:
            'linear-gradient(155deg, color-mix(in srgb, var(--bg-panel) 96%, #000) 0%, color-mix(in srgb, var(--bg-space) 98%, #000) 100%)',
        }}
      >
        {/* Subtle slide top meta */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold"
              style={{ backgroundColor: 'var(--solar-gold)', color: 'var(--bg-space)' }}
            >
              {slideNumber}
            </span>
            <span className="font-semibold text-[var(--ink)]">{missionTitle}</span>
          </div>
          <span className="rounded-full bg-white/8 px-2.5 py-1 font-semibold">
            Slide {slideNumber} / {scenes.length}
          </span>
        </div>

        {/* Varied Slide Layouts */}
        {layoutKind === 0 && (
          <div className="my-5 grid flex-1 grid-cols-1 items-center gap-6 md:grid-cols-12">
            <div className="flex flex-col gap-4 md:col-span-7">
              <h2
                className="text-2xl font-bold leading-tight text-[var(--ink)] sm:text-4xl"
                style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
              >
                {headline}
              </h2>
              <div
                className="rounded-2xl p-4 sm:p-5"
                style={{ backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 55%, transparent)' }}
              >
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--solar-gold)]">
                  Core explanation
                </p>
                <ul className="space-y-2 text-sm leading-relaxed text-[var(--ink)] sm:text-base">
                  {points.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: 'var(--orbital-teal)' }}
                      />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="md:col-span-5">{renderVisual('h-52 sm:h-64')}</div>
          </div>
        )}

        {layoutKind === 1 && (
          <div className="my-5 grid flex-1 grid-cols-1 items-center gap-6 md:grid-cols-12">
            <div className="md:col-span-5">{renderVisual('h-52 sm:h-72')}</div>
            <div className="flex flex-col gap-3 md:col-span-7">
              <h2
                className="text-2xl font-bold leading-tight text-[var(--ink)] sm:text-4xl"
                style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
              >
                {headline}
              </h2>
              <div className="mt-1 flex flex-col gap-2.5">
                {points.map((pt, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 rounded-2xl p-3.5"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 52%, transparent)' }}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
                      style={{ backgroundColor: 'var(--orbital-teal)', color: 'var(--bg-space)' }}
                    >
                      {i + 1}
                    </span>
                    <p className="text-sm leading-relaxed text-[var(--ink)] sm:text-base">{pt}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {layoutKind === 2 && (
          <div className="my-5 flex flex-1 flex-col justify-center gap-4">
            <h2
              className="text-2xl font-bold leading-tight text-[var(--ink)] sm:text-4xl"
              style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
            >
              {headline}
            </h2>
            <div
              className="rounded-2xl p-4 sm:p-5"
              style={{ backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 62%, transparent)' }}
            >
              <p className="text-base font-semibold leading-relaxed text-[var(--ink)] sm:text-lg">
                {scene.caption_text || points[0]}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div
                className="rounded-2xl p-4 md:col-span-7"
                style={{ backgroundColor: 'color-mix(in srgb, var(--bg-deck) 85%, transparent)' }}
              >
                <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--solar-gold)]">
                  Why it matters
                </p>
                <p className="text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                  {points[1] || scene.narration_script || sourceFactSummary}
                </p>
              </div>
              <div className="md:col-span-5">{renderVisual('h-36 sm:h-40')}</div>
            </div>
          </div>
        )}

        {/* Slide footer + Quiz CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs text-[var(--ink-muted)]">
          <div className="flex items-center gap-2">
            <img
              src={hero.avatar_url}
              alt={hero.name}
              className="h-7 w-7 rounded-full border border-white/20 object-cover"
            />
            <span>
              <strong className="text-[var(--ink)]">{hero.name}</strong> · {hero.title}
            </span>
          </div>
          {hasUnsolvedQuiz && onOpenQuiz ? (
            <button
              type="button"
              onClick={onOpenQuiz}
              className="tap-target inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold transition hover:brightness-110"
              style={{ backgroundColor: 'var(--solar-gold)', color: 'var(--bg-space)' }}
            >
              <HelpCircle className="h-4 w-4" />
              Answer checkpoint quiz
            </button>
          ) : quizSolved ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#34D399]/18 px-3 py-1 font-bold text-[#34D399]">
              <Sparkles className="h-3.5 w-3.5" />
              Checkpoint solved
            </span>
          ) : (
            <span className="italic">Source: NASA Image Archive</span>
          )}
        </div>
      </article>

      {/* Collapsible Speaker Notes / Full Hero Explanation */}
      <div
        className="rounded-2xl border border-white/10 px-4 py-3"
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg-deck) 88%, transparent)' }}
      >
        <button
          type="button"
          onClick={() => setNotesExpanded((v) => !v)}
          aria-expanded={notesExpanded}
          className="flex w-full items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-[var(--solar-gold)]"
        >
          <span>Speaker notes &amp; full explanation ({hero.name})</span>
          {notesExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {notesExpanded && (
          <p className="mt-2 max-w-[76ch] text-sm leading-relaxed text-[var(--ink-muted)]">
            {scene.narration_script || scene.caption_text}
          </p>
        )}
      </div>
    </div>
  )
}

export default PresentationStage
