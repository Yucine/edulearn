import { Router } from 'express'
import { getUser, upsertUser, getLeagueRoster, getAllUsers } from './db.js'
import { requireTelegramAuth } from './telegramAuth.js'
import { verifyManager } from './managers.js'
import { getContent, saveContent } from './content.js'

export const router = Router()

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
      lastActiveDate, completedLessons, achievementsUnlocked, subscription,
      unlockedAvatars, ownedBoosters, lessonAccuracy,
      bestFlashcardFlipByTopic, bestFlashcardMatchByTopic, bestTestScoreByTest,
    } = req.body

    const profile = await upsertUser(String(tgUser.id), {
      telegramUsername: tgUser.username || null,
      name, avatarId, subject, selectedSubjects, onboardedSubjects, goal,
      minutesPerDay, lessonsPerWeek, lessonsPerDay, points, gems, streak, freezes,
      lastActiveDate, completedLessons, achievementsUnlocked, subscription,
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
