import { getCourseStructure } from './course'
import { getCachedCourse, getCourseOutline } from './courseCache'

// Правила постепенного открытия функционала:
// - Уроки — доступны всегда
// - Профиль и Знания — после первого пройденного урока
// - Лидеры — после 3 пройденных уроков
// - Тесты — после полного прохождения хотя бы одной темы любого предмета; после этого доступны во всех предметах
export const LEADERBOARD_UNLOCK_LESSONS = 3

function pluralLessons(n) {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return `${n} урок`
  if ([2, 3, 4].includes(mod10) && ![12, 13, 14].includes(mod100)) return `${n} урока`
  return `${n} уроков`
}

export function progressSubjects(user) {
  return [...new Set([user.subject, user.primarySubject, ...(user.onboardedSubjects || []), ...(user.selectedSubjects || [])].filter(Boolean))]
}

export function hasUnlockedTests(user) {
  if (user.testsUnlocked || Object.keys(user.bestTestScoreByTest || {}).length) return true
  const completed = new Set(user.completedLessons)
  if (!completed.size) return false
  return progressSubjects(user).some((subject) => {
    const course = getCachedCourse(subject) || getCourseOutline(subject) || getCourseStructure(subject)
    return course.sections.some((section) => section.topics.some((topic) =>
      topic.lessons?.length && topic.lessons.every((lesson) => completed.has(lesson.id))
    ))
  })
}

export function getTabLockInfo(tabKey, user) {
  const lessonsDone = Array.isArray(user?.completedLessons) ? user.completedLessons.length : 0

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
      if (hasUnlockedTests(user)) return { locked: false }
      return { locked: true, reason: 'Сначала заверши все уроки хотя бы одной темы, чтобы открыть тесты' }
    }

    default:
      return { locked: false }
  }
}
