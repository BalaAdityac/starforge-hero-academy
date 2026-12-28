import type { ExplorerProfile, MissionRecord } from '../types'

const DB_NAME = 'starforge-vault-v1'
const DB_VERSION = 1
const PROFILE_STORE = 'profile'
const MISSIONS_STORE = 'missions'
const PROFILE_KEY = 'anonymous-explorer'

const CALLSIGN_WORDS = [
  'Comet',
  'Nova',
  'Orbit',
  'Meteor',
  'Nebula',
  'Pulsar',
  'Quasar',
  'Astra',
  'Cosmo',
  'Zenith',
]

export function generateRandomCallsign(): string {
  const word = CALLSIGN_WORDS[Math.floor(Math.random() * CALLSIGN_WORDS.length)]
  const num = Math.floor(10 + Math.random() * 89)
  return `${word}-${num}`
}

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `exp-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
}

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(PROFILE_STORE)) {
        db.createObjectStore(PROFILE_STORE)
      }
      if (!db.objectStoreNames.contains(MISSIONS_STORE)) {
        db.createObjectStore(MISSIONS_STORE, { keyPath: 'mission_id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export function defaultProfile(): ExplorerProfile {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return {
    explorer_id: createUuid(),
    callsign: generateRandomCallsign(),
    age_band: '9-12',
    preferred_hero_id: 'iron-man',
    easy_read: false,
    calm_mode: Boolean(prefersReduced),
    read_to_me: true,
  }
}

export async function loadExplorerProfile(): Promise<ExplorerProfile> {
  try {
    const db = await openVault()
    const existing = await new Promise<ExplorerProfile | undefined>((resolve, reject) => {
      const tx = db.transaction(PROFILE_STORE, 'readonly')
      const req = tx.objectStore(PROFILE_STORE).get(PROFILE_KEY)
      req.onsuccess = () => resolve(req.result as ExplorerProfile | undefined)
      req.onerror = () => reject(req.error)
    })
    db.close()
    if (existing && existing.explorer_id) {
      return existing
    }
  } catch {
    // Fallback if IndexedDB is blocked in private mode
  }
  const fresh = defaultProfile()
  await saveExplorerProfile(fresh)
  return fresh
}

export async function saveExplorerProfile(profile: ExplorerProfile): Promise<void> {
  try {
    const db = await openVault()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROFILE_STORE, 'readwrite')
      tx.objectStore(PROFILE_STORE).put(profile, PROFILE_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Non-fatal fallback
  }
}

export async function cacheMissionOffline(mission: MissionRecord): Promise<void> {
  try {
    const db = await openVault()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MISSIONS_STORE, 'readwrite')
      tx.objectStore(MISSIONS_STORE).put({ ...mission, cached_offline: true })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Non-fatal fallback
  }
}

export async function listOfflineMissions(): Promise<MissionRecord[]> {
  try {
    const db = await openVault()
    const items = await new Promise<MissionRecord[]>((resolve, reject) => {
      const tx = db.transaction(MISSIONS_STORE, 'readonly')
      const req = tx.objectStore(MISSIONS_STORE).getAll()
      req.onsuccess = () => resolve((req.result as MissionRecord[]) || [])
      req.onerror = () => reject(req.error)
    })
    db.close()
    return items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  } catch {
    return []
  }
}

export async function getOfflineMission(missionId: string): Promise<MissionRecord | null> {
  try {
    const db = await openVault()
    const item = await new Promise<MissionRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(MISSIONS_STORE, 'readonly')
      const req = tx.objectStore(MISSIONS_STORE).get(missionId)
      req.onsuccess = () => resolve(req.result as MissionRecord | undefined)
      req.onerror = () => reject(req.error)
    })
    db.close()
    return item ?? null
  } catch {
    return null
  }
}
