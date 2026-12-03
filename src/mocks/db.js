import { runReminders } from './reminder-engine'
import { buildSeed } from './seed'

/**
 * In-memory tables shaped like the SRS database tables, persisted to localStorage
 * so a demo survives page reloads. Uploaded file contents are kept in memory only.
 */
const STORAGE_KEY = 'tvi.mock.db'
const SCHEMA_VERSION = 5

let state = null
export const fileStore = new Map()

export function getDb() {
  if (!state) load()
  return state
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed.version === SCHEMA_VERSION) {
        state = parsed
        return
      }
    }
  } catch {
    // corrupt or unavailable storage – fall back to a fresh seed
  }
  seedFresh()
}

/** Seed, then mark reminders that would already have fired as handled (no notification flood). */
function seedFresh() {
  state = buildSeed(SCHEMA_VERSION)
  runReminders({ force: true, silent: true })
  persist()
}

export function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // storage quota exceeded – keep working in memory
  }
}

export function resetDb() {
  fileStore.clear()
  seedFresh()
}

export function nextId(table) {
  const db = getDb()
  db.sequences[table] = (db.sequences[table] ?? 0) + 1
  return db.sequences[table]
}

/** Demo clock: real time shifted by an offset so reminders can be demonstrated. */
export function now() {
  return new Date(Date.now() + (getDb().settings.clock_offset_ms ?? 0))
}

export const nowIso = () => now().toISOString()
