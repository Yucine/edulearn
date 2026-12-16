import { reminderSchedule } from './reminderClock.js'
import { createClient } from '@libsql/client'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Локально (npm run dev) работаем с обычным файлом на диске — ничего
// настраивать не нужно. На Vercel (или другом serverless-хостинге без
// постоянного диска) задайте TURSO_DATABASE_URL и TURSO_AUTH_TOKEN —
// тогда та же самая библиотека подключится к бесплатной облачной базе
// Turso вместо локального файла. См. DEPLOY.md
let client
if (process.env.TURSO_DATABASE_URL) {
  client = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
  })
} else {
  const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'eduquest.db')
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  client = createClient({ url: `file:${dbPath}` })
}

export { client }

// Границы очков для лиг — совпадают с тем, что раньше было зашито в
// демо-данных на фронтенде (src/data/leaderboard.json). Лига пользователя
// всегда пересчитывается из его текущих очков, отдельного крон-джоба для
// понижения/повышения не требуется
export const LEAGUE_THRESHOLDS = [0, 300, 800, 1500, 2300]

export function leagueIndexForPoints(points) {
  let idx = 0
  for (let i = 0; i < LEAGUE_THRESHOLDS.length; i++) {
    if (points >= LEAGUE_THRESHOLDS[i]) idx = i
  }
  return idx
}

let ready = null
export function init() {
  if (!ready) {
    ready = runInit().catch((err) => {
      // Если инициализация упала (временная сеть/лимит Turso) — не кэшируем
      // отклонённый промис навсегда: следующий вызов init() должен получить
      // шанс попробовать снова, а не мгновенно проваливаться до перезапуска
      // инстанса
      ready = null
      throw err
    })
  }
  return ready
}

async function ensureColumns(table, definitions) {
  const { rows } = await client.execute(`PRAGMA table_info(${table})`)
  const existing = new Set(rows.map((row) => row.name))
  for (const [column, definition] of Object.entries(definitions)) {
    if (existing.has(column)) continue
    try {
      await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
    } catch (error) {
      // Another cold start may have applied the same migration.
      const { rows: refreshed } = await client.execute(`PRAGMA table_info(${table})`)
      if (!refreshed.some((row) => row.name === column)) throw error
    }
  }
}

async function runInit() {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS users (
      telegram_id TEXT PRIMARY KEY,
      telegram_username TEXT,
      name TEXT NOT NULL DEFAULT 'Ученик',
      avatar_id TEXT,
      subject TEXT,
      primary_subject TEXT,
      selected_subjects TEXT DEFAULT '[]',
      goal TEXT,
      points INTEGER NOT NULL DEFAULT 0,
      gems INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      freezes INTEGER NOT NULL DEFAULT 0,
      streak_checked_through TEXT,
      streak_event TEXT,
      streak_loss_notice TEXT,
      streak_notice_lease INTEGER NOT NULL DEFAULT 0,
      league_index INTEGER NOT NULL DEFAULT 0,
      last_active_date TEXT,
      completed_lessons TEXT NOT NULL DEFAULT '[]',
      achievements_unlocked TEXT NOT NULL DEFAULT '[]',
      tour_dismissed TEXT NOT NULL DEFAULT '[]',
      subscription TEXT NOT NULL DEFAULT 'free',
      subject_subscriptions TEXT NOT NULL DEFAULT '{}',
      donation_verified INTEGER NOT NULL DEFAULT 0,
      onboarded_subjects TEXT NOT NULL DEFAULT '[]',
      minutes_per_day INTEGER NOT NULL DEFAULT 15,
      lessons_per_week INTEGER NOT NULL DEFAULT 7,
      lessons_per_day INTEGER NOT NULL DEFAULT 1,
      unlocked_avatars TEXT NOT NULL DEFAULT '["av-fox","av-cat"]',
      owned_boosters TEXT NOT NULL DEFAULT '{}',
      lesson_accuracy TEXT NOT NULL DEFAULT '{}',
      best_flashcard_flip TEXT NOT NULL DEFAULT '{}',
      best_flashcard_match TEXT NOT NULL DEFAULT '{}',
      best_test_score TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `)
  await client.execute('CREATE INDEX IF NOT EXISTS idx_users_league_points ON users(league_index, points DESC)')
  await client.execute(`
    CREATE TABLE IF NOT EXISTS user_reminders (
      telegram_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 0,
      reminder_time TEXT,
      timezone TEXT NOT NULL DEFAULT 'Europe/Moscow',
      last_sent_date TEXT,
      last_variant INTEGER,
      sticker_sent_date TEXT,
      delivery_lease INTEGER NOT NULL DEFAULT 0,
      settings_version INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    )
  `)

  await ensureColumns('user_reminders', {
    next_due_at: 'INTEGER NOT NULL DEFAULT 0',
    sticker_sent_date: 'TEXT',
    last_variant: 'INTEGER',
    delivery_lease: 'INTEGER NOT NULL DEFAULT 0',
    settings_version: 'INTEGER NOT NULL DEFAULT 0',
  })
  await client.execute('CREATE INDEX IF NOT EXISTS idx_reminders_due ON user_reminders(next_due_at) WHERE enabled = 1 AND reminder_time IS NOT NULL')
  await ensureColumns('users', {
    tests_unlocked: 'INTEGER NOT NULL DEFAULT 0',
    subscription: "TEXT NOT NULL DEFAULT 'free'",
    subject_subscriptions: "TEXT NOT NULL DEFAULT '{}'",
    donation_verified: 'INTEGER NOT NULL DEFAULT 0',
    onboarded_subjects: "TEXT NOT NULL DEFAULT '[]'",
    minutes_per_day: 'INTEGER NOT NULL DEFAULT 15',
    lessons_per_week: 'INTEGER NOT NULL DEFAULT 7',
    lessons_per_day: 'INTEGER NOT NULL DEFAULT 1',
    unlocked_avatars: "TEXT NOT NULL DEFAULT '[\"av-fox\",\"av-cat\"]'",
    owned_boosters: "TEXT NOT NULL DEFAULT '{}'",
    lesson_accuracy: "TEXT NOT NULL DEFAULT '{}'",
    best_flashcard_flip: "TEXT NOT NULL DEFAULT '{}'",
    best_flashcard_match: "TEXT NOT NULL DEFAULT '{}'",
    best_test_score: "TEXT NOT NULL DEFAULT '{}'",
    tour_dismissed: "TEXT NOT NULL DEFAULT '[]'",
    streak_checked_through: 'TEXT',
    streak_event: 'TEXT',
    streak_loss_notice: 'TEXT',
    streak_notice_lease: 'INTEGER NOT NULL DEFAULT 0',
  })

  await client.execute(`
    CREATE TABLE IF NOT EXISTS managers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `)

  await client.batch([
    'CREATE TABLE IF NOT EXISTS progress_receipts (telegram_id TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY(telegram_id,id)) WITHOUT ROWID',
    'CREATE TABLE IF NOT EXISTS app_visits (day TEXT NOT NULL, telegram_id TEXT NOT NULL, PRIMARY KEY(day, telegram_id))',
    'CREATE INDEX IF NOT EXISTS idx_visits_user_day ON app_visits(telegram_id, day)',
    'CREATE TABLE IF NOT EXISTS app_settings (kind TEXT PRIMARY KEY, value TEXT NOT NULL, revision INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS idx_users_streak_due ON users(last_active_date, streak_checked_through) WHERE streak > 0',
    'CREATE INDEX IF NOT EXISTS idx_users_streak_notice ON users(streak_notice_lease) WHERE streak_loss_notice IS NOT NULL',
    `CREATE TABLE IF NOT EXISTS freeze_purchases (
      id TEXT PRIMARY KEY,
      telegram_id TEXT NOT NULL,
      cost INTEGER NOT NULL
    )`,
    `CREATE TRIGGER IF NOT EXISTS apply_freeze_purchase AFTER INSERT ON freeze_purchases
      BEGIN
        UPDATE users SET gems = gems - NEW.cost, freezes = freezes + 1 WHERE telegram_id = NEW.telegram_id;
      END`,
    'CREATE TABLE IF NOT EXISTS boosty_receipts (blog TEXT NOT NULL, sale_id TEXT NOT NULL, telegram_id TEXT NOT NULL, PRIMARY KEY(blog,sale_id))',
    'CREATE INDEX IF NOT EXISTS idx_boosty_user ON boosty_receipts(telegram_id)',
    "CREATE TABLE IF NOT EXISTS boosty_sync (blog TEXT PRIMARY KEY, cursor TEXT NOT NULL DEFAULT '')",
    `CREATE TABLE IF NOT EXISTS star_donation_orders (
      id TEXT PRIMARY KEY, telegram_id TEXT NOT NULL, amount INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    'CREATE INDEX IF NOT EXISTS idx_star_orders_user ON star_donation_orders(telegram_id)',
    `CREATE TABLE IF NOT EXISTS star_donation_receipts (
      charge_id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES star_donation_orders(id),
      refunded INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    'CREATE INDEX IF NOT EXISTS idx_star_receipts_order ON star_donation_receipts(order_id)',
    `CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY,
      telegram_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      message TEXT NOT NULL,
      context TEXT,
      created_at TEXT NOT NULL
    )`,
  ], 'write')

  // Контент курсов — уроки, карточки, теория, тесты. Каждая запись — один
  // JSON-документ (структура как в исходных src/data/*.json), ключ
  // (subject, kind) — один документ на предмет на тип контента. Отдельные
  // уроки внутри курса редактируются как часть общего JSON-документа
  // предмета (см. server/src/content.js)
  await client.execute(`
    CREATE TABLE IF NOT EXISTS content (
      subject TEXT NOT NULL,
      kind TEXT NOT NULL,
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (subject, kind)
    )
  `)

  await client.execute(`
    CREATE TABLE IF NOT EXISTS content_files (
      id TEXT PRIMARY KEY,
      subject TEXT NOT NULL,
      kind TEXT NOT NULL,
      owner TEXT NOT NULL,
      total_bytes INTEGER NOT NULL,
      published_at TEXT,
      expires_at INTEGER
    )
  `)
  await client.execute(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_content_files_current ON content_files(subject, kind)
    WHERE expires_at IS NULL
  `)
  await client.execute(`
    CREATE TABLE IF NOT EXISTS content_file_parts (
      file_id TEXT NOT NULL,
      part_index INTEGER NOT NULL,
      data BLOB NOT NULL,
      PRIMARY KEY (file_id, part_index)
    )
  `)
}

const starTotal = `(SELECT COALESCE(SUM(o.amount), 0) FROM star_donation_orders o
  JOIN star_donation_receipts r ON r.order_id = o.id
  WHERE o.telegram_id = users.telegram_id AND r.refunded = 0)`

const boostyReceipt = '(SELECT sale_id FROM boosty_receipts WHERE telegram_id = users.telegram_id ORDER BY rowid DESC LIMIT 1)'

function donationStatus(row) {
  const donatedStars = Number(row.donated_stars)
  const boostyManual = Boolean(row.donation_verified)
  const boostySaleId = row.boosty_sale_id || null
  const boostySupported = boostyManual || Boolean(boostySaleId)
  return { donatedStars, boostyManual, boostySaleId, boostySupported, donationSupported: boostySupported || donatedStars > 0 }
}

function rowToProfile(row) {
  if (!row) return null
  return {
    telegramId: row.telegram_id,
    telegramUsername: row.telegram_username,
    name: row.name,
    avatarId: row.avatar_id,
    subject: row.subject,
    primarySubject: row.primary_subject,
    selectedSubjects: JSON.parse(row.selected_subjects || '[]'),
    onboardedSubjects: JSON.parse(row.onboarded_subjects || '[]'),
    goal: row.goal,
    minutesPerDay: Number(row.minutes_per_day ?? 15),
    lessonsPerWeek: Number(row.lessons_per_week ?? 7),
    lessonsPerDay: Number(row.lessons_per_day ?? 1),
    points: Number(row.points),
    gems: Number(row.gems),
    streak: Number(row.streak),
    freezes: Number(row.freezes),
    streakCheckedThrough: row.streak_checked_through,
    streakEvent: row.streak_event ? JSON.parse(row.streak_event) : null,
    leagueIndex: Number(row.league_index),
    lastActiveDate: row.last_active_date,
    testsUnlocked: Boolean(row.tests_unlocked),
    completedLessons: JSON.parse(row.completed_lessons || '[]'),
    achievementsUnlocked: JSON.parse(row.achievements_unlocked || '[]'),
    tourDismissed: JSON.parse(row.tour_dismissed || '[]'),
    subscription: row.subscription === 'premium' ? 'fan' : (row.subscription || 'free'),
    subjectSubscriptions: JSON.parse(row.subject_subscriptions || '{}'),
    ...donationStatus(row),
    unlockedAvatars: JSON.parse(row.unlocked_avatars || '["av-fox","av-cat"]'),
    ownedBoosters: JSON.parse(row.owned_boosters || '{}'),
    lessonAccuracy: JSON.parse(row.lesson_accuracy || '{}'),
    bestFlashcardFlipByTopic: JSON.parse(row.best_flashcard_flip || '{}'),
    bestFlashcardMatchByTopic: JSON.parse(row.best_flashcard_match || '{}'),
    bestTestScoreByTest: JSON.parse(row.best_test_score || '{}'),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function getUser(telegramId) {
  await init()
  const res = await client.execute({ sql: `SELECT *, ${starTotal} AS donated_stars, ${boostyReceipt} AS boosty_sale_id FROM users WHERE telegram_id = ?`, args: [telegramId] })
  return rowToProfile(res.rows[0])
}

export async function dismissTourSteps(telegramId, steps) {
  await init()
  await client.batch(steps.map((step) => ({
    sql: `UPDATE users SET tour_dismissed = json_insert(tour_dismissed, '$[#]', ?)
          WHERE telegram_id = ? AND NOT EXISTS (SELECT 1 FROM json_each(tour_dismissed) WHERE value = ?)`,
    args: [step, telegramId, step],
  })), 'write')
}

// Создаёт или обновляет профиль пользователя. Вызывается и сразу после
// онбординга (регистрация в общей базе), и при последующей синхронизации
// прогресса — поэтому все поля необязательны, обновляются только переданные.
//
// ВАЖНО ДЛЯ НАГРУЗКИ: раньше эта функция ВСЕГДА сама делала getUser(),
// даже когда вызывающий код (routes.js) уже перед этим сходил в базу за
// тем же самым пользователем по другой причине (проверка "уже
// зарегистрирован?" при онбординге, проверка "существует ли?" при
// синхронизации) — то есть на каждый POST /users/sync уходило 2 чтения +
// 1 запись = 3 обращения к Turso вместо 1 чтения + 1 записи. А это САМЫЙ
// частый запрос в приложении: он летит после каждого пройденного урока,
// теста, раунда карточек. При третьем опциональном параметре
// existingHint вызывающий код может передать уже полученный профиль —
// тогда повторного чтения не будет
export async function upsertUser(telegramId, fields, existingHint) {
  await init()
  const existing = existingHint !== undefined ? existingHint : await getUser(telegramId)
  const now = new Date().toISOString()

  const merged = {
    telegram_username: fields.telegramUsername ?? existing?.telegramUsername ?? null,
    name: fields.name ?? existing?.name ?? 'Ученик',
    avatar_id: fields.avatarId ?? existing?.avatarId ?? null,
    subject: fields.subject ?? existing?.subject ?? null,
    primary_subject: fields.primarySubject ?? existing?.primarySubject ?? null,
    selected_subjects: JSON.stringify(fields.selectedSubjects ?? existing?.selectedSubjects ?? []),
    onboarded_subjects: JSON.stringify(fields.onboardedSubjects ?? existing?.onboardedSubjects ?? []),
    goal: fields.goal ?? existing?.goal ?? null,
    minutes_per_day: fields.minutesPerDay ?? existing?.minutesPerDay ?? 15,
    lessons_per_week: fields.lessonsPerWeek ?? existing?.lessonsPerWeek ?? 7,
    lessons_per_day: fields.lessonsPerDay ?? existing?.lessonsPerDay ?? 1,
    points: fields.points ?? existing?.points ?? 0,
    gems: fields.gems ?? existing?.gems ?? 0,
    streak: fields.streak ?? existing?.streak ?? 0,
    freezes: fields.freezes ?? existing?.freezes ?? 0,
    last_active_date: fields.lastActiveDate ?? existing?.lastActiveDate ?? null,
    completed_lessons: JSON.stringify(fields.completedLessons ?? existing?.completedLessons ?? []),
    achievements_unlocked: JSON.stringify(fields.achievementsUnlocked ?? existing?.achievementsUnlocked ?? []),
    subscription: fields.subscription === 'premium' ? 'fan' : (fields.subscription ?? existing?.subscription ?? 'free'),
    subject_subscriptions: JSON.stringify(fields.subjectSubscriptions ?? existing?.subjectSubscriptions ?? {}),
    donation_verified: fields.donationSupported == null ? null : Number(fields.donationSupported),
    unlocked_avatars: JSON.stringify(fields.unlockedAvatars ?? existing?.unlockedAvatars ?? ['av-fox', 'av-cat']),
    owned_boosters: JSON.stringify(fields.ownedBoosters ?? existing?.ownedBoosters ?? {}),
    lesson_accuracy: JSON.stringify(fields.lessonAccuracy ?? existing?.lessonAccuracy ?? {}),
    best_flashcard_flip: JSON.stringify(fields.bestFlashcardFlipByTopic ?? existing?.bestFlashcardFlipByTopic ?? {}),
    best_flashcard_match: JSON.stringify(fields.bestFlashcardMatchByTopic ?? existing?.bestFlashcardMatchByTopic ?? {}),
    best_test_score: JSON.stringify(fields.bestTestScoreByTest ?? existing?.bestTestScoreByTest ?? {}),
  }
  merged.league_index = leagueIndexForPoints(merged.points)

  if (existing) {
    await client.execute({
      sql: `
        UPDATE users SET
          telegram_username = ?, name = ?, avatar_id = ?, subject = ?, primary_subject = ?,
          selected_subjects = ?, onboarded_subjects = ?, goal = ?, minutes_per_day = ?,
          lessons_per_week = ?, lessons_per_day = ?, points = ?, gems = ?,
          league_index = ?, tests_unlocked = MAX(tests_unlocked, ?), completed_lessons = ?, achievements_unlocked = ?,
          subscription = ?, subject_subscriptions = ?, donation_verified = COALESCE(?, donation_verified), unlocked_avatars = ?, owned_boosters = ?, lesson_accuracy = ?,
          best_flashcard_flip = ?, best_flashcard_match = ?, best_test_score = ?, updated_at = ?
        WHERE telegram_id = ?
      `,
      args: [
        merged.telegram_username, merged.name, merged.avatar_id, merged.subject, merged.primary_subject,
        merged.selected_subjects, merged.onboarded_subjects, merged.goal, merged.minutes_per_day,
        merged.lessons_per_week, merged.lessons_per_day, merged.points, merged.gems,
        merged.league_index, Number(fields.testsUnlocked === true), merged.completed_lessons, merged.achievements_unlocked,
        merged.subscription, merged.subject_subscriptions, merged.donation_verified, merged.unlocked_avatars, merged.owned_boosters, merged.lesson_accuracy,
        merged.best_flashcard_flip, merged.best_flashcard_match, merged.best_test_score, now, telegramId,
      ],
    })
  } else {
    await client.execute({
      sql: `
        INSERT INTO users (
          telegram_id, telegram_username, name, avatar_id, subject, primary_subject,
          selected_subjects, onboarded_subjects, goal, minutes_per_day, lessons_per_week, lessons_per_day,
          points, gems, streak, freezes, league_index, last_active_date, completed_lessons,
          achievements_unlocked, subscription, subject_subscriptions, donation_verified, unlocked_avatars, owned_boosters, lesson_accuracy,
          best_flashcard_flip, best_flashcard_match, best_test_score, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
        telegramId, merged.telegram_username, merged.name, merged.avatar_id, merged.subject, merged.primary_subject,
        merged.selected_subjects, merged.onboarded_subjects, merged.goal, merged.minutes_per_day,
        merged.lessons_per_week, merged.lessons_per_day, merged.points, merged.gems, merged.streak, merged.freezes,
        merged.league_index, merged.last_active_date, merged.completed_lessons, merged.achievements_unlocked,
        merged.subscription, merged.subject_subscriptions, merged.donation_verified ?? 0, merged.unlocked_avatars, merged.owned_boosters, merged.lesson_accuracy,
        merged.best_flashcard_flip, merged.best_flashcard_match, merged.best_test_score, now, now,
      ],
    })
  }

  return getUser(telegramId)
}

// Состав конкретной лиги, отсортированный по очкам — топ N игроков
export async function getLeagueRoster(leagueIndex, limit = 50) {
  await init()
  const res = await client.execute({
    sql: `
      SELECT telegram_id, name, avatar_id, points
      FROM users
      WHERE league_index = ?
      ORDER BY points DESC
      LIMIT ?
    `,
    args: [leagueIndex, limit],
  })
  return res.rows.map((r) => ({
    id: r.telegram_id,
    name: r.name,
    avatarId: r.avatar_id,
    points: Number(r.points),
  }))
}

// Все пользователи — для панели менеджера (просмотр статусов)
export async function getAllUsers() {
  await init()
  const res = await client.execute(`
    SELECT telegram_id, telegram_username, name, avatar_id, subject, primary_subject, points, gems,
           (SELECT max(day) FROM app_visits v WHERE v.telegram_id=users.telegram_id) AS last_visit,
           (SELECT json_group_array(day) FROM app_visits v WHERE v.telegram_id=users.telegram_id AND day>=date('now','-29 days')) AS visit_days,
           streak, freezes, league_index, last_active_date, created_at, updated_at,
           completed_lessons, subscription, subject_subscriptions, donation_verified, selected_subjects, onboarded_subjects,
           ${starTotal} AS donated_stars, ${boostyReceipt} AS boosty_sale_id
    FROM users
    ORDER BY updated_at DESC
  `)
  return res.rows.map((r) => ({
    telegramId: r.telegram_id,
    telegramUsername: r.telegram_username,
    primarySubject: r.primary_subject,
    lastVisit: r.last_visit,
    visitDays: JSON.parse(r.visit_days),
    name: r.name,
    avatarId: r.avatar_id,
    subject: r.subject,
    selectedSubjects: JSON.parse(r.selected_subjects || '[]'),
    onboardedSubjects: JSON.parse(r.onboarded_subjects || '[]'),
    points: Number(r.points),
    gems: Number(r.gems),
    streak: Number(r.streak),
    freezes: Number(r.freezes),
    leagueIndex: Number(r.league_index),
    lastActiveDate: r.last_active_date,
    lessonsCompleted: JSON.parse(r.completed_lessons || '[]').length,
    subscription: r.subscription === 'premium' ? 'fan' : (r.subscription || 'free'),
    subjectSubscriptions: JSON.parse(r.subject_subscriptions || '{}'),
    ...donationStatus(r),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))
}

// Полностью удаляет всех пользователей — вызывайте вручную из Node
// (см. reset-db.js) или через SQL-консоль в панели Turso в проде
export async function resetAllUsers() {
  await init()
  await client.execute('DELETE FROM users')
}


export async function getReminderSettings(telegramId) {
  await init()
  const r = await client.execute({ sql: 'SELECT * FROM user_reminders WHERE telegram_id = ?', args: [telegramId] })
  const row = r.rows[0]
  return row
    ? { enabled: Boolean(row.enabled), time: row.reminder_time || '', timezone: row.timezone, version: Number(row.settings_version) }
    : { enabled: false, time: '', timezone: 'Europe/Moscow', version: 0 }
}

export async function saveReminderSettings(telegramId, settings) {
  await init()
  const now = Date.now()
  const due = settings.enabled ? reminderSchedule(now, settings.timezone, settings.time, null).at : 0
  await client.execute({
    sql: `INSERT INTO user_reminders (telegram_id, enabled, reminder_time, timezone, settings_version, updated_at, next_due_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(telegram_id) DO UPDATE SET enabled=excluded.enabled, reminder_time=excluded.reminder_time,
            next_due_at=excluded.next_due_at, timezone=excluded.timezone, settings_version=excluded.settings_version, updated_at=excluded.updated_at
          WHERE excluded.settings_version > user_reminders.settings_version`,
    args: [telegramId, settings.enabled ? 1 : 0, settings.time, settings.timezone, settings.version, new Date(now).toISOString(), due],
  })
  return getReminderSettings(telegramId)
}

export async function getDueReminders(now = new Date()) {
  await init()
  const instant = now.getTime()
  const eligible = 'enabled = 1 AND reminder_time IS NOT NULL'
  // Zero marks legacy rows and edited settings. Initialize a bounded batch,
  // separately from already scheduled deliveries so migration cannot starve them.
  const { rows: unscheduled } = await client.execute(
    'SELECT * FROM user_reminders WHERE ' + eligible + ' AND next_due_at = 0 LIMIT 200')
  if (unscheduled.length) {
    await client.batch(unscheduled.map(row => {
      let at
      try {
        at = reminderSchedule(instant, row.timezone, row.reminder_time, row.last_sent_date).at
      } catch {
        at = instant + 86400000
      }
      return {
        sql: 'UPDATE user_reminders SET next_due_at=? WHERE telegram_id=? AND settings_version=? AND next_due_at=0',
        args: [at, row.telegram_id, row.settings_version],
      }
    }), 'write')
  }
  const { rows } = await client.execute({
    sql: 'SELECT * FROM user_reminders WHERE ' + eligible +
      ' AND next_due_at > 0 AND next_due_at <= ? AND delivery_lease <= ? ORDER BY next_due_at LIMIT 100',
    args: [instant, instant],
  })
  const due = []
  for (const row of rows) {
    try {
      const schedule = reminderSchedule(instant, row.timezone, row.reminder_time, row.last_sent_date)
      if (schedule.at <= instant) {
        due.push({ telegramId: row.telegram_id, localDate: schedule.localDate, version: Number(row.settings_version),
          next: reminderSchedule(instant, row.timezone, row.reminder_time, schedule.localDate).at })
        continue
      }
      await client.execute({ sql: 'UPDATE user_reminders SET next_due_at=? WHERE telegram_id=? AND settings_version=? AND next_due_at=?',
        args: [schedule.at, row.telegram_id, row.settings_version, row.next_due_at] })
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      await client.execute({ sql: 'UPDATE user_reminders SET next_due_at=? WHERE telegram_id=? AND settings_version=? AND next_due_at=?',
        args: [instant + 86400000, row.telegram_id, row.settings_version, row.next_due_at] })
      console.warn('Invalid reminder settings:', row.telegram_id)
    }
  }
  return due
}

export async function claimReminder({ telegramId, localDate, version }, now) {
  const lease = now + 120_000
  const result = await client.execute({
    sql: `UPDATE user_reminders SET delivery_lease = ? WHERE telegram_id = ? AND enabled = 1
          AND settings_version = ? AND delivery_lease <= ? AND (last_sent_date IS NULL OR last_sent_date < ?)
          RETURNING sticker_sent_date, last_variant`,
    args: [lease, telegramId, version, now, localDate],
  })
  const row = result.rows[0]
  return row ? { lease, stickerSent: row.sticker_sent_date === localDate, lastVariant: row.last_variant } : null
}

export async function markReminderStickerSent({ telegramId, localDate }, variant, lease) {
  const result = await client.execute({
    sql: 'UPDATE user_reminders SET sticker_sent_date = ?, last_variant = ? WHERE telegram_id = ? AND delivery_lease = ?',
    args: [localDate, variant, telegramId, lease],
  })
  return result.rowsAffected > 0
}

export async function markReminderSent({ telegramId, localDate, version, next }, lease) {
  await client.execute({
    sql: 'UPDATE user_reminders SET last_sent_date = ?, next_due_at = CASE WHEN settings_version = ? THEN ? ELSE 0 END, delivery_lease = 0 WHERE telegram_id = ? AND delivery_lease = ?',
    args: [localDate, version, next, telegramId, lease],
  })
}
