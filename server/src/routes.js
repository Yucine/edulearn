import { Router } from 'express'
import { getUser, upsertUser, getLeagueRoster, getAllUsers, registerReminderChat, setReminderEnabled, getReminderSettings, getDueReminderRecipients, markReminderSent } from './db.js'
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
  if (appUrl) buttons.push([{ text: 'Открыть EduQuest', web_app: { url: appUrl } }])
  buttons.push([{ text: 'Поддержать проект', url: donationUrl }])
  try {
    await registerReminderChat(message.from?.id || message.chat.id, message.chat.id)
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: message.chat.id, text: 'Привет! Добро пожаловать в EduQuest! Учись небольшими шагами, проходи уроки и отслеживай свой прогресс. Приложение работает бесплатно, а если хочешь помочь проекту развиваться — будем благодарны за поддержку.', reply_markup: { inline_keyboard: buttons } }),
    })
    if (!response.ok) console.error('Telegram welcome failed:', await response.text())
    return res.json({ ok: response.ok })
  } catch (error) {
    console.error('Telegram webhook error:', error)
    return res.status(502).json({ error: 'Telegram API unavailable' })
  }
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

// Профиль текущего пользователя (если уже регистрировался раньше) — фронтенд
// вызывает это при старте приложения, чтобы понять, нужен ли онбординг
// Настройки ежедневных напоминаний (время фиксировано: 18:00 по Москве).
router.post('/notifications/settings', requireTelegramAuth, async (req, res, next) => {
  try {
    if (typeof req.body.enabled !== 'boolean') {
      return res.json(await getReminderSettings(String(req.telegramUser.id)))
    }
    const enabled = req.body.enabled
    await setReminderEnabled(String(req.telegramUser.id), enabled)
    res.json({ enabled })
  } catch (err) {
    next(err)
  }
})

router.post('/auth/me', requireTelegramAuth, async (req, res, next) => {
  try {
    const telegramId = String(req.telegramUser.id)
    await registerReminderChat(telegramId, telegramId)
    const profile = await getUser(telegramId)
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
    await registerReminderChat(String(tgUser.id), String(tgUser.id))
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

// Ежедневная рассылка. Vercel Hobby запускает daily cron в пределах часа;
// расписание 15:00 UTC соответствует окну 18:00–18:59 МСК.
router.get('/cron/daily-reminders', async (req, res) => {
  const secret = process.env.CRON_SECRET
  if (!secret || req.get('authorization') !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  if (!process.env.TELEGRAM_BOT_TOKEN) {
    return res.status(503).json({ error: 'TELEGRAM_BOT_TOKEN is not configured' })
  }

  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date())
  const dateValues = Object.fromEntries(dateParts.map((part) => [part.type, part.value]))
  const dateKey = `${dateValues.year}-${dateValues.month}-${dateValues.day}`
  const recipients = await getDueReminderRecipients(dateKey)
  let sent = 0
  let failed = 0
  // Параллельные небольшие пачки сокращают время выполнения функции,
  // не создавая чрезмерного всплеска запросов к Telegram.
  for (let offset = 0; offset < recipients.length; offset += 15) {
    const batch = recipients.slice(offset, offset + 15)
    const results = await Promise.all(batch.map(async (recipient) => {
      try {
        const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            chat_id: recipient.chatId,
            text: `Привет, ${recipient.name}! 📚 Самое время уделить несколько минут учёбе. Загляни в Гамму и пройди сегодняшний урок!`,
            ...(process.env.WEB_APP_URL ? {
              reply_markup: { inline_keyboard: [[{ text: 'Перейти к урокам', web_app: { url: process.env.WEB_APP_URL } }]] },
            } : {}),
          }),
        })
        const data = await response.json().catch(() => ({}))
        if (response.ok && data.ok) {
          await markReminderSent(recipient.telegramId, dateKey)
          return true
        }
        console.error('Daily reminder failed for', recipient.telegramId, data.description || response.status)
        return false
      } catch (error) {
        console.error('Daily reminder error for', recipient.telegramId, error)
        return false
      }
    }))
    sent += results.filter(Boolean).length
    failed += results.length - results.filter(Boolean).length
  }
  return res.json({ ok: true, date: dateKey, total: recipients.length, sent, failed })
})

// Просто для проверки, что сервер жив (используется хостингом для healthcheck)
router.get('/health', (_req, res) => res.json({ ok: true }))
