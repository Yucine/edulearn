import physics from './physics.json'
import math from './math.json'
import russian from './russian.json'
import english from './english.json'
import { getCachedContent } from '../../utils/courseCache'

export const FLASHCARDS_BY_SUBJECT = { physics, math, russian, english }

// Если менеджер отредактировал карточки через панель /admin, актуальная
// версия подгружается из базы в courseCache (см. primeContent, вызывается
// со страницы карточек) — здесь просто проверяем, есть ли она уже, и если
// нет, используем встроенные статические данные
export function getFlashcards(subjectId) {
  return getCachedContent(subjectId, 'flashcards') ||
    (Object.hasOwn(FLASHCARDS_BY_SUBJECT, subjectId) ? FLASHCARDS_BY_SUBJECT[subjectId] : { subject: subjectId, topics: [] })
}
