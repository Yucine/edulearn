import { api } from './api'

// Кэш контента, загруженного из базы (если бэкенд настроен и там есть
// отредактированный менеджером контент) — иначе используются встроенные
// статические данные (см. src/data/*). Простой модуль-уровневый кэш —
// достаточно для приложения такого масштаба, без лишней инфраструктуры.
// Ключ — "subject:kind" (kind = 'course' | 'flashcards' | 'theory' | 'tests'),
// так что один и тот же механизм обслуживает все четыре типа контента,
// которые редактирует менеджер в панели /admin.
const cache = {}
const pending = {}

function cacheKey(subjectId, kind) {
  return `${subjectId}:${kind}`
}

export function getCachedContent(subjectId, kind) {
  return cache[cacheKey(subjectId, kind)] || null
}

const listeners = new Set()
const refreshed = new Set()
const failed = new Set()
const listFields = { flashcards: 'topics', tests: 'tests', theory: 'sections' }

export function subscribeContent(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notifyContent() {
  for (const listener of listeners) listener()
}

export function contentLoadFailed(subject, kind) {
  return failed.has(cacheKey(subject, kind))
}

async function materialStorage() {
  if (!globalThis.caches) return null
  return caches.open('edulearn-materials-v1')
}

function storageUrl(subject, kind) {
  const base = import.meta.env.VITE_API_URL || window.location.origin
  return new URL('/api/courses/' + encodeURIComponent(subject) + '/' + kind, base).href
}

const manifests = new Map()

function versionsFor(subject) {
  if (!manifests.has(subject)) {
    const request = api.fetchVersions(subject).catch(() => {
      manifests.delete(subject)
      return null
    })
    manifests.set(subject, request)
  }
  return manifests.get(subject)
}

async function restoreMaterial(subject, kind, key, field) {
  try {
    const storage = await materialStorage()
    const saved = await storage?.match(storageUrl(subject, kind))
    if (!saved) return null
    const data = await saved.json()
    if (!Array.isArray(data?.[field])) return null
    cache[key] = data
    notifyContent()
    return saved.headers.get('x-content-version')
  } catch { return null }
}

async function saveMaterial(subject, kind, data, version) {
  try {
    const storage = await materialStorage()
    await storage?.put(storageUrl(subject, kind), new Response(JSON.stringify(data), {
      headers: { 'x-content-version': version },
    }))
  } catch { /* Хранилище WebView может быть заполнено. */ }
}

export function primeContent(subjectId, kind) {
  if (!subjectId) return Promise.resolve(null)
  const key = cacheKey(subjectId, kind)
  if (refreshed.has(key)) return Promise.resolve(cache[key])
  if (pending[key]) return pending[key]
  const field = listFields[kind] || 'sections'
  failed.delete(key)
  pending[key] = (async () => {
    const [saved, versions] = await Promise.all([
      restoreMaterial(subjectId, kind, key, field), versionsFor(subjectId),
    ])
    if (saved && saved === versions?.[kind]) {
      refreshed.add(key)
      return cache[key]
    }
    const result = await api.fetchCourseContent(subjectId, kind, versions?.[kind])
    if (!Array.isArray(result?.data?.[field])) {
      failed.add(key)
      return cache[key] || null
    }
    cache[key] = result.data
    refreshed.add(key)
    void saveMaterial(subjectId, kind, result.data, result.version ?? result.updatedAt ?? 'empty')
    if (kind === 'course') saveCourseOutline(subjectId, result.data)
    return result.data
  })().finally(() => {
    delete pending[key]
    notifyContent()
  })
  return pending[key]
}

export function preloadMaterials(subject) {
  if (!subject) return
  for (const kind of Object.keys(listFields)) void primeContent(subject, kind)
}

export async function preloadSubject(subject) {
  await primeCourseCache(subject)
  preloadMaterials(subject)
}

// Для первого кадра дороги сохраняем только подписи и параметры узлов.
const outlines = new Map()
const outlineKey = (subject) => `eduquest-outline:${import.meta.env.VITE_API_URL || ''}:${subject}`

export function getCourseOutline(subject) {
  if (!outlines.has(subject)) {
    let outline = null
    try {
      outline = JSON.parse(localStorage.getItem(outlineKey(subject)))
    } catch { /* Хранилище может быть недоступно в WebView. */ }
    outlines.set(subject, Array.isArray(outline?.sections) ? outline : null)
  }
  return outlines.get(subject)
}

function saveCourseOutline(subject, course) {
  const sections = course.sections.map(({ id, title, icon, topics }) => ({
    id, title, icon,
    topics: (topics || []).map(({ id, title, icon, lessons }) => ({
      id, title, icon,
      lessons: (lessons || []).map(({ id, title, icon, type, duration, points }) => ({ id, title, icon, type, duration, points })),
    })),
  }))
  const outline = { subject, sections }
  outlines.set(subject, outline)
  try { localStorage.setItem(outlineKey(subject), JSON.stringify(outline)) } catch { /* Не хватает места. */ }
}

export function getCachedCourse(subjectId) {
  return getCachedContent(subjectId, 'course')
}

export function primeCourseCache(subjectId) {
  return primeContent(subjectId, 'course')
}
