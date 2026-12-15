import { client, init } from './db.js'
import { initSubjects } from './subjects.js'

export async function recordVisit(id) {
  await init()
  return client.execute({
    sql: "INSERT OR IGNORE INTO app_visits(day, telegram_id) VALUES(date('now'), ?)",
    args: [id],
  })
}

export async function getAnalytics(days) {
  await initSubjects()
  const end = new Date().toISOString().slice(0, 10)
  const start = new Date(Date.parse(end) - (days - 1) * 86400000).toISOString().slice(0, 10)
  const [learning, engagement, trend, retention, support, subjects, payments] = await client.batch([
    `SELECT count(*) AS users, count(CASE WHEN json_array_length(completed_lessons)>0 THEN 1 END) AS learners,
      coalesce(sum(json_array_length(completed_lessons)),0) AS lessons,
      (SELECT round(avg(a.value),1) FROM users u, json_each(u.lesson_accuracy) a WHERE a.type IN ('real','integer')) AS accuracy,
      count(CASE WHEN best_test_score <> '{}' AND EXISTS (SELECT 1 FROM json_each(best_test_score)) THEN 1 END) AS testUsers,
      count(CASE WHEN EXISTS (SELECT 1 FROM json_each(best_flashcard_flip)) OR EXISTS (SELECT 1 FROM json_each(best_flashcard_match)) THEN 1 END) AS cardUsers,
      count(CASE WHEN donation_verified=1 THEN 1 END) AS supporters,
      count(CASE WHEN EXISTS (SELECT 1 FROM json_each(subject_subscriptions) sub
        WHERE json_extract(sub.value,'$.tier') IN ('fan','premium')
        AND coalesce(nullif(json_extract(sub.value,'$.expiresAt'),''),'9999-12-31')>=date('now'))
        OR (subscription IN ('fan','premium') AND coalesce(primary_subject,subject) IS NOT NULL AND NOT EXISTS
            (SELECT 1 FROM json_each(subject_subscriptions) sub WHERE sub.key=coalesce(primary_subject,subject)))
        THEN 1 END) AS fans FROM users`,
    { sql: `SELECT min(day) AS since, count(DISTINCT CASE WHEN day=?1 THEN telegram_id END) AS dau,
      count(DISTINCT CASE WHEN day>=date(?1,'-6 days') THEN telegram_id END) AS wau,
      count(DISTINCT CASE WHEN day>=date(?1,'-29 days') THEN telegram_id END) AS mau,
      count(DISTINCT CASE WHEN day>=?2 THEN telegram_id END) AS active FROM app_visits WHERE day<=?1`, args: [end, start] },
    { sql: `WITH RECURSIVE dates(day) AS (SELECT ?1 UNION ALL SELECT date(day,'+1 day') FROM dates WHERE day<?2),
      registrations AS (SELECT date(created_at) day,count(*) n FROM users WHERE created_at>=?1 GROUP BY 1),
      visits AS (SELECT day,count(*) n FROM app_visits WHERE day BETWEEN ?1 AND ?2 GROUP BY day)
      SELECT day,coalesce(registrations.n,0) registrations,coalesce(visits.n,0) visits FROM dates
      LEFT JOIN registrations USING(day) LEFT JOIN visits USING(day) ORDER BY day`, args: [start, end] },
    { sql: `SELECT count(*) eligible,count(r.telegram_id) returned FROM users u
      JOIN app_visits first ON first.day=date(u.created_at) AND first.telegram_id=u.telegram_id
      LEFT JOIN app_visits r ON r.day=date(u.created_at,'+7 days') AND r.telegram_id=u.telegram_id
      WHERE first.day BETWEEN date(?,'-7 days') AND date(?,'-8 days')`, args: [start, end] },
    { sql: 'SELECT kind,count(*) n FROM reports WHERE date(created_at) BETWEEN ? AND ? GROUP BY kind', args: [start, end] },
    `SELECT coalesce(s.name,u.subject) name,count(*) n FROM users u LEFT JOIN subjects s ON s.id=u.subject
      WHERE u.subject IS NOT NULL GROUP BY u.subject ORDER BY n DESC,name`,
    { sql: `SELECT count(*) payments,coalesce(sum(o.amount),0) stars FROM star_donation_receipts r
      JOIN star_donation_orders o ON o.id=r.order_id WHERE r.refunded=0 AND date(r.created_at) BETWEEN ? AND ?`, args: [start, end] },
  ], 'read')
  return {
    end, learning: learning.rows[0], engagement: engagement.rows[0], trend: trend.rows,
    retention: retention.rows[0], support: support.rows, subjects: subjects.rows, payments: payments.rows[0],
  }
}
