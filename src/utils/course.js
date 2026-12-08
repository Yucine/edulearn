import { getCourse, COURSES_BY_SUBJECT } from '../data/courses'
import { getCachedCourse } from './courseCache'

// Если менеджер отредактировал курс через панель /admin, актуальная версия
// подгружается из базы в courseCache (см. Dashboard.jsx/Lesson.jsx, где
// вызывается primeCourseCache) — здесь просто проверяем, есть ли она уже,
// и если нет, используем встроенные статические данные
function resolveCourse(subjectId) {
  return getCachedCourse(subjectId) || getCourse(subjectId)
}

// Возвращает плоский список уроков в порядке прохождения курса выбранного
// предмета, с указанием, к какому разделу/теме относится урок
export function getFlatLessons(subjectId) {
  const courseData = resolveCourse(subjectId)
  const flat = []
  for (const section of courseData.sections) {
    for (const topic of section.topics) {
      for (const lesson of topic.lessons) {
        flat.push({
          ...lesson,
          sectionId: section.id,
          sectionTitle: section.title,
          sectionIcon: section.icon,
          topicId: topic.id,
          topicTitle: topic.title,
          topicIcon: topic.icon,
        })
      }
    }
  }
  return flat
}

export function getCourseStructure(subjectId) {
  return resolveCourse(subjectId)
}

export function findLessonById(subjectId, lessonId) {
  return getFlatLessons(subjectId).find((l) => l.id === lessonId) || null
}

// Ищет урок по id среди всех предметов (id-шники уроков уникальны глобально) —
// удобно для страницы урока, куда попадают только по ссылке /lesson/:id
export function findLessonAnySubject(lessonId, subjectIds = Object.keys(COURSES_BY_SUBJECT)) {
  for (const subjectId of subjectIds) {
    const lesson = findLessonById(subjectId, lessonId)
    if (lesson) return { lesson, subjectId }
  }
  return null
}

// Урок разблокирован, если это первый урок курса, либо предыдущий урок в общем
// порядке уже пройден пользователем
export function isLessonUnlocked(subjectId, lessonId, completedLessonIds) {
  const flat = getFlatLessons(subjectId)
  const idx = flat.findIndex((l) => l.id === lessonId)
  if (idx <= 0) return true
  const prevLesson = flat[idx - 1]
  return completedLessonIds.includes(prevLesson.id)
}

export function isTopicCompleted(subjectId, topicId, completedLessonIds) {
  const flat = getFlatLessons(subjectId).filter((l) => l.topicId === topicId)
  return flat.every((l) => completedLessonIds.includes(l.id))
}


// Проверка доступа к уроку должна совпадать с правилами, которые видит
// пользователь на дороге: первый урок каждого раздела доступен сразу;
// остальные открываются после предыдущего урока этого же раздела; итоговый
// урок темы дополнительно требует не менее 80% точности по обычным урокам
// этой темы. Повторно пройденный урок всегда доступен.
export function getLessonAccessStatus(subjectId, lessonId, user) {
  const course = resolveCourse(subjectId)
  const completed = user?.completedLessons || []
  const accuracy = user?.lessonAccuracy || {}

  for (const section of course.sections) {
    for (const topic of section.topics) {
      const topicLessons = topic.lessons || []
      const lessonIndex = topicLessons.findIndex((lesson) => lesson.id === lessonId)
      if (lessonIndex < 0) continue

      const lesson = topicLessons[lessonIndex]
      if (completed.includes(lesson.id)) return { status: 'done', lesson, section, topic }

      if (lesson.type === 'final') {
        const regularLessons = topicLessons.filter((item) => item.type !== 'final')
        const meetsAccuracy = regularLessons.length > 0 && regularLessons.every((item) =>
          completed.includes(item.id) && (accuracy[item.id] ?? 0) >= 80
        )
        if (!meetsAccuracy) return { status: 'locked', reason: 'accuracy', lesson, section, topic }
        return { status: 'available', lesson, section, topic }
      }

      const previousLesson = topicLessons.slice(0, lessonIndex).reverse().find((item) => item.type !== 'final')
      if (previousLesson && !completed.includes(previousLesson.id)) {
        return { status: 'locked', reason: 'previous', lesson, section, topic }
      }
      return { status: 'available', lesson, section, topic }
    }
  }

  return null
}
