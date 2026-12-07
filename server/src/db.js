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
      league_index INTEGER NOT NULL DEFAULT 0,
      last_active_date TEXT,
      completed_lessons TEXT NOT NULL DEFAULT '[]',
      achievements_unlocked TEXT NOT NULL DEFAULT '[]',
      subscription TEXT NOT NULL DEFAULT 'free',
      subject_subscriptions TEXT NOT NULL DEFAULT '{}',
      donation_supported INTEGER NOT NULL DEFAULT 0,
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
  await client.execute(`CREATE TABLE IF NOT EXISTS user_reminders (telegram_id TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, reminder_time TEXT, timezone TEXT NOT NULL DEFAULT 'Europe/Moscow', last_sent_date TEXT, updated_at TEXT NOT NULL)`)

  // ВАЖНО ДЛЯ НАГРУЗКИ: раньше здесь безусловно, при КАЖДОМ холодном старте
  // serverless-функции, выполнялись 10 последовательных ALTER TABLE — а это
  // НЕ разовая операция: на serverless-хостинге (Vercel) холодные старты
  // происходят постоянно, особенно под всплеском одновременных запросов
  // (под каждый одновременный всплеск может подниматься новый инстанс
  // функции). После первого успешного деплоя все эти колонки уже
  // существуют, поэтому 10 ALTER TABLE гарантированно проваливались и
  // проглатывались через .catch(() => {}) — но сервер всё равно ждал все
  // 10 последовательных сетевых round-trip'ов до Turso ПЕРЕД тем, как
  // ответить хоть на один реальный запрос. При множестве одновременных
  // холодных стартов (как раз наш случай — 1000+ пользователей) это и
  // лишняя нагрузка на саму базу, и заметная задержка первого ответа
  // каждого инстанса.
  //
  // Теперь делаем ОДНУ дешёвую проверку схемы (PRAGMA, 1 round-trip) и
  // пропускаем миграции целиком, если последняя из добавленных колонок уже
  // на месте — то есть в подавляющем большинстве случаев (после первого
  // деплоя — всегда) миграционный блок не делает ни одного лишнего запроса
  const columns = await client.execute("PRAGMA table_info('users')")
  const existingCols = new Set(columns.rows.map((r) => r.name))
  if (!existingCols.has('subject_subscriptions') || !existingCols.has('donation_supported') || !existingCols.has('best_test_score')) {
    const migrations = [
      ['subscription', "ALTER TABLE users ADD COLUMN subscription TEXT NOT NULL DEFAULT 'free'"],
      ['subject_subscriptions', "ALTER TABLE users ADD COLUMN subject_subscriptions TEXT NOT NULL DEFAULT '{}'"],
      ['donation_supported', "ALTER TABLE users ADD COLUMN donation_supported INTEGER NOT NULL DEFAULT 0"],
      ['onboarded_subjects', "ALTER TABLE users ADD COLUMN onboarded_subjects TEXT NOT NULL DEFAULT '[]'"],
      ['minutes_per_day', 'ALTER TABLE users ADD COLUMN minutes_per_day INTEGER NOT NULL DEFAULT 15'],
      ['lessons_per_week', 'ALTER TABLE users ADD COLUMN lessons_per_week INTEGER NOT NULL DEFAULT 7'],
      ['lessons_per_day', 'ALTER TABLE users ADD COLUMN lessons_per_day INTEGER NOT NULL DEFAULT 1'],
      ['unlocked_avatars', "ALTER TABLE users ADD COLUMN unlocked_avatars TEXT NOT NULL DEFAULT '[\"av-fox\",\"av-cat\"]'"],
      ['owned_boosters', "ALTER TABLE users ADD COLUMN owned_boosters TEXT NOT NULL DEFAULT '{}'"],
      ['lesson_accuracy', "ALTER TABLE users ADD COLUMN lesson_accuracy TEXT NOT NULL DEFAULT '{}'"],
      ['best_flashcard_flip', "ALTER TABLE users ADD COLUMN best_flashcard_flip TEXT NOT NULL DEFAULT '{}'"],
      ['best_flashcard_match', "ALTER TABLE users ADD COLUMN best_flashcard_match TEXT NOT NULL DEFAULT '{}'"],
      ['best_test_score', "ALTER TABLE users ADD COLUMN best_test_score TEXT NOT NULL DEFAULT '{}'"],
    ]
    for (const [col, sql] of migrations) {
      if (existingCols.has(col)) continue
      await client.execute(sql).catch(() => {})
    }
  }

  await client.execute(`
    CREATE TABLE IF NOT EXISTS managers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `)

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

  // Временное хранилище частей больших JSON-загрузок из панели менеджера.
  // Хранится в Turso, а не в файловой системе serverless-инстанса Vercel.
  await client.execute(`
    CREATE TABLE IF NOT EXISTS content_uploads (
      upload_id TEXT PRIMARY KEY,
      subject TEXT NOT NULL,
      kind TEXT NOT NULL,
      total_chunks INTEGER NOT NULL,
      total_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )
  `)
  await client.execute(`
    CREATE TABLE IF NOT EXISTS content_upload_chunks (
      upload_id TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      chunk_data TEXT NOT NULL,
      PRIMARY KEY (upload_id, chunk_index)
    )
  `)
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
    leagueIndex: Number(row.league_index),
    lastActiveDate: row.last_active_date,
    completedLessons: JSON.parse(row.completed_lessons || '[]'),
    achievementsUnlocked: JSON.parse(row.achievements_unlocked || '[]'),
    subscription: row.subscription === 'premium' ? 'fan' : (row.subscription || 'free'),
    subjectSubscriptions: JSON.parse(row.subject_subscriptions || '{}'),
    donationSupported: Boolean(row.donation_supported),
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
  const res = await client.execute({ sql: 'SELECT * FROM users WHERE telegram_id = ?', args: [telegramId] })
  return rowToProfile(res.rows[0])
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
    donation_supported: fields.donationSupported ?? existing?.donationSupported ?? false,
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
          lessons_per_week = ?, lessons_per_day = ?, points = ?, gems = ?, streak = ?, freezes = ?,
          league_index = ?, last_active_date = ?, completed_lessons = ?, achievements_unlocked = ?,
          subscription = ?, subject_subscriptions = ?, donation_supported = ?, unlocked_avatars = ?, owned_boosters = ?, lesson_accuracy = ?,
          best_flashcard_flip = ?, best_flashcard_match = ?, best_test_score = ?, updated_at = ?
        WHERE telegram_id = ?
      `,
      args: [
        merged.telegram_username, merged.name, merged.avatar_id, merged.subject, merged.primary_subject,
        merged.selected_subjects, merged.onboarded_subjects, merged.goal, merged.minutes_per_day,
        merged.lessons_per_week, merged.lessons_per_day, merged.points, merged.gems, merged.streak, merged.freezes,
        merged.league_index, merged.last_active_date, merged.completed_lessons, merged.achievements_unlocked,
        merged.subscription, merged.subject_subscriptions, merged.donation_supported ? 1 : 0, merged.unlocked_avatars, merged.owned_boosters, merged.lesson_accuracy,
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
          achievements_unlocked, subscription, subject_subscriptions, donation_supported, unlocked_avatars, owned_boosters, lesson_accuracy,
          best_flashcard_flip, best_flashcard_match, best_test_score, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
        telegramId, merged.telegram_username, merged.name, merged.avatar_id, merged.subject, merged.primary_subject,
        merged.selected_subjects, merged.onboarded_subjects, merged.goal, merged.minutes_per_day,
        merged.lessons_per_week, merged.lessons_per_day, merged.points, merged.gems, merged.streak, merged.freezes,
        merged.league_index, merged.last_active_date, merged.completed_lessons, merged.achievements_unlocked,
        merged.subscription, merged.subject_subscriptions, merged.donation_supported ? 1 : 0, merged.unlocked_avatars, merged.owned_boosters, merged.lesson_accuracy,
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
    SELECT telegram_id, telegram_username, name, avatar_id, subject, points, gems,
           streak, freezes, league_index, last_active_date, created_at, updated_at,
           completed_lessons, subscription, subject_subscriptions, donation_supported, selected_subjects, onboarded_subjects
    FROM users
    ORDER BY updated_at DESC
  `)
  return res.rows.map((r) => ({
    telegramId: r.telegram_id,
    telegramUsername: r.telegram_username,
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
    donationSupported: Boolean(r.donation_supported),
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
  return row ? { enabled: Boolean(row.enabled), time: row.reminder_time || '', timezone: row.timezone || 'Europe/Moscow' } : { enabled: false, time: '', timezone: 'Europe/Moscow' }
}

export async function saveReminderSettings(telegramId, settings) {
  await init()
  await client.execute({ sql: `INSERT INTO user_reminders (telegram_id, enabled, reminder_time, timezone, last_sent_date, updated_at) VALUES (?, ?, ?, ?, NULL, ?) ON CONFLICT(telegram_id) DO UPDATE SET enabled=excluded.enabled, reminder_time=excluded.reminder_time, timezone=excluded.timezone, updated_at=excluded.updated_at`, args: [telegramId, settings.enabled ? 1 : 0, settings.time, settings.timezone, new Date().toISOString()] })
  return getReminderSettings(telegramId)
}

export async function getDueReminders(now = new Date()) {
  await init()
  const r = await client.execute(`SELECT telegram_id, reminder_time, timezone, last_sent_date FROM user_reminders WHERE enabled = 1 AND reminder_time IS NOT NULL`)
  const due = []
  for (const row of r.rows) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: row.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
      const v = Object.fromEntries(parts.map((p) => [p.type, p.value]))
      const localDate = `${v.year}-${v.month}-${v.day}`
      const localTime = `${v.hour}:${v.minute}`
      if (localTime >= row.reminder_time && row.last_sent_date !== localDate) due.push({ telegramId: row.telegram_id, localDate })
    } catch (e) { console.warn('Invalid reminder timezone:', row.timezone) }
  }
  return due
}

export async function markReminderSent(telegramId, localDate) {
  await init()
  await client.execute({ sql: 'UPDATE user_reminders SET last_sent_date = ?, updated_at = ? WHERE telegram_id = ?', args: [localDate, new Date().toISOString(), telegramId] })
}
