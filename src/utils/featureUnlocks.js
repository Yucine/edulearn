import { getCourseStructure } from './course'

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

function getTopicProgress(user) {
  // Разблокировка тестов глобальная: достаточно полностью завершить одну
  // тему по любому предмету. Список самих тестов при этом остаётся предметным.
  const subjectIds = [...new Set([user?.subject, ...(user?.onboardedSubjects || [])].filter(Boolean))]
  const completed = new Set(Array.isArray(user?.completedLessons) ? user.completedLessons : [])
  const topics = subjectIds.flatMap((subjectId) => {
    const course = getCourseStructure(subjectId)
    return (course.sections || []).flatMap((section) => section.topics || [])
      .filter((topic) => (topic.lessons || []).length > 0)
      .map((topic) => ({ ...topic, subjectId }))
  })

  if (!topics.length) return { unlocked: false, remaining: 0, hasTopics: false }

  const isComplete = (topic) => topic.lessons.every((lesson) => completed.has(lesson.id))
  const unlocked = topics.some(isComplete)
  const remaining = Math.min(...topics.map((topic) => topic.lessons.filter((lesson) => !completed.has(lesson.id)).length))
  return { unlocked, remaining, hasTopics: true }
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
      // Доступ к тестам сохраняет исходное правило: достаточно полностью
      // завершить одну тему любого предмета. Состояние вычисляется из уже
      // гидратированного user.completedLessons, а не из локального UI-состояния.
      const progress = getTopicProgress(user)
      if (progress.unlocked) return { locked: false }
      return { locked: true, reason: 'Сначала заверши все уроки хотя бы одной темы, чтобы открыть тесты' }
    }

    default:
      return { locked: false }
  }
}
