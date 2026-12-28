import {
  DEFAULT_HEROES,
  type AgeBand,
  type AskHeroResponse,
  type BadgeItem,
  type CustomHeroSpec,
  type ExplorerProgressResponse,
  type HeroDefinition,
  type MissionRecord,
  type SubmitMissionResponse,
} from '../types'
import { cacheMissionOffline, listOfflineMissions } from './db'

const OFFLINE_BADGES: Array<Omit<BadgeItem, 'unlocked'>> = [
  {
    id: 'mercury-spark',
    name: 'Mercury Spark',
    planet: 'Mercury',
    description: 'Launch your very first StarForge space mission!',
    color: '#F5B942',
    xp_required: 50,
  },
  {
    id: 'venus-glow',
    name: 'Venus Glow',
    planet: 'Venus',
    description: 'Reach 150 XP by solving hero checkpoints.',
    color: '#FB7185',
    xp_required: 150,
  },
  {
    id: 'earth-scholar',
    name: 'Terra Scholar',
    planet: 'Earth',
    description: 'Earn 300 XP across your space academy voyage.',
    color: '#2DD4BF',
    xp_required: 300,
  },
  {
    id: 'mars-rover',
    name: 'Mars Pioneer',
    planet: 'Mars',
    description: 'Collect 500 XP and chart the Red Planet!',
    color: '#F97316',
    xp_required: 500,
  },
  {
    id: 'saturn-rings',
    name: 'Saturn Ringmaster',
    planet: 'Saturn',
    description: 'Reach 800 XP as a Master Cosmic Explorer.',
    color: '#60A5FA',
    xp_required: 800,
  },
]

function buildBadges(totalXp: number): BadgeItem[] {
  return OFFLINE_BADGES.map((b) => ({
    ...b,
    unlocked: totalXp >= b.xp_required,
  }))
}

export async function fetchHeroes(): Promise<HeroDefinition[]> {
  try {
    const res = await fetch('/api/heroes')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as HeroDefinition[]
  } catch {
    return DEFAULT_HEROES
  }
}

export async function generateMission(params: {
  explorer_id: string
  callsign: string
  age_band: AgeBand
  hero_id: string
  topic: string
  custom_hero?: CustomHeroSpec | null
}): Promise<MissionRecord> {
  const res = await fetch('/api/missions/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  if (!res.ok) {
    throw new Error(`Mission launch failed (HTTP ${res.status})`)
  }
  const record = (await res.json()) as MissionRecord
  await cacheMissionOffline(record)
  return record
}

export async function generateMissionFromPdf(params: {
  file: File
  explorer_id: string
  callsign: string
  age_band: AgeBand
  hero_id: string
  topic_hint?: string
  custom_hero?: CustomHeroSpec | null
}): Promise<MissionRecord> {
  const form = new FormData()
  form.append('file', params.file)
  form.append('explorer_id', params.explorer_id)
  form.append('callsign', params.callsign)
  form.append('age_band', params.age_band)
  form.append('hero_id', params.hero_id)
  form.append('topic_hint', params.topic_hint || '')
  if (params.custom_hero) {
    form.append('custom_hero_json', JSON.stringify(params.custom_hero))
  }
  const res = await fetch('/api/missions/from-pdf', {
    method: 'POST',
    body: form,
  })
  if (!res.ok) {
    let detail = `PDF mission failed (HTTP ${res.status})`
    try {
      const errBody = (await res.json()) as { detail?: string }
      if (errBody.detail) detail = errBody.detail
    } catch {
      // Keep default detail
    }
    throw new Error(detail)
  }
  const record = (await res.json()) as MissionRecord
  await cacheMissionOffline(record)
  return record
}

export async function askHero(params: {
  mission_id: string
  question: string
  scene_context: string
  age_band: AgeBand
}): Promise<AskHeroResponse> {
  try {
    const res = await fetch(`/api/missions/${encodeURIComponent(params.mission_id)}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: params.question,
        scene_context: params.scene_context,
        age_band: params.age_band,
      }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as AskHeroResponse
  } catch {
    return {
      hero_id: 'iron-man',
      hero_name: 'Your Mentor',
      hero_emotion: 'curious',
      answer:
        "You're cruising offline right now! Try replaying the scene caption, and ask again once Wi-Fi reconnects so I can beam back a fresh answer!",
      safe_redirect: false,
      ai_source: 'offline',
    }
  }
}

export async function submitMission(params: {
  mission: MissionRecord
  explorer_id: string
  callsign: string
  age_band: AgeBand
  answers: Record<string, string>
}): Promise<SubmitMissionResponse> {
  try {
    const res = await fetch(
      `/api/missions/${encodeURIComponent(params.mission.mission_id)}/submit`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          explorer_id: params.explorer_id,
          callsign: params.callsign,
          age_band: params.age_band,
          answers: params.answers,
        }),
      }
    )
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const result = (await res.json()) as SubmitMissionResponse
    await cacheMissionOffline({
      ...params.mission,
      completed: true,
      score: Math.max(params.mission.score, result.score),
      correct_answers: Math.max(params.mission.correct_answers, result.correct_answers),
      xp_awarded: Math.max(params.mission.xp_awarded, result.xp_awarded || 50),
    })
    return result
  } catch {
    // Offline calculation so kids still get celebration + local vault completion.
    const quizScenes = params.mission.payload.scenes.filter(
      (s) => s.checkpoint_question && (s.correct_option === 'A' || s.correct_option === 'B')
    )
    let correct = 0
    for (const s of quizScenes) {
      if ((params.answers[String(s.scene_id)] || '').toUpperCase() === s.correct_option) {
        correct += 1
      }
    }
    const score = quizScenes.length ? Math.round((correct / quizScenes.length) * 100) : 100
    const xpAwarded = 50 + correct * 20
    const updatedMission: MissionRecord = {
      ...params.mission,
      completed: true,
      score: Math.max(params.mission.score, score),
      correct_answers: Math.max(params.mission.correct_answers, correct),
      xp_awarded: Math.max(params.mission.xp_awarded, xpAwarded),
    }
    await cacheMissionOffline(updatedMission)
    const vault = await listOfflineMissions()
    const totalXp = vault.reduce((acc, m) => acc + (m.completed ? m.xp_awarded || 0 : 0), 0)
    const badges = buildBadges(totalXp)
    return {
      mission_id: params.mission.mission_id,
      correct_answers: correct,
      total_questions: quizScenes.length,
      score,
      xp_awarded: xpAwarded,
      total_xp: totalXp,
      missions_completed: vault.filter((m) => m.completed).length,
      newly_unlocked_badges: badges.filter((b) => b.unlocked && totalXp - xpAwarded < b.xp_required),
      badges,
    }
  }
}

export async function fetchExplorerProgress(
  explorerId: string,
  callsign: string,
  ageBand: AgeBand
): Promise<ExplorerProgressResponse> {
  try {
    const res = await fetch(`/api/explorers/${encodeURIComponent(explorerId)}/progress`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as ExplorerProgressResponse
  } catch {
    const vault = await listOfflineMissions()
    const totalXp = vault.reduce((acc, m) => acc + (m.completed ? m.xp_awarded || 0 : 0), 0)
    return {
      explorer_id: explorerId,
      callsign,
      age_band: ageBand,
      total_xp: totalXp,
      missions_completed: vault.filter((m) => m.completed).length,
      badges: buildBadges(totalXp),
      recent_missions: vault.map((m) => ({
        mission_id: m.mission_id,
        hero_id: m.hero_id,
        topic: m.topic,
        mission_title: m.payload.mission_title,
        nasa_image_url: m.nasa_image_url,
        score: m.score,
        xp_awarded: m.xp_awarded,
        completed: m.completed,
        created_at: m.created_at,
      })),
    }
  }
}

export async function exportMissionPptx(
  mission: MissionRecord,
  themeId = 'midnight-galaxy'
): Promise<void> {
  const res = await fetch('/api/missions/export-pptx', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mission, theme_id: themeId }),
  })
  if (!res.ok) {
    throw new Error(`PPTX export failed (HTTP ${res.status})`)
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const slug =
    mission.topic
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'mission'
  const a = document.createElement('a')
  a.href = url
  a.download = `starforge-${slug}.pptx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
