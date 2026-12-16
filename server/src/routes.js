import { applyProgress } from './progress.js'
import { readSetting, saveSetting } from './settings.js'
import { answerDonationCheckout, callTelegram, createStarDonation, donationPaid, recordStarDonation } from './starDonations.js'
import { STAR_AMOUNTS, DONATION_STARS } from '../../src/data/starDonation.js'
import { syncBoostyDonations } from './boostyDonations.js'
import { Router } from 'express'
import { createRequire } from 'node:module'
import { dismissTourSteps, getUser, upsertUser, getLeagueRoster, getAllUsers, getReminderSettings, saveReminderSettings } from './db.js'
import { requireTelegramAuth } from './telegramAuth.js'
import { getAnalytics, recordVisit } from './analytics.js'
import { verifyManager } from './managers.js'
import { beginContentUpload, getContent, getContentVersions, getContentPage, publishContentUpload, saveContent, writeContentPart } from './content.js'
import { acknowledgeStreakEvent, purchaseFreeze, updateStreak } from './streaks.js'
import { dispatchNotifications } from './notifications.js'
import { listReports, saveReport } from './reports.js'
import { createSubject, listSubjects, setSubjectArchived } from './subjects.js'

export const router = Router()
const tourSteps = new Set(['lesson', 'reminders', 'leaderboardInvitePrompted', 'profile', 'go-shop', 'pick-cat', 'go-materials', 'pick-match', 'tests', 'testsIntro'])
// Vercel traces the JSON dependency through the named require function.
const require = createRequire(import.meta.url)
const shop = require('../../src/data/shop.json')
const freezeCost = shop.boosters.find((item) => item.type === 'freeze').price

router.post('/donations/stars', requireTelegramAuth, async (req, res) => {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_WEBHOOK_SECRET) {
    return res.status(503).json({ error: 'Приём Stars пока не настроен' })
  }
  const { amount = DONATION_STARS } = req.body
  if (!STAR_AMOUNTS.includes(amount)) return res.status(400).json({ error: 'Выбери доступную сумму в Stars' })
  res.json(await createStarDonation(String(req.telegramUser.id), amount))
})

router.post('/donations/stars/status', requireTelegramAuth, async (req, res) => {
  const { orderId } = req.body
  if (typeof orderId !== 'string') return res.status(400).json({ error: 'Нужен номер счёта' })
  res.json({ paid: await donationPaid(String(req.telegramUser.id), orderId) })
})

// Telegram webhook: приветствие при /start с кнопками запуска Mini App и поддержки.
// Установите webhook на https://<домен>/api/telegram/webhook через setWebhook.
router.post('/telegram/webhook', async (req, res) => {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET
  if (expectedSecret && req.get('x-telegram-bot-api-secret-token') !== expectedSecret) {
    return res.status(401).json({ error: 'Invalid webhook secret' })
  }
  const message = req.body?.message
  const checkout = req.body?.pre_checkout_query
  const supportCommand = message?.chat?.type === 'private' && /^\/paysupport(?:@\w+)?(?:\s|$)/.test(message.text || '')
  if (checkout || message?.successful_payment || message?.refunded_payment || supportCommand) {
    if (!expectedSecret || !token) return res.sendStatus(503)
    if (checkout) await answerDonationCheckout(checkout)
    else if (supportCommand) {
      const { value: messages } = await readSetting('messages')
      const details = message.text.replace(/^\S+\s*/, '').trim()
      if (details) await saveReport(String(message.from.id), { kind: 'payment', message: details.slice(0, 2000) })
      await callTelegram('sendMessage', {
        chat_id: message.chat.id,
        text: details ? messages.supportReceived : messages.supportHelp,
      })
    } else await recordStarDonation(message)
    return res.json({ ok: true })
  }
  if (!message?.chat?.id || !/^\/start(?:\s|$)/.test(message.text || '')) return res.json({ ok: true })
  if (!token) return res.status(503).json({ error: 'TELEGRAM_BOT_TOKEN is not configured' })
  const appUrl = process.env.WEB_APP_URL
  const donationUrl = process.env.BOOSTY_URL || process.env.VITE_DONATION_URL || 'https://boosty.to/'
  const { value: messages } = await readSetting('messages')
  const buttons = []
  if (appUrl) buttons.push([{ text: 'Открыть Gamma.exe', web_app: { url: appUrl } }])
  if (expectedSecret && message.chat.type === 'private' && message.from?.id) {
    try {
      const invoice = await createStarDonation(String(message.from.id))
      buttons.push([{ text: 'Поддержать звёздами', url: invoice.url }])
    } catch { console.warn('Не удалось создать счёт Stars для приветствия') }
  }
  buttons.push([{ text: 'Поддержать на Бусти', url: donationUrl }])
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: message.chat.id, text: messages.welcome, reply_markup: { inline_keyboard: buttons } }),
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
    const { enabled, time, timezone, version = Date.now() } = req.body
    if (typeof enabled !== 'boolean') return res.status(400).json({ error: 'Нужно указать enabled' })
    const validTime = typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    if (enabled && !validTime) return res.status(400).json({ error: 'Некорректное время' })
    if (!Number.isSafeInteger(version) || version < 1) return res.status(400).json({ error: 'Некорректная версия настроек' })
    let safeTimezone
    try { safeTimezone = new Intl.DateTimeFormat('en', { timeZone: timezone || 'Europe/Moscow' }).resolvedOptions().timeZone }
    catch { return res.status(400).json({ error: 'Некорректный часовой пояс' }) }
    const settings = await saveReminderSettings(telegramId, { enabled, time: validTime ? time : null, timezone: safeTimezone, version })
    res.json({ settings })
  } catch (err) { next(err) }
})

// Вызывается внешним бесплатным планировщиком раз в минуту (например cron-job.org).
router.post('/reminders/dispatch', async (req, res, next) => {
  try {
    if (!process.env.CRON_SECRET || req.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).json({ error: 'Unauthorized' })
    const token = process.env.TELEGRAM_BOT_TOKEN
    if (!token) return res.status(503).json({ error: 'TELEGRAM_BOT_TOKEN is not configured' })
    const appUrl = process.env.WEB_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
    const [notifications, boosty] = await Promise.all([
      dispatchNotifications(token, appUrl),
      process.env.BOOSTY_ACCESS_TOKEN ? syncBoostyDonations().catch(error => {
        console.error('Сверка Бусти:', error.message)
        return { error: 'Ошибка сверки Бусти' }
      }) : null,
    ])
    res.json({ ...notifications, boosty })
  } catch (err) { next(err) }
})

// Проверка почты и пароля менеджера — сравнение хэша в базе (см. managers.js)
async function requireManager(req, res, next) {
  const { email, password } = req.body ?? {}
  const ok = typeof email === 'string' && typeof password === 'string' && await verifyManager(email, password)
  if (!ok) return res.status(401).json({ error: 'Неверная почта или пароль' })
  next()
}

// Вход менеджера — просто подтверждает, что почта/пароль верны
router.post('/admin/settings/:kind', requireManager, async (req, res) => {
  const { kind } = req.params
  if (!['achievements', 'messages'].includes(kind)) return res.sendStatus(404)
  if (!Object.hasOwn(req.body, 'value')) return res.json(await readSetting(kind))
  try {
    res.json(await saveSetting(kind, req.body.value, req.body.revision))
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message })
    throw error
  }
})

router.post('/admin/login', requireManager, (_req, res) => {
  res.json({ ok: true })
})

router.get('/subjects', async (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ subjects: await listSubjects() })
})

router.post('/admin/subjects', requireManager, async (_req, res) => {
  res.json({ subjects: await listSubjects(true) })
})

router.post('/admin/subjects/create', requireManager, async (req, res) => {
  const { name, id } = req.body
  const cleanName = typeof name === 'string' ? name.trim() : ''
  if (!cleanName || cleanName.length > 80 || (id !== undefined && (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,95}$/.test(id)))) {
    return res.status(400).json({ error: 'Укажите название предмета до 80 символов' })
  }
  const subjectId = await createSubject(cleanName, id)
  if (!subjectId) return res.status(409).json({ error: 'Такой предмет уже есть в каталоге. Удалённый предмет можно восстановить' })
  res.status(201).json({ subjectId, subjects: await listSubjects(true) })
})

router.post('/admin/subjects/archive', requireManager, async (req, res) => {
  const { id, archived } = req.body
  if (typeof id !== 'string' || typeof archived !== 'boolean') return res.status(400).json({ error: 'Некорректный предмет' })
  if (!await setSubjectArchived(id, archived)) return res.status(404).json({ error: 'Предмет не найден' })
  res.json({ subjects: await listSubjects(true) })
})

router.post('/admin/analytics', requireManager, async (req, res) => {
  const { days = 30 } = req.body
  if (![7, 30, 90].includes(days)) return res.status(400).json({ error: 'Неизвестный период' })
  res.json(await getAnalytics(days))
})

router.post('/admin/reports', requireManager, async (req, res) => {
  const { before = null, kind = null } = req.body
  if (kind !== null && !['bug', 'question', 'payment'].includes(kind)) return res.status(400).json({ error: 'Неизвестный тип обращения' })
  if (before !== null && (!Number.isSafeInteger(before) || before < 1)) return res.status(400).json({ error: 'Некорректная страница обращений' })
  res.json(await listReports(before, kind))
})

router.post('/reports', requireTelegramAuth, async (req, res) => {
  const { kind, message, context } = req.body
  if (!['bug', 'question'].includes(kind) || typeof message !== 'string' || message.length > 1500 ||
      (kind === 'bug' && !message.trim())) {
    return res.status(400).json({ error: 'Проверь описание проблемы' })
  }
  let details = null
  if (kind === 'question') {
    const { source, subjectId, itemId, itemTitle, questionId, question } = context ?? {}
    if (!['lesson', 'test', 'flashcard'].includes(source) || typeof itemId !== 'string' || typeof questionId !== 'string') {
      return res.status(400).json({ error: 'Не удалось определить вопрос' })
    }
    details = { source, itemId: itemId.slice(0, 200), questionId: questionId.slice(0, 200) }
    if (typeof subjectId === 'string') details.subjectId = subjectId.slice(0, 100)
    if (typeof itemTitle === 'string') details.itemTitle = itemTitle.slice(0, 200)
    if (typeof question === 'string') details.question = question.slice(0, 600)
  }
  await saveReport(String(req.telegramUser.id), { kind, message: message.trim(), context: details })
  res.status(201).json({ ok: true })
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
    if (typeof req.body.donationSupported === 'boolean') fields.donationSupported = req.body.donationSupported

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
router.get('/courses/:subject/versions', async (req, res) => {
  const versions = await getContentVersions(req.params.subject)
  if (!versions) return res.sendStatus(404)
  res.set('Cache-Control', 'no-cache').json(versions)
})

router.get('/courses/:subject/:kind', async (req, res, next) => {
  try {
    const { subject, kind } = req.params
    const content = await getContent(subject, kind)
    if (!content) return res.status(404).json({ error: 'Контент не найден' })
    const version = content.version ?? content.transfer?.version ?? content.updatedAt ?? 'empty'
    if (req.query.v && req.query.v !== version) return res.status(409).set('Cache-Control', 'no-store').end()
    res.set('Cache-Control', req.query.v ? 'public, max-age=31536000, s-maxage=31536000, immutable' : 'public, max-age=60, stale-while-revalidate=300')
    res.json(content)
  } catch (err) {
    next(err)
  }
})

router.get('/courses/:subject/:kind/parts/:version/:page', async (req, res, next) => {
  try {
    const { subject, kind, version, page } = req.params
    const bytes = await getContentPage(subject, kind, version, /^\d+$/.test(page) ? Number(page) : NaN)
    if (!bytes) return res.status(404).json({ error: 'Часть опубликованного контента не найдена' })
    res.set('Cache-Control', 'public, max-age=3600, immutable')
    res.type('application/octet-stream').send(bytes)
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
router.post('/admin/content/upload/start', requireManager, async (req, res) => {
  res.json(await beginContentUpload(req.body.email, req.body))
})

router.post('/admin/content/upload/chunk', requireManager, async (req, res) => {
  res.json(await writeContentPart(req.body.email, req.body))
})

router.post('/admin/content/upload/finish', requireManager, async (req, res) => {
  res.json(await publishContentUpload(req.body.email, req.body.uploadId))
})

// Профиль текущего пользователя (если уже регистрировался раньше) — фронтенд
// вызывает это при старте приложения, чтобы понять, нужен ли онбординг
router.post('/auth/me', requireTelegramAuth, async (req, res, next) => {
  try {
    const id = String(req.telegramUser.id)
    await Promise.all([updateStreak(id), recordVisit(id)])
    const [profile, catalog] = await Promise.all([getUser(id), readSetting('achievements')])
    res.json({ exists: Boolean(profile), profile, achievementCatalog: catalog.value })
  } catch (err) {
    next(err)
  }
})

router.post('/tour/dismiss', requireTelegramAuth, async (req, res) => {
  const { steps } = req.body
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > tourSteps.size || !steps.every((step) => tourSteps.has(step))) {
    return res.status(400).json({ error: 'Некорректный этап обучения' })
  }
  await dismissTourSteps(String(req.telegramUser.id), [...new Set(steps)])
  res.json({ ok: true })
})

router.post('/streak/acknowledge', requireTelegramAuth, async (req, res) => {
  const { eventId } = req.body
  if (typeof eventId !== 'string' || !/^(?:lost|frozen):\d{4}-\d{2}-\d{2}$/.test(eventId)) {
    return res.status(400).json({ error: 'Некорректное событие стрика' })
  }
  await acknowledgeStreakEvent(String(req.telegramUser.id), eventId)
  res.json({ ok: true })
})

router.post('/streak/purchase-freeze', requireTelegramAuth, async (req, res) => {
  const { purchaseId } = req.body
  if (typeof purchaseId !== 'string' || !/^[a-f0-9-]{36}$/i.test(purchaseId)) {
    return res.status(400).json({ error: 'Некорректный номер покупки' })
  }
  const id = String(req.telegramUser.id)
  await updateStreak(id)
  const profile = await purchaseFreeze(id, purchaseId, freezeCost)
  if (!profile) return res.status(409).json({ error: 'Недостаточно кристаллов' })
  res.json({ profile })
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
    const active = new Set((await listSubjects()).map(({ id }) => id))
    if (!subjects.every((id) => active.has(id))) {
      return res.status(400).json({ error: 'Выбранный предмет больше недоступен' })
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
router.post('/users/progress', requireTelegramAuth, async (req, res) => {
  const status = await applyProgress(String(req.telegramUser.id), req.telegramUser.username, req.body)
  res.status(status).json({ ok: status === 200 })
})

router.post('/users/sync', requireTelegramAuth, async (req, res, next) => {
  try {
    const tgUser = req.telegramUser
    const existing = await getUser(String(tgUser.id))
    if (!existing) {
      return res.status(404).json({ error: 'Пользователь ещё не зарегистрирован — сначала пройдите онбординг' })
    }

    const {
      name, avatarId, subject, selectedSubjects, onboardedSubjects, goal,
      minutesPerDay, lessonsPerWeek, lessonsPerDay, points, gems,
      lastActiveDate, testsUnlocked, completedLessons, achievementsUnlocked,
      unlockedAvatars, ownedBoosters, lessonAccuracy,
      bestFlashcardFlipByTopic, bestFlashcardMatchByTopic, bestTestScoreByTest,
    } = req.body

    const activityDate = typeof lastActiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(lastActiveDate)
      && new Date(lastActiveDate).toJSON()?.slice(0, 10) === lastActiveDate ? lastActiveDate : null
    await updateStreak(String(tgUser.id), activityDate)
    const profile = await upsertUser(String(tgUser.id), {
      telegramUsername: tgUser.username || null,
      name, avatarId, subject, selectedSubjects, onboardedSubjects, goal,
      minutesPerDay, lessonsPerWeek, lessonsPerDay, points, gems,
      testsUnlocked, completedLessons, achievementsUnlocked,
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
