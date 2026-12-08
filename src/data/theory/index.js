import physics from './physics.json'
import math from './math.json'
import russian from './russian.json'
import english from './english.json'
import { getCachedContent } from '../../utils/courseCache'

export const THEORY_BY_SUBJECT = { physics, math, russian, english }

// Как и с карточками/уроками — если в базе есть версия, отредактированная
// менеджером, используем её вместо встроенного файла
export function getTheory(subjectId) {
  return getCachedContent(subjectId, 'theory') ||
    (Object.hasOwn(THEORY_BY_SUBJECT, subjectId) ? THEORY_BY_SUBJECT[subjectId] : { subject: subjectId, sections: [] })
}
