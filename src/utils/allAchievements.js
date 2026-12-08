import achievementsData from '../data/achievements.json'
import { getFlashcardAchievements } from './flashcardAchievements'
import { getTestAchievements } from './testAchievements'

// Собирает все достижения приложения в один список: статические (стрик,
// разделы уроков) + по одному на каждый раздел карточек + по одному на
// каждый пробный тест. У каждого — category, чтобы группировать в списке
export function getAllAchievements(catalog = achievementsData) {
  const overrides = new Map(catalog.filter((item) => item.condition === 'generated').map((item) => [item.id, item]))
  const generated = (items, category) => items.map((item) => ({ ...item, ...overrides.get(item.id), category }))
  return [
    ...catalog.filter((item) => item.condition !== 'generated').map((item) => ({ ...item, category: 'Общие' })),
    ...generated(getFlashcardAchievements(), 'Карточки'),
    ...generated(getTestAchievements(), 'Тесты'),
  ]
}
