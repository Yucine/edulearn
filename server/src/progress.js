import { client, init, leagueIndexForPoints } from './db.js'
import { updateStreak } from './streaks.js'
import { counters, lists, maps, settings, improves, progressReward } from '../../src/utils/progressChanges.js'

const columns = {
  points: 'points', gems: 'gems', name: 'name', avatarId: 'avatar_id', subject: 'subject',
  selectedSubjects: 'selected_subjects', goal: 'goal', minutesPerDay: 'minutes_per_day',
  lessonsPerWeek: 'lessons_per_week', lessonsPerDay: 'lessons_per_day', testsUnlocked: 'tests_unlocked',
  completedLessons: 'completed_lessons', achievementsUnlocked: 'achievements_unlocked',
  unlockedAvatars: 'unlocked_avatars', onboardedSubjects: 'onboarded_subjects',
  ownedBoosters: 'owned_boosters', lessonAccuracy: 'lesson_accuracy',
  bestFlashcardFlipByTopic: 'best_flashcard_flip', bestFlashcardMatchByTopic: 'best_flashcard_match',
  bestTestScoreByTest: 'best_test_score',
}
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const ids = value => Array.isArray(value) && value.every(id => typeof id === 'string' || Number.isSafeInteger(id))

function valid(key, value) {
  if (counters.includes(key) || ['minutesPerDay', 'lessonsPerWeek', 'lessonsPerDay'].includes(key)) return Number.isSafeInteger(value)
  if (lists.includes(key) || key === 'selectedSubjects') return ids(value)
  if (key === 'lastActiveDate') return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value).toJSON()?.slice(0, 10) === value
  if (key === 'testsUnlocked') return typeof value === 'boolean'
  if (settings.includes(key)) return typeof value === 'string'
  if (!maps.includes(key) || !object(value)) return false
  return Object.values(value).every(item => {
    if (key === 'ownedBoosters' || key === 'lessonAccuracy') return Number.isFinite(item)
    return object(item) && Number.isFinite(key === 'bestFlashcardFlipByTopic' ? item.known : item.correct) &&
      (key !== 'bestFlashcardMatchByTopic' || Number.isFinite(item.errors))
  })
}

export async function applyProgress(telegramId, username, { owner, id, change }) {
  if (String(owner) !== telegramId || typeof id !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(id) ||
      !object(change) || !Object.entries(change).every(([key, value]) => valid(key, value))) return 400
  await init()
  const tx = await client.transaction('write')
  try {
    const receipt = await tx.execute({ sql: 'INSERT OR IGNORE INTO progress_receipts VALUES (?,?)', args: [telegramId, id] })
    if (!receipt.rowsAffected) {
      await tx.commit()
      return 200
    }
    const keys = Object.keys(change).filter(key => key !== 'lastActiveDate')
    const rewardKeys = ['achievementsUnlocked', 'bestFlashcardFlipByTopic', 'bestFlashcardMatchByTopic', 'bestTestScoreByTest'].filter(key => key in change)
    if (rewardKeys.length) {
      for (const key of counters) if (!keys.includes(key)) keys.push(key)
    }
    const fields = ['telegram_id', ...keys.map(key => columns[key])]
    const { rows: [row] } = await tx.execute({
      sql: 'SELECT ' + fields.join(',') + ' FROM users WHERE telegram_id=?', args: [telegramId],
    })
    if (!row) return 404
    const previous = Object.fromEntries(rewardKeys.map(key => [key, JSON.parse(row[columns[key]])]))
    const reward = progressReward(previous, change)
    const updates = { updated_at: new Date().toISOString() }
    if (username) updates.telegram_username = username
    for (const key of keys) {
      const col = columns[key]
      const value = change[key]
      if (counters.includes(key)) {
        updates[col] = Math.max(0, Number(row[col]) + (value || 0) + reward[key])
        if (key === 'points') updates.league_index = leagueIndexForPoints(updates[col])
      } else if (lists.includes(key)) {
        updates[col] = JSON.stringify([...new Set([...JSON.parse(row[col]), ...value])])
      } else if (maps.includes(key)) {
        const merged = new Map(Object.entries(JSON.parse(row[col])))
        for (const [item, score] of Object.entries(value)) {
          const old = merged.get(item)
          if (key === 'ownedBoosters') merged.set(item, Math.max(0, (old || 0) + score))
          else if (improves(key, old, score)) merged.set(item, score)
        }
        updates[col] = JSON.stringify(Object.fromEntries(merged))
      } else if (key === 'testsUnlocked') updates[col] = Number(Boolean(row[col] || value))
      else updates[col] = key === 'selectedSubjects' ? JSON.stringify(value) : value
    }
    await tx.execute({
      sql: 'UPDATE users SET ' + Object.keys(updates).map(col => col + '=?').join(',') + ' WHERE telegram_id=?',
      args: [...Object.values(updates), telegramId],
    })
    if (change.lastActiveDate) await updateStreak(telegramId, change.lastActiveDate, undefined, tx)
    await tx.commit()
    return 200
  } finally { tx.close() }
}
