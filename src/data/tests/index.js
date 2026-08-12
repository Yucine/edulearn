import physics from './physics.json'
import math from './math.json'
import russian from './russian.json'
import english from './english.json'
import { getCachedContent } from '../../utils/courseCache'

export const TESTS_BY_SUBJECT = { physics, math, russian, english }

// Как и с карточками/уроками — если в базе есть версия, отредактированная
// менеджером, используем её вместо встроенного файла
export function getTests(subjectId) {
  return getCachedContent(subjectId, 'tests') || TESTS_BY_SUBJECT[subjectId] || physics
}
