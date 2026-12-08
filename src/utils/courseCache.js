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

// Запрашивает актуальный контент из базы один раз на (предмет, тип) за
// сессию. Возвращает Promise, который резолвится содержимым (или null,
// если в базе ничего нет / бэкенд недоступен — тогда остаёмся на
// встроенных данных)
export function primeContent(subjectId, kind) {
  if (!subjectId) return Promise.resolve(null)
  const key = cacheKey(subjectId, kind)
  if (cache[key]) return Promise.resolve(cache[key])
  if (pending[key]) return pending[key]

  pending[key] = api.fetchCourseContent(subjectId, kind).then((res) => {
    delete pending[key]
    if (res?.data) {
      cache[key] = res.data
      if (kind === 'course' && Array.isArray(res.data.sections)) saveCourseOutline(subjectId, res.data)
      return res.data
    }
    return null
  })
  return pending[key]
}

// Совместимость с прежним именем/API (использовалось только для уроков) —
// оставлено, чтобы не переписывать все места, где уже вызывается именно
// "курс"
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
