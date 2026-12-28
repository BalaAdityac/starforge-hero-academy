import { useState } from 'react'
import { Check, Copy, Printer, ShieldCheck, Sparkles, X } from 'lucide-react'
import type { HeroDefinition, MissionRecord } from '../types'

interface ComicNotesProps {
  mission: MissionRecord
  hero: HeroDefinition
  callsign: string
  score?: number
  onClose?: () => void
  embedded?: boolean
}

const SFX_WORDS = ['WHOOSH!', 'EUREKA!', 'POW!', 'BOOM!', 'ZAP!', 'VICTORY!']
const PANEL_TINTS = ['#FEF3C7', '#DBEAFE', '#DCFCE7', '#FCE7F3', '#EDE9FE', '#FFEDD5']

export function ComicNotes({
  mission,
  hero,
  callsign,
  score,
  onClose,
  embedded = false,
}: ComicNotesProps) {
  const [copied, setCopied] = useState(false)
  const displayScore = score ?? mission.score ?? 100

  const handleCopy = async () => {
    const lines = [
      `STARFORGE COMICS — ${mission.payload.mission_title}`,
      `Mentor: ${hero.name} (${hero.title}) | Explorer: ${callsign} | Score: ${displayScore}%`,
      '',
      ...mission.payload.scenes.map((s) => {
        const base = `Panel ${s.scene_id} — ${s.headline}: ${s.caption_text}`
        if (s.checkpoint_question && (s.correct_option === 'A' || s.correct_option === 'B')) {
          const correctText = s.correct_option === 'A' ? s.option_a : s.option_b
          return `${base}\n  ✓ Quiz Mastered: ${s.checkpoint_question} -> ${correctText}`
        }
        return base
      }),
      '',
      `Secret Fact File: ${mission.source_fact_summary}`,
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  }

  const sheet = (
    <article
      className="comic-sheet comic-panel relative mx-auto w-full max-w-4xl overflow-hidden bg-[#FFFDF4] text-[#050814]"
      aria-label={`Comic-style study notes for ${mission.payload.mission_title}`}
    >
      {/* Classic Comic Issue Masthead */}
      <div
        className="comic-halftone relative border-b-4 border-[#050814] p-4 sm:p-6"
        style={{ backgroundColor: hero.accent_color }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 border-[3px] border-[#050814] bg-[#050814] px-3 py-0.5 text-xs font-black uppercase tracking-wider text-[#FDE047]">
              <span>STARFORGE COMICS</span>
              <span>•</span>
              <span>ISSUE #{mission.payload.scenes.length}01</span>
              <span>•</span>
              <span>{hero.name.toUpperCase()} EDITION</span>
            </div>
            <h2
              className="font-comic mt-2 text-4xl leading-none text-[#050814] sm:text-5xl"
              style={{ textShadow: '3px 3px 0px #FFFFFF' }}
            >
              {mission.payload.mission_title}
            </h2>
            <p className="mt-1.5 text-sm font-extrabold text-[#050814]/90">
              Starring Explorer <strong>{callsign}</strong> &amp; {hero.name} ({hero.title}) · Topic:{' '}
              {mission.topic}
            </p>
            {mission.source_pdf_name && (
              <div className="mt-2 inline-flex items-center gap-1.5 border-2 border-[#050814] bg-[#FFFDF4] px-2.5 py-0.5 text-xs font-black text-[#050814]">
                📄 From PDF: {mission.source_pdf_name}
                {mission.source_pdf_pages ? ` (${mission.source_pdf_pages}p)` : ''}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Score Starburst Stamp */}
            <div className="comic-badge -rotate-3 bg-[#FDE047] px-4 py-2 text-center">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#050814]">
                Mission Score
              </div>
              <div className="font-comic text-3xl leading-none text-[#050814]">
                {displayScore}%
              </div>
            </div>
            {onClose && !embedded && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close comic notes"
                className="no-print tap-target flex items-center justify-center border-[3px] border-[#050814] bg-[#FFFDF4] text-[#050814] hover:bg-[#050814] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="no-print mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="tap-target comic-badge inline-flex items-center gap-2 bg-[#050814] px-4 py-2 text-sm font-extrabold text-[#FDE047] transition hover:translate-y-[-1px]"
          >
            <Printer className="h-4 w-4" />
            Print / Save Comic PDF
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="tap-target comic-badge inline-flex items-center gap-2 bg-[#FFFDF4] px-4 py-2 text-sm font-extrabold text-[#050814] transition hover:bg-[#FDE047]"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied Notes!' : 'Copy Study Notes'}
          </button>
        </div>
      </div>

      {/* Comic Story Panels Grid */}
      <div className="grid grid-cols-1 gap-5 bg-[#FFFDF4] p-4 sm:grid-cols-2 sm:p-6">
        {mission.payload.scenes.map((scene, idx) => {
          const sfx = SFX_WORDS[idx % SFX_WORDS.length]
          const bg = PANEL_TINTS[idx % PANEL_TINTS.length]
          const hasQuiz = Boolean(
            scene.checkpoint_question && (scene.correct_option === 'A' || scene.correct_option === 'B')
          )
          const correctText =
            scene.correct_option === 'A' ? scene.option_a : scene.option_b

          return (
            <section
              key={scene.scene_id}
              className="comic-panel comic-halftone flex flex-col justify-between gap-3 p-4"
              style={{
                backgroundColor: bg,
                transform: idx % 2 === 0 ? 'rotate(-0.6deg)' : 'rotate(0.6deg)',
              }}
            >
              {/* Panel Top Strip */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src={hero.avatar_url}
                    alt={hero.name}
                    className="h-14 w-14 shrink-0 border-[3px] border-[#050814] bg-[#050814] object-cover"
                  />
                  <div>
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#050814]/70">
                      Panel {scene.scene_id} · {scene.visual_keyword}
                    </div>
                    <h3 className="font-comic text-2xl leading-tight text-[#050814]">
                      {scene.headline}
                    </h3>
                  </div>
                </div>
                <span className="comic-badge shrink-0 rotate-6 bg-[#FDE047] px-2.5 py-0.5 font-comic text-lg leading-tight text-[#050814]">
                  {sfx}
                </span>
              </div>

              {/* Speech Bubble Takeaway */}
              <div className="comic-bubble mt-2 bg-[#FFFDF4] p-3 text-sm font-bold leading-snug text-[#050814]">
                <span className="mr-1 font-black uppercase text-[#B91C1C]">{hero.name}:</span>
                &ldquo;{scene.caption_text}&rdquo;
              </div>

              {/* Quiz Victory Strip */}
              {hasQuiz && (
                <div className="border-[3px] border-[#050814] bg-[#34D399] p-2.5 text-xs font-extrabold text-[#050814]">
                  <div className="inline-flex items-center gap-1 uppercase tracking-wider">
                    <Sparkles className="h-3.5 w-3.5" />
                    Quiz Mastered!
                  </div>
                  <p className="mt-0.5 font-bold">{scene.checkpoint_question}</p>
                  <p className="mt-0.5 inline-block border-2 border-[#050814] bg-[#FFFDF4] px-2 py-0.5 font-black">
                    ✓ {correctText}
                  </p>
                </div>
              )}
            </section>
          )
        })}
      </div>

      {/* Educator Mini-Challenge Transfer Box */}
      <div className="border-t-4 border-[#050814] bg-[#FEF3C7] p-4 text-[#050814] sm:p-5">
        <div className="inline-flex items-center gap-1.5 border-2 border-[#050814] bg-[#050814] px-2.5 py-0.5 text-[11px] font-black uppercase text-[#FDE047]">
          Try This Mission Off-Screen!
        </div>
        <p className="mt-2 text-sm font-bold leading-snug">
          Explain <strong>{mission.topic}</strong> to a friend, parent, or toy in{' '}
          <strong>one short sentence</strong>, then sketch your favorite comic panel from memory!
          {hero.name} awards bonus hero confidence every time you teach what you learned.
        </p>
      </div>

      {/* Secret Fact File Footer Banner */}
      <div className="border-t-4 border-[#050814] bg-[#0B1026] p-4 text-[#F8FAFC] sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <div className="inline-flex items-center gap-1.5 bg-[#FDE047] px-2.5 py-0.5 text-xs font-black uppercase text-[#050814]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Hero&apos;s Secret Fact File
            </div>
            <p className="mt-2 text-sm font-bold leading-relaxed text-[#F8FAFC]">
              {mission.source_fact_summary}
            </p>
            <p className="mt-1.5 font-comic text-lg tracking-wider text-[#F5B942]">
              TO BE CONTINUED… NEXT MISSION AWAITS ON THE LAUNCHPAD!
            </p>
          </div>
        </div>
      </div>
    </article>
  )

  if (embedded) return sheet

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Comic Study Notes"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#050814]/85 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="my-4">{sheet}</div>
    </div>
  )
}
