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
      return res.data
    }
    return null
  })
  return pending[key]
}

// Совместимость с прежним именем/API (использовалось только для уроков) —
// оставлено, чтобы не переписывать все места, где уже вызывается именно
// "курс"
export function getCachedCourse(subjectId) {
  return getCachedContent(subjectId, 'course')
}

export function primeCourseCache(subjectId) {
  return primeContent(subjectId, 'course')
}
