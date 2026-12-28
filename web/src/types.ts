export type AgeBand = '6-8' | '9-12' | '13+'

export type HeroEmotion = 'excited' | 'thinking' | 'curious' | 'proud'

export type ScreenId = 'launchpad' | 'classroom' | 'starmap'

export interface VideoScene {
  scene_id: number
  duration_seconds: number
  headline: string
  narration_script: string
  caption_text: string
  hero_emotion: HeroEmotion | string
  visual_keyword: string
  checkpoint_question: string
  option_a: string
  option_b: string
  correct_option: 'A' | 'B' | '' | string
}

export interface MissionVideoPayload {
  mission_title: string
  hero_intro: string
  source_fact_summary: string
  nasa_image_url: string
  scenes: VideoScene[]
}

export interface HeroDefinition {
  id: string
  name: string
  title: string
  tagline: string
  accent_color: string
  secondary_color: string
  avatar_url: string
  badge_emoji: string
  sample_style: string
  is_custom?: boolean
  voice_key?: string
}

export interface CustomHeroSpec {
  id: string
  name: string
  title: string
  tagline: string
  accent_color: string
  secondary_color: string
  badge_emoji: string
  teaching_style: string
  voice_key: string
}

export interface MissionRecord {
  mission_id: string
  explorer_id: string
  hero_id: string
  topic: string
  age_band: AgeBand | string
  nasa_image_url: string
  source_fact_summary: string
  payload: MissionVideoPayload
  custom_hero?: CustomHeroSpec | null
  source_pdf_name?: string
  source_pdf_pages?: number
  score: number
  correct_answers: number
  total_questions: number
  xp_awarded: number
  completed: boolean
  ai_source: string
  created_at: string
  cached_offline?: boolean
}

export interface ExplorerProfile {
  explorer_id: string
  callsign: string
  age_band: AgeBand
  preferred_hero_id: string
  easy_read: boolean
  calm_mode: boolean
  read_to_me: boolean
}

export interface BadgeItem {
  id: string
  name: string
  planet: string
  description: string
  color: string
  xp_required: number
  unlocked: boolean
}

export interface SubmitMissionResponse {
  mission_id: string
  correct_answers: number
  total_questions: number
  score: number
  xp_awarded: number
  total_xp: number
  missions_completed: number
  newly_unlocked_badges: BadgeItem[]
  badges: BadgeItem[]
}

export interface MissionSummary {
  mission_id: string
  hero_id: string
  topic: string
  mission_title: string
  nasa_image_url: string
  score: number
  xp_awarded: number
  completed: boolean
  created_at: string
}

export interface ExplorerProgressResponse {
  explorer_id: string
  callsign: string
  age_band: string
  total_xp: number
  missions_completed: number
  badges: BadgeItem[]
  recent_missions: MissionSummary[]
}

export interface AskHeroResponse {
  hero_id: string
  hero_name: string
  hero_emotion: string
  answer: string
  safe_redirect: boolean
  ai_source: string
}

export const DEFAULT_HEROES: HeroDefinition[] = [
  {
    id: 'iron-man',
    name: 'Iron Man',
    title: 'Armored Genius',
    tagline: 'Builds high-tech suits, runs lab tests, and loves clever math.',
    accent_color: '#F5B942',
    secondary_color: '#EF4444',
    avatar_url: '/heroes/iron-man.svg',
    badge_emoji: '🛠️',
    sample_style: 'Witty genius-inventor energy with workshop blueprints.',
  },
  {
    id: 'thor',
    name: 'Thor',
    title: 'God of Thunder',
    tagline: 'Harnesses lightning energy and turns facts into epic tales.',
    accent_color: '#38BDF8',
    secondary_color: '#EF4444',
    avatar_url: '/heroes/thor.svg',
    badge_emoji: '⚡',
    sample_style: 'Big-hearted heroic Asgardian storytelling.',
  },
  {
    id: 'captain-america',
    name: 'Captain America',
    title: 'First Avenger',
    tagline: 'Leads with grit, teamwork, clear plans, and steady courage.',
    accent_color: '#60A5FA',
    secondary_color: '#EF4444',
    avatar_url: '/heroes/captain-america.svg',
    badge_emoji: '🛡️',
    sample_style: 'Steady, encouraging team-captain step-by-step coaching.',
  },
  {
    id: 'doctor-doom',
    name: 'Doctor Doom',
    title: 'Latverian Sovereign',
    tagline: 'Demands sharp logic, bold mastery, and scientific precision.',
    accent_color: '#34D399',
    secondary_color: '#94A3B8',
    avatar_url: '/heroes/doctor-doom.svg',
    badge_emoji: '👑',
    sample_style: 'Theatrical, regal, kid-safe rival science mentor.',
  },
  {
    id: 'spider-man',
    name: 'Spider-Man',
    title: 'Web-Slinging Scientist',
    tagline: 'Swings past skyscrapers and makes tricky ideas feel fun.',
    accent_color: '#FB7185',
    secondary_color: '#60A5FA',
    avatar_url: '/heroes/spider-man.svg',
    badge_emoji: '🕸️',
    sample_style: 'Energetic neighborhood scientist who loves pizza and everyday examples.',
  },
  {
    id: 'captain-marvel',
    name: 'Captain Marvel',
    title: 'Cosmic Pilot',
    tagline: 'Soars across glowing galaxies and inspires bold discoveries.',
    accent_color: '#2DD4BF',
    secondary_color: '#F5B942',
    avatar_url: '/heroes/captain-marvel.svg',
    badge_emoji: '🌟',
    sample_style: 'Confident, inspiring cosmic pilot guiding every voyage.',
  },
  {
    id: 'black-panther',
    name: 'Black Panther',
    title: 'Wakandan Innovator',
    tagline: 'Combines sharp strategy, cutting-edge tech, and deep wisdom.',
    accent_color: '#C084FC',
    secondary_color: '#E2E8F0',
    avatar_url: '/heroes/black-panther.svg',
    badge_emoji: '🐾',
    sample_style: 'Calm strategist connecting science, engineering, and history.',
  },
  {
    id: 'hulk',
    name: 'Hulk',
    title: 'Gamma Scientist',
    tagline: 'Brings giant strength and brilliant lab curiosity together.',
    accent_color: '#4ADE80',
    secondary_color: '#A3E635',
    avatar_url: '/heroes/hulk.svg',
    badge_emoji: '💥',
    sample_style: 'Gentle powerhouse scientist who smashes confusing ideas into easy steps.',
  },
]

export const STARTER_TOPICS = [
  'Fractions',
  'Black Holes',
  'Photosynthesis',
  'Ancient History',
  'Solar System',
  'Volcanoes',
]
