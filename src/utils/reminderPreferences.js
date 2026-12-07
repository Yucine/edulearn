import { api, getDevTelegramId } from './api'
import { getTelegramUser } from './telegram'

let lastVersion = 0
const pendingInMemory = new Map()

function storageKey() {
  const { id } = getTelegramUser() || {}
  return `eduquest-reminder-draft:${id ?? getDevTelegramId() ?? 'local'}`
}

function readDraft(key) {
  try {
    return pendingInMemory.get(key) ?? JSON.parse(localStorage.getItem(key))
  } catch {
    return pendingInMemory.get(key) ?? null
  }
}

export async function flushReminderPreferences() {
  const key = storageKey()
  const draft = readDraft(key)
  if (!draft) return null
  const result = await api.saveReminderSettings(draft)
  if (result?.settings?.version >= draft.version && readDraft(key)?.version === draft.version) {
    pendingInMemory.delete(key)
    try { localStorage.removeItem(key) } catch {}
  }
  return result?.settings ?? null
}

export async function loadReminderPreferences() {
  const key = storageKey()
  const draft = readDraft(key)
  const saved = draft ? await flushReminderPreferences() : (await api.getReminderSettings())?.settings
  const latest = readDraft(key)
  lastVersion = Math.max(lastVersion, saved?.version ?? 0, latest?.version ?? 0)
  return latest ?? saved
}

export function saveReminderPreferences({ enabled, time }) {
  const key = storageKey()
  const version = Math.max(Date.now(), lastVersion + 1, (readDraft(key)?.version ?? 0) + 1)
  lastVersion = version
  const draft = { enabled, time, version, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Moscow' }
  pendingInMemory.set(key, draft)
  try { localStorage.setItem(key, JSON.stringify(draft)) } catch {}
  return flushReminderPreferences()
}
