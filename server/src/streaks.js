import { client, getUser, init } from './db.js'
import { todayKey } from '../../src/utils/dates.js'
import { previousDay, recordStreakActivity, settleStreak } from '../../src/utils/streak.js'

export async function updateStreak(telegramId, activityDay, today = todayKey(), db = client) {
  await init()
  for (;;) {
    const { rows: [row] } = await db.execute({
      sql: `SELECT streak, freezes, last_active_date, streak_checked_through, streak_event
            FROM users WHERE telegram_id = ?`,
      args: [telegramId],
    })
    if (!row) return
    const current = {
      streak: Number(row.streak),
      freezes: Number(row.freezes),
      lastActiveDate: row.last_active_date,
      streakCheckedThrough: row.streak_checked_through,
      streakEvent: row.streak_event ? JSON.parse(row.streak_event) : null,
    }
    const active = activityDay && activityDay <= today ? recordStreakActivity(current, activityDay) : current
    const next = settleStreak(active, today)
    if (next === current) return
    const loss = [next.streakEvent, active.streakEvent].find((event) => event?.kind === 'lost' && event.id !== current.streakEvent?.id)
    const notice = loss ? JSON.stringify(loss) : null
    const result = await db.execute({
      sql: `UPDATE users SET streak = ?, freezes = ?, last_active_date = ?, streak_checked_through = ?, streak_event = ?,
              streak_loss_notice = COALESCE(?, streak_loss_notice),
              streak_notice_lease = CASE WHEN ? IS NULL THEN streak_notice_lease ELSE 0 END
            WHERE telegram_id = ? AND streak = ? AND freezes = ? AND last_active_date IS ?
              AND streak_checked_through IS ? AND streak_event IS ?`,
      args: [
        next.streak, next.freezes, next.lastActiveDate, next.streakCheckedThrough,
        next.streakEvent ? JSON.stringify(next.streakEvent) : null, notice, notice,
        telegramId, current.streak, current.freezes, current.lastActiveDate, current.streakCheckedThrough, row.streak_event,
      ],
    })
    if (result.rowsAffected) return
  }
}

export async function acknowledgeStreakEvent(telegramId, eventId) {
  await init()
  await client.execute({
    sql: "UPDATE users SET streak_event = NULL WHERE telegram_id = ? AND json_extract(streak_event, '$.id') = ?",
    args: [telegramId, eventId],
  })
}

export async function purchaseFreeze(telegramId, id, cost) {
  await init()
  await client.execute({
    sql: `INSERT INTO freeze_purchases (id, telegram_id, cost)
          SELECT ?, telegram_id, ? FROM users WHERE telegram_id = ? AND gems >= ?
          ON CONFLICT (id) DO NOTHING`,
    args: [id, cost, telegramId, cost],
  })
  const { rows } = await client.execute({
    sql: 'SELECT 1 FROM freeze_purchases WHERE id = ? AND telegram_id = ?',
    args: [id, telegramId],
  })
  return rows.length ? getUser(telegramId) : null
}

export async function settleOverdueStreaks(today) {
  await init()
  const through = previousDay(today)
  const { rows } = await client.execute({
    sql: `SELECT telegram_id FROM users WHERE streak > 0 AND last_active_date < ?
            AND (streak_checked_through IS NULL OR streak_checked_through < ?)
          ORDER BY last_active_date LIMIT 100`,
    args: [through, through],
  })
  for (const { telegram_id: id } of rows) await updateStreak(id, null, today)
}

export async function getStreakNotices(now) {
  const { rows } = await client.execute({
    sql: `SELECT telegram_id, streak_loss_notice FROM users
          WHERE streak_loss_notice IS NOT NULL AND streak_notice_lease <= ? LIMIT 100`,
    args: [now],
  })
  return rows.map((row) => ({ telegramId: row.telegram_id, payload: row.streak_loss_notice }))
}

export async function claimStreakNotice({ telegramId, payload }, now) {
  const lease = now + 120_000
  const result = await client.execute({
    sql: `UPDATE users SET streak_notice_lease = ? WHERE telegram_id = ?
          AND streak_loss_notice = ? AND streak_notice_lease <= ?`,
    args: [lease, telegramId, payload, now],
  })
  return result.rowsAffected ? lease : null
}

export async function finishStreakNotice({ telegramId, payload }, lease) {
  await client.execute({
    sql: `UPDATE users SET streak_loss_notice = NULL, streak_notice_lease = 0
          WHERE telegram_id = ? AND streak_loss_notice = ? AND streak_notice_lease = ?`,
    args: [telegramId, payload, lease],
  })
}
