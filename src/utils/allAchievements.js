import achievementsData from '../data/achievements.json'
import { getFlashcardAchievements } from './flashcardAchievements'
import { getTestAchievements } from './testAchievements'

// Собирает все достижения приложения в один список: статические (стрик,
// разделы уроков) + по одному на каждый раздел карточек + по одному на
// каждый пробный тест. У каждого — category, чтобы группировать в списке
export function getAllAchievements() {
  const list = []
  for (const ach of achievementsData) {
    list.push({ ...ach, category: 'Общие' })
  }
  try {
    const custom = JSON.parse(localStorage.getItem('eduquest-custom-achievements') || '[]')
    for (const ach of custom) list.push({ ...ach, category: 'Созданные менеджером' })
  } catch {}
  for (const ach of getFlashcardAchievements()) {
    list.push({ ...ach, category: 'Карточки' })
  }
  for (const ach of getTestAchievements()) {
    list.push({ ...ach, category: 'Тесты ЦТ' })
  }
  return list
}
