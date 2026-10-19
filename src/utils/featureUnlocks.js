import { getCourseStructure } from './course'

// Правила постепенного открытия функционала:
// - Уроки — доступны всегда
// - Профиль и Знания — после первого пройденного урока
// - Лидеры — после 5 пройденных уроков
// - Тесты — после полного прохождения первого раздела текущего предмета
export const LEADERBOARD_UNLOCK_LESSONS = 5

function pluralLessons(n) {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return `${n} урок`
  if ([2, 3, 4].includes(mod10) && ![12, 13, 14].includes(mod100)) return `${n} урока`
  return `${n} уроков`
}

function firstSectionLessonIds(user) {
  const course = getCourseStructure(user.subject)
  const firstSection = course.sections.find((s) => s.topics.length > 0)
  if (!firstSection) return []
  return firstSection.topics.flatMap((t) => t.lessons.map((l) => l.id))
}

export function getTabLockInfo(tabKey, user) {
  const lessonsDone = user.completedLessons.length

  switch (tabKey) {
    case 'lessons':
      return { locked: false }

    case 'profile':
    case 'materials': {
      const left = Math.max(0, 1 - lessonsDone)
      return left === 0 ? { locked: false } : { locked: true, reason: `Пока недоступно. Пройди ещё ${pluralLessons(left)}` }
    }

    case 'leaderboard': {
      const left = Math.max(0, LEADERBOARD_UNLOCK_LESSONS - lessonsDone)
      return left === 0 ? { locked: false } : { locked: true, reason: `Пока недоступно. Пройди ещё ${pluralLessons(left)}` }
    }

    case 'tests': {
      const ids = firstSectionLessonIds(user)
      const left = ids.filter((id) => !user.completedLessons.includes(id)).length
      return left === 0 && ids.length > 0
        ? { locked: false }
        : { locked: true, reason: `Пока недоступно. Пройди ещё ${pluralLessons(left || ids.length)} в первом разделе` }
    }

    default:
      return { locked: false }
  }
}
