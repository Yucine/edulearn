// Only student-editable fields belong to the progress protocol.
export const counters = ['points', 'gems']
export const lists = ['completedLessons', 'achievementsUnlocked', 'unlockedAvatars', 'onboardedSubjects']
export const maps = ['ownedBoosters', 'lessonAccuracy', 'bestFlashcardFlipByTopic', 'bestFlashcardMatchByTopic', 'bestTestScoreByTest']
export const settings = ['name', 'avatarId', 'subject', 'selectedSubjects', 'goal', 'minutesPerDay', 'lessonsPerWeek', 'lessonsPerDay', 'testsUnlocked', 'lastActiveDate']

export function progressChanges(before, after) {
  const change = {}
  for (const key of counters) {
    if (after[key] !== before[key]) change[key] = after[key] - before[key]
  }
  for (const key of settings) {
    if (after[key] !== before[key] && after[key] != null) change[key] = after[key]
  }
  for (const key of lists) {
    if (after[key] === before[key]) continue
    const seen = new Set(before[key])
    const added = after[key].filter(id => !seen.has(id))
    if (added.length) change[key] = added
  }
  for (const key of maps) {
    if (after[key] === before[key]) continue
    const entries = Object.entries(after[key]).filter(([id, value]) => value !== before[key][id])
    if (entries.length) change[key] = Object.fromEntries(entries.map(([id, value]) =>
      [id, key === 'ownedBoosters' ? value - (before[key][id] || 0) : value]))
  }
  // Send ordinary earnings separately from one-time rewards. The server
  // evaluates records against the latest result from every device.
  const reward = progressReward(before, change)
  for (const key of counters) {
    const residual = (change[key] || 0) - reward[key]
    if (residual) change[key] = residual
    else delete change[key]
  }
  return change
}

export function improves(key, old, next) {
  if (old == null) return true
  if (key === 'lessonAccuracy') return next > old
  if (key === 'bestFlashcardFlipByTopic') return next.known > old.known
  if (key === 'bestFlashcardMatchByTopic' && next.correct === old.correct) return next.errors < old.errors
  return next.correct > old.correct
}

export function progressReward(profile, change) {
  const claimed = new Set(profile.achievementsUnlocked)
  const achievements = (change.achievementsUnlocked || []).filter(id => !claimed.has(id)).length
  let points = 10 * achievements, gems = 15 * achievements
  for (const key of ['bestFlashcardFlipByTopic', 'bestFlashcardMatchByTopic', 'bestTestScoreByTest']) {
    for (const [id, next] of Object.entries(change[key] || {})) {
      const records = profile[key] || {}
      const old = Object.hasOwn(records, id) ? records[id] : undefined
      if (!improves(key, old, next)) continue
      const field = key === 'bestFlashcardFlipByTopic' ? 'known' : 'correct'
      const gain = Math.max(0, next[field] - (old?.[field] || 0))
      points += gain * (key === 'bestTestScoreByTest' ? 2 : 1)
      const base = key === 'bestTestScoreByTest' ? 6 : key === 'bestFlashcardMatchByTopic' ? 5 : 3
      gems += base + (old ? gain : 0)
    }
  }
  return { points, gems }
}
