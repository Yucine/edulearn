import physics from './physics.json'
import math from './math.json'
import russian from './russian.json'
import english from './english.json'

export const COURSES_BY_SUBJECT = { physics, math, russian, english }

export function getCourse(subjectId) {
  return Object.hasOwn(COURSES_BY_SUBJECT, subjectId) ? COURSES_BY_SUBJECT[subjectId] : { subject: subjectId, sections: [] }
}
