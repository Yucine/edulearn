import { client, init } from './db.js'

export async function saveReport(telegramId, { kind, message, context }) {
  await init()
  await client.execute({
    sql: 'INSERT INTO reports (telegram_id, kind, message, context, created_at) VALUES (?, ?, ?, ?, ?)',
    args: [telegramId, kind, message, context ? JSON.stringify(context) : null, new Date().toISOString()],
  })
}

export async function listReports(before, kind = null) {
  await init()
  const { rows } = await client.execute({
    sql: `SELECT id, telegram_id, kind, message, context, created_at FROM reports
          WHERE (? IS NULL OR id < ?) AND (? IS NULL OR kind = ?) ORDER BY id DESC LIMIT 51`,
    args: [before, before, kind, kind],
  })
  return {
    reports: rows.slice(0, 50).map((row) => ({ ...row, context: row.context && JSON.parse(row.context) })),
    hasMore: rows.length > 50,
  }
}
