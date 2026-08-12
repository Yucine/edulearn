import { FLASHCARDS_BY_SUBJECT } from '../data/flashcards'

// Достижения за карточки индивидуальны для каждого раздела (темы) — а не
// одно общее на всё приложение. Генерируем их из данных карточек, а не
// храним вручную: так они всегда синхронизированы со списком тем
export function getFlashcardAchievements() {
  const list = []
  for (const subjectData of Object.values(FLASHCARDS_BY_SUBJECT)) {
    for (const topic of subjectData.topics) {
      list.push({
        id: `ach-fc-flip-${topic.id}`,
        name: `${topic.title}: идеальная память`,
        description: `Знай все карточки темы «${topic.title}» на 100%`,
        icon: 'Sparkles',
        kind: 'flip',
        topicId: topic.id,
      })
      list.push({
        id: `ach-fc-match-${topic.id}`,
        name: `${topic.title}: мастер соотнесения`,
        description: `Собери все пары темы «${topic.title}» без единой ошибки`,
        icon: 'Award',
        kind: 'match',
        topicId: topic.id,
      })
    }
  }
  return list
}
