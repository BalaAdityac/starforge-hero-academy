import React, { useState } from 'react'
import { Mic, MicOff, Send, ShieldCheck, Sparkles, Volume2, X } from 'lucide-react'
import type { AgeBand, HeroDefinition } from '../types'
import { askHero } from '../lib/api'
import { canListen, speakAsHero, startVoiceCapture } from '../lib/speech'
import { sfxZap } from '../lib/sfx'

interface AskHeroDrawerProps {
  open: boolean
  onClose: () => void
  missionId: string
  hero: HeroDefinition
  sceneContext: string
  ageBand: AgeBand
  readToMe: boolean
}

interface Message {
  id: string
  role: 'kid' | 'hero'
  text: string
  safeRedirect?: boolean
}

export function AskHeroDrawer({
  open,
  onClose,
  missionId,
  hero,
  sceneContext,
  ageBand,
  readToMe,
}: AskHeroDrawerProps) {
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [listening, setListening] = useState(false)
  const [stopListenFn, setStopListenFn] = useState<(() => void) | null>(null)
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'hero',
      text: `Hey explorer! Ask me anything about this scene—by typing or tapping the microphone!`,
    },
  ])

  if (!open) return null

  const submitQuestion = async (rawText: string) => {
    const trimmed = rawText.trim()
    if (!trimmed || loading) return
    setQuestion('')
    sfxZap()
    setMessages((prev) => [...prev, { id: `k-${Date.now()}`, role: 'kid', text: trimmed }])
    setLoading(true)
    try {
      const reply = await askHero({
        mission_id: missionId,
        question: trimmed,
        scene_context: sceneContext,
        age_band: ageBand,
      })
      setMessages((prev) => [
        ...prev,
        {
          id: `h-${Date.now()}`,
          role: 'hero',
          text: reply.answer,
          safeRedirect: reply.safe_redirect,
        },
      ])
      if (readToMe) {
        void speakAsHero(hero.voice_key || hero.id, reply.answer)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleToggleMic = () => {
    if (listening && stopListenFn) {
      stopListenFn()
      setListening(false)
      setStopListenFn(null)
      return
    }
    setListening(true)
    const stopper = startVoiceCapture(
      (transcript) => {
        setQuestion(transcript)
      },
      () => {
        setListening(false)
        setStopListenFn(null)
      }
    )
    setStopListenFn(() => stopper)
  }

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void submitQuestion(question)
  }

  const quickPrompts = [
    'Can you give me a real-life example?',
    'Why does this happen?',
    'Explain it one more simple way!',
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#050814]/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Ask ${hero.name}`}
    >
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-t-3xl border border-white/15 bg-[#131B3A] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <img
              src={hero.avatar_url}
              alt={hero.name}
              className="h-12 w-12 rounded-2xl border-2 object-cover"
              style={{ borderColor: hero.accent_color }}
            />
            <div>
              <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
                Ask {hero.name}
              </h2>
              <p className="text-xs text-[#C6D2F0]">Video paused — resume whenever you're ready</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ask the Hero drawer"
            className="tap-target flex items-center justify-center rounded-xl bg-white/10 text-[#F8FAFC] hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'kid' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:text-base ${
                  msg.role === 'kid'
                    ? 'bg-[#233061] text-[#F8FAFC]'
                    : 'border border-white/10 bg-[#0B1026]/80 text-[#F8FAFC]'
                }`}
              >
                {msg.safeRedirect && (
                  <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#2DD4BF]/15 px-2.5 py-0.5 text-xs font-bold text-[#2DD4BF]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Safe Academy Redirect
                  </div>
                )}
                <p>{msg.text}</p>
                {msg.role === 'hero' && (
                  <button
                    type="button"
                    onClick={() => void speakAsHero(hero.voice_key || hero.id, msg.text)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#C6D2F0] hover:text-[#F5B942]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Read aloud
                  </button>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0B1026]/70 px-4 py-3 text-sm text-[#C6D2F0]">
                <Sparkles className="h-4 w-4 text-[#F5B942]" />
                {hero.name} is thinking…
              </div>
            </div>
          )}
        </div>

        {/* Quick prompts */}
        <div className="flex flex-wrap gap-2 px-4 pb-2 sm:px-5">
          {quickPrompts.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void submitQuestion(chip)}
              disabled={loading}
              className="tap-target rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#C6D2F0] transition hover:border-[#F5B942]/60 hover:text-white"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={handleFormSubmit}
          className="flex items-center gap-2 border-t border-white/10 p-4 sm:p-5"
        >
          {canListen() && (
            <button
              type="button"
              onClick={handleToggleMic}
              aria-label={listening ? 'Stop listening' : 'Ask with voice'}
              className={`tap-target flex shrink-0 items-center justify-center rounded-xl transition ${
                listening
                  ? 'bg-[#FB7185] text-[#0B1026]'
                  : 'bg-white/10 text-[#F8FAFC] hover:bg-white/20'
              }`}
            >
              {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask ${hero.name} a question…`}
            className="tap-target min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0B1026] px-4 py-2 text-sm text-[#F8FAFC] placeholder:text-[#C6D2F0]/60 focus:border-[#F5B942]"
            maxLength={300}
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            aria-label="Send question"
            className="tap-target flex shrink-0 items-center justify-center rounded-xl bg-[#F5B942] px-4 font-bold text-[#0B1026] transition hover:brightness-110 disabled:opacity-45"
          >
            <Send className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  )
}
