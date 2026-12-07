import { Router } from 'express'
import { client, getUser, upsertUser, getLeagueRoster, getAllUsers, getReminderSettings, saveReminderSettings, getDueReminders, markReminderSent } from './db.js'
import { requireTelegramAuth } from './telegramAuth.js'
import { verifyManager } from './managers.js'
import { getContent, saveContent } from './content.js'

export const router = Router()

// Telegram webhook: приветствие при /start с кнопками запуска Mini App и поддержки.
// Установите webhook на https://<домен>/api/telegram/webhook через setWebhook.
router.post('/telegram/webhook', async (req, res) => {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET
  if (expectedSecret && req.get('x-telegram-bot-api-secret-token') !== expectedSecret) {
    return res.status(401).json({ error: 'Invalid webhook secret' })
  }
  const message = req.body?.message
  if (!message?.chat?.id || !/^\/start(?:\s|$)/.test(message.text || '')) return res.json({ ok: true })
  if (!token) return res.status(503).json({ error: 'TELEGRAM_BOT_TOKEN is not configured' })
  const appUrl = process.env.WEB_APP_URL
  const donationUrl = process.env.PATREON_URL || process.env.VITE_DONATION_URL || 'https://www.patreon.com/'
  const buttons = []
  if (appUrl) buttons.push([{ text: 'Открыть Gamma.exe', web_app: { url: appUrl } }])
  buttons.push([{ text: 'Поддержать проект', url: donationUrl }])
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: message.chat.id, text: 'Привет! Добро пожаловать в Gamma.exe! Я Квант — помогу тебе учиться небольшими шагами, проходить уроки и отслеживать прогресс. Все материалы и возможности приложения доступны бесплатно. Если хочешь помочь проекту развиваться — буду благодарен за поддержку!', reply_markup: { inline_keyboard: buttons } }),
    })
    if (!response.ok) console.error('Telegram welcome failed:', await response.text())
    return res.json({ ok: response.ok })
  } catch (error) {
    console.error('Telegram webhook error:', error)
    return res.status(502).json({ error: 'Telegram API unavailable' })
  }
})



// Настройки персональных напоминаний. Время хранится в локальном времени
// пользователя вместе с IANA timezone из браузера.
router.post('/reminders/get', requireTelegramAuth, async (req, res, next) => {
  try { res.json({ settings: await getReminderSettings(String(req.telegramUser.id)) }) } catch (err) { next(err) }
})

router.post('/reminders/settings', requireTelegramAuth, async (req, res, next) => {
  try {
    const telegramId = String(req.telegramUser.id)
    const { enabled, time, timezone } = req.body
    if (typeof enabled !== 'boolean') return res.status(400).json({ error: 'Нужно указать enabled' })
    if (enabled && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) return res.status(400).json({ error: 'Некорректное время' })
    const safeTimezone = typeof timezone === 'string' && timezone.length < 80 ? timezone : 'Europe/Moscow'
    const settings = await saveReminderSettings(telegramId, { enabled, time: enabled ? time : null, timezone: safeTimezone })
    res.json({ settings })
  } catch (err) { next(err) }
})

// Вызывается внешним бесплатным планировщиком раз в минуту (например cron-job.org).
router.post('/reminders/dispatch', async (req, res, next) => {
  try {
    if (!process.env.CRON_SECRET || req.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).json({ error: 'Unauthorized' })
    const token = process.env.TELEGRAM_BOT_TOKEN
    if (!token) return res.status(503).json({ error: 'TELEGRAM_BOT_TOKEN is not configured' })
    const due = await getDueReminders(new Date())
    const appUrl = process.env.WEB_APP_URL
    let sent = 0
    for (const reminder of due) {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: reminder.telegramId, text: 'Пора уделить немного времени учёбе! Даже короткий урок поможет сохранить прогресс. 📚', reply_markup: { inline_keyboard: [[{ text: 'Открыть Gamma.exe', web_app: { url: appUrl } }]] } }),
      })
      if (response.ok) { await markReminderSent(reminder.telegramId, reminder.localDate); sent++ }
      else console.error('Reminder send failed:', await response.text())
    }
    res.json({ ok: true, sent, checked: due.length })
  } catch (err) { next(err) }
})

// Проверка почты и пароля менеджера — сравнение хэша в базе (см. managers.js)
async function requireManager(req, res, next) {
  const ok = await verifyManager(req.body.email, req.body.password)
  if (!ok) return res.status(401).json({ error: 'Неверная почта или пароль' })
  next()
}

// Вход менеджера — просто подтверждает, что почта/пароль верны
router.post('/admin/login', requireManager, (_req, res) => {
  res.json({ ok: true })
})

// Список всех пользователей со статусами — для панели менеджера
router.post('/admin/users', requireManager, async (_req, res, next) => {
  try {
    const users = await getAllUsers()
    res.json({ users })
  } catch (err) {
    next(err)
  }
})

// Редактирование профиля пользователя менеджером: имя, доступ к предметам,
// уровень подписки. Доступ к предмету = состоит ли он в selectedSubjects
// (какие предметы вообще видны ученику) — при открытии нового предмета он
// сразу считается "прошедшим" короткий персональный онбординг (onboardedSubjects),
// то есть сразу появляется переключателем у ученика, без анкеты цели/плана;
// при закрытии предмета он просто перестаёт быть виден в переключателе, а
// накопленный по нему прогресс (пройденные уроки и т.д.) не удаляется —
// если менеджер откроет доступ обратно, прогресс окажется на месте
router.post('/admin/users/update', requireManager, async (req, res, next) => {
  try {
    const { telegramId, name, subscription, selectedSubjects, subjectSubscriptions } = req.body
    if (!telegramId) return res.status(400).json({ error: 'Нужен telegramId' })

    const existing = await getUser(String(telegramId))
    if (!existing) return res.status(404).json({ error: 'Пользователь не найден' })

    const fields = {}

    if (typeof name === 'string' && name.trim()) {
      fields.name = name.trim()
    }

    if (subscription === 'free' || subscription === 'fan' || subscription === 'premium') {
      fields.subscription = subscription === 'premium' ? 'fan' : subscription
    }

    if (subjectSubscriptions && typeof subjectSubscriptions === 'object' && !Array.isArray(subjectSubscriptions)) {
      const clean = {}
      for (const [subjectId, value] of Object.entries(subjectSubscriptions)) {
        if (!value || typeof value !== 'object') continue
        const tier = value.tier === 'premium' ? 'fan' : value.tier
        if (tier !== 'free' && tier !== 'fan') continue
        const expiresAt = typeof value.expiresAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.expiresAt) ? value.expiresAt : null
        if (tier === 'fan' && !expiresAt) return res.status(400).json({ error: `Для предмета ${subjectId} у тарифа «Фанат» укажите срок` })
        clean[subjectId] = tier === 'fan' ? { tier, expiresAt } : { tier }
      }
      fields.subjectSubscriptions = clean
    }

    if (Array.isArray(selectedSubjects)) {
      const clean = selectedSubjects.filter((id) => typeof id === 'string' && id)
      fields.selectedSubjects = clean
      // Предметы, доступ к которым уже был открыт и остаётся открытым,
      // сохраняют статус "онбординг пройден"; заново открытые менеджером
      // предметы сразу считаются открытыми (без анкеты цели/плана)
      fields.onboardedSubjects = clean
      // Если активный сейчас предмет ученика закрыли — переключаем на
      // первый из оставшихся открытых, иначе ученик останется на
      // недоступном предмете
      if (clean.length > 0 && !clean.includes(existing.subject)) {
        fields.subject = clean[0]
        fields.primarySubject = clean.includes(existing.primarySubject) ? existing.primarySubject : clean[0]
      }
    }

    const profile = await upsertUser(String(telegramId), fields, existing)
    res.json({ profile })
  } catch (err) {
    next(err)
  }
})

// Контент курса (уроки/карточки/теория/тесты) — читать может кто угодно
// (нужно приложению ученика), редактировать — только менеджер.
//
// ВАЖНО ДЛЯ НАГРУЗКИ: этот контент меняется только когда менеджер сохраняет
// правки через панель — то есть очень редко. Кэш-заголовок позволяет
// Vercel Edge/CDN (и браузеру) отдавать повторные запросы вообще МИМО
// сервера и базы — при 1000+ одновременных учеников, открывающих одни и те
// же уроки/карточки/теорию/тесты, это убирает подавляющее большинство
// обращений к Turso на этом эндпоинте. max-age=60 — секунда в кэше, после
// которой CDN обновит в фоне (stale-while-revalidate), не заставляя
// ученика ждать; после реального сохранения контента админом расхождение
// живёт не больше минуты
router.get('/courses/:subject/:kind', async (req, res, next) => {
  try {
    const { subject, kind } = req.params
    const content = await getContent(subject, kind)
    if (!content) return res.status(404).json({ error: 'Контент не найден' })
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
    res.json(content)
  } catch (err) {
    next(err)
  }
})

router.post('/admin/content', requireManager, async (req, res, next) => {
  try {
    const { subject, kind } = req.body
    const content = await getContent(subject, kind)
    if (!content) return res.status(404).json({ error: 'Контент не найден' })
    res.json(content)
  } catch (err) {
    next(err)
  }
})

router.post('/admin/content/save', requireManager, async (req, res, next) => {
  try {
    const { subject, kind, data } = req.body
    if (!subject || !kind || data === undefined) {
      return res.status(400).json({ error: 'Нужны subject, kind и data' })
    }
    const saved = await saveContent(subject, kind, data)
    res.json(saved)
  } catch (err) {
    next(err)
  }
})

// Большие JSON-файлы передаются небольшими частями: тело каждого запроса
// остаётся значительно ниже лимита Vercel Functions (~4,5 МБ). Части
// временно хранятся в Turso, поэтому загрузка не зависит от диска инстанса.
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
const MAX_UPLOAD_CHUNKS = 100
const MAX_CHUNK_BASE64_CHARS = 500_000

router.post('/admin/content/upload/start', requireManager, async (req, res, next) => {
  try {
    const { uploadId, subject, kind, totalChunks, totalBytes } = req.body
    if (typeof uploadId !== 'string' || !/^[a-f0-9-]{36}$/i.test(uploadId) ||
        typeof subject !== 'string' || !subject || typeof kind !== 'string' || !kind ||
        !Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > MAX_UPLOAD_CHUNKS ||
        !Number.isInteger(totalBytes) || totalBytes < 1 || totalBytes > MAX_UPLOAD_BYTES) {
      return res.status(400).json({ error: 'Некорректные параметры загрузки' })
    }
    const createdAt = new Date().toISOString()
    // Удаляем незавершённые загрузки старше суток, чтобы временная таблица не росла бесконечно.
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    await client.execute({ sql: 'DELETE FROM content_upload_chunks WHERE upload_id IN (SELECT upload_id FROM content_uploads WHERE created_at < ?)', args: [cutoff] })
    await client.execute({ sql: 'DELETE FROM content_uploads WHERE created_at < ?', args: [cutoff] })
    await client.execute({ sql: 'DELETE FROM content_upload_chunks WHERE upload_id = ?', args: [uploadId] })
    await client.execute({ sql: 'DELETE FROM content_uploads WHERE upload_id = ?', args: [uploadId] })
    await client.execute({ sql: 'INSERT INTO content_uploads (upload_id, subject, kind, total_chunks, total_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)', args: [uploadId, subject, kind, totalChunks, totalBytes, createdAt] })
    res.json({ ok: true })
  } catch (err) { next(err) }
})

router.post('/admin/content/upload/chunk', requireManager, async (req, res, next) => {
  try {
    const { uploadId, index, chunk } = req.body
    if (typeof uploadId !== 'string' || !Number.isInteger(index) || index < 0 ||
        typeof chunk !== 'string' || !chunk.length || chunk.length > MAX_CHUNK_BASE64_CHARS ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(chunk)) {
      return res.status(400).json({ error: 'Некорректная часть файла' })
    }
    const upload = await client.execute({ sql: 'SELECT total_chunks FROM content_uploads WHERE upload_id = ?', args: [uploadId] })
    if (!upload.rows.length) return res.status(404).json({ error: 'Загрузка не найдена или истекла' })
    if (index >= Number(upload.rows[0].total_chunks)) return res.status(400).json({ error: 'Неверный номер части' })
    await client.execute({ sql: 'INSERT INTO content_upload_chunks (upload_id, chunk_index, chunk_data) VALUES (?, ?, ?) ON CONFLICT (upload_id, chunk_index) DO UPDATE SET chunk_data = excluded.chunk_data', args: [uploadId, index, chunk] })
    res.json({ ok: true, index })
  } catch (err) { next(err) }
})

router.post('/admin/content/upload/finish', requireManager, async (req, res, next) => {
  try {
    const { uploadId } = req.body
    if (typeof uploadId !== 'string') return res.status(400).json({ error: 'Не указан uploadId' })
    const uploadResult = await client.execute({ sql: 'SELECT subject, kind, total_chunks, total_bytes FROM content_uploads WHERE upload_id = ?', args: [uploadId] })
    if (!uploadResult.rows.length) return res.status(404).json({ error: 'Загрузка не найдена или истекла' })
    const upload = uploadResult.rows[0]
    const partsResult = await client.execute({ sql: 'SELECT chunk_index, chunk_data FROM content_upload_chunks WHERE upload_id = ? ORDER BY chunk_index ASC', args: [uploadId] })
    if (partsResult.rows.length !== Number(upload.total_chunks)) return res.status(400).json({ error: 'Не все части файла загружены' })
    const parts = partsResult.rows
    for (let i = 0; i < parts.length; i++) {
      if (Number(parts[i].chunk_index) !== i) return res.status(400).json({ error: 'В загрузке отсутствует часть файла' })
    }
    const buffers = parts.map((part) => Buffer.from(part.chunk_data, 'base64'))
    const totalBytes = buffers.reduce((sum, part) => sum + part.length, 0)
    if (totalBytes !== Number(upload.total_bytes) || totalBytes > MAX_UPLOAD_BYTES) return res.status(400).json({ error: 'Размер загруженного файла не совпадает с исходным' })
    let data
    try { data = JSON.parse(Buffer.concat(buffers).toString('utf8')) }
    catch { return res.status(400).json({ error: 'Загруженные данные не являются корректным JSON' }) }
    // Существующий курс заменяется только после получения и проверки всех частей.
    const saved = await saveContent(upload.subject, upload.kind, data)
    await client.execute({ sql: 'DELETE FROM content_upload_chunks WHERE upload_id = ?', args: [uploadId] })
    await client.execute({ sql: 'DELETE FROM content_uploads WHERE upload_id = ?', args: [uploadId] })
    // Не возвращаем многомегабайтный документ обратно в Vercel response.
    res.json({ ok: true, updatedAt: saved.updatedAt })
  } catch (err) { next(err) }
})

// Профиль текущего пользователя (если уже регистрировался раньше) — фронтенд
// вызывает это при старте приложения, чтобы понять, нужен ли онбординг
router.post('/auth/me', requireTelegramAuth, async (req, res, next) => {
  try {
    const profile = await getUser(String(req.telegramUser.id))
    res.json({ exists: Boolean(profile), profile })
  } catch (err) {
    next(err)
  }
})

// Регистрация пользователя в общей базе — вызывается один раз сразу после
// прохождения онбординга. Аккаунт привязан к telegram_id из initData, а не
// к тому, что прислал клиент — так профиль нельзя подменить чужим.
//
// ВАЖНО: если пользователь с этим telegram_id уже существует (например,
// он открыл приложение с нового устройства, а фронтенд ещё не успел
// подтянуть его профиль через /auth/me и предлагает онбординг), мы НЕ
// затираем уже накопленный прогресс — очки/стрик/пройденные уроки и т.д.
// остаются как были, обновляются только анкетные поля (имя/предмет/цель).
router.post('/users/onboarding', requireTelegramAuth, async (req, res, next) => {
  try {
    const tgUser = req.telegramUser
    const { name, subjects, goal, minutesPerDay, lessonsPerWeek, lessonsPerDay } = req.body

    if (!Array.isArray(subjects) || subjects.length === 0) {
      return res.status(400).json({ error: 'Нужно выбрать хотя бы один предмет' })
    }

    const existing = await getUser(String(tgUser.id))

    const profile = await upsertUser(String(tgUser.id), {
      telegramUsername: tgUser.username || null,
      name: (name || tgUser.first_name || 'Ученик').trim(),
      subject: subjects[0],
      primarySubject: subjects[0],
      selectedSubjects: subjects,
      onboardedSubjects: existing ? undefined : [subjects[0]],
      goal: goal || null,
      minutesPerDay,
      lessonsPerWeek,
      lessonsPerDay,
      // Только для по-настоящему новых пользователей — иначе оставляем то,
      // что уже накоплено в базе (fields=undefined -> upsertUser берёт
      // значение из existing, см. server/src/db.js)
      points: existing ? undefined : 0,
      gems: existing ? undefined : 20,
      streak: existing ? undefined : 0,
      freezes: existing ? undefined : 2,
      lastActiveDate: existing ? undefined : null,
      completedLessons: existing ? undefined : [],
      achievementsUnlocked: existing ? undefined : [],
    }, existing)

    res.status(existing ? 200 : 201).json({ profile, lessonsPerWeek, lessonsPerDay, existed: Boolean(existing) })
  } catch (err) {
    next(err)
  }
})

// Синхронизация прогресса — вызывается по ходу использования приложения
// (после урока, теста, карточек, получения достижения и т.д.). Присылаем
// только то, что изменилось; сервер досчитывает лигу по очкам сам
router.post('/users/sync', requireTelegramAuth, async (req, res, next) => {
  try {
    const tgUser = req.telegramUser
    const existing = await getUser(String(tgUser.id))
    if (!existing) {
      return res.status(404).json({ error: 'Пользователь ещё не зарегистрирован — сначала пройдите онбординг' })
    }

    const {
      name, avatarId, subject, selectedSubjects, onboardedSubjects, goal,
      minutesPerDay, lessonsPerWeek, lessonsPerDay, points, gems, streak, freezes,
      lastActiveDate, completedLessons, achievementsUnlocked, donationSupported,
      unlockedAvatars, ownedBoosters, lessonAccuracy,
      bestFlashcardFlipByTopic, bestFlashcardMatchByTopic, bestTestScoreByTest,
    } = req.body

    const profile = await upsertUser(String(tgUser.id), {
      telegramUsername: tgUser.username || null,
      name, avatarId, subject, selectedSubjects, onboardedSubjects, goal,
      minutesPerDay, lessonsPerWeek, lessonsPerDay, points, gems, streak, freezes,
      lastActiveDate, completedLessons, achievementsUnlocked, donationSupported,
      unlockedAvatars, ownedBoosters, lessonAccuracy,
      bestFlashcardFlipByTopic, bestFlashcardMatchByTopic, bestTestScoreByTest,
    }, existing)

    res.json({ profile })
  } catch (err) {
    next(err)
  }
})

// Состав лиги — если league не передан, считаем лигу самого пользователя
// по его текущим очкам и возвращаем её состав + его место в ней
router.post('/leaderboard', requireTelegramAuth, async (req, res, next) => {
  try {
    const tgUser = req.telegramUser
    const me = await getUser(String(tgUser.id))
    if (!me) {
      return res.status(404).json({ error: 'Пользователь ещё не зарегистрирован' })
    }

    const leagueIndex = req.body.league !== undefined ? Number(req.body.league) : me.leagueIndex
    const roster = await getLeagueRoster(leagueIndex)

    res.json({
      leagueIndex,
      myLeagueIndex: me.leagueIndex,
      users: roster,
    })
  } catch (err) {
    next(err)
  }
})

// Просто для проверки, что сервер жив (используется хостингом для healthcheck)
router.get('/health', (_req, res) => res.json({ ok: true }))
