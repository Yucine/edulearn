import { progressChanges } from '../utils/progressChanges.js'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import shopData from '../data/shop.json'
import achievementsData from '../data/achievements.json'
import defaultSubjects from '../data/subjects.json'
import { getAllAchievements } from '../utils/allAchievements'
import { getCourseStructure } from '../utils/course'
import { hasUnlockedTests } from '../utils/featureUnlocks'
import { getTests } from '../data/tests'
import { todayKey, mondayOfWeek, calcWeeklyPlan, calcGradeGoalPlan, calcExamGoalPlan } from '../utils/dates'
import { recordStreakActivity, settleStreak } from '../utils/streak'
import { api } from '../utils/api'
import { ENERGY_MAX, ENERGY_REGEN_HOURS, DONATION_PROMPT_EVERY_N_LESSONS, getSubscriptionForSubject, normalizeSubscriptionTier } from '../utils/subscription'

// -----------------------------------------------------------------------
// Это единственная "база данных" MVP: всё состояние пользователя хранится
// здесь и persist-ится в localStorage под ключом "eduquest-db".
// В боевой версии этот слой заменяется на запросы к реальному backend/DB —
// структура полей специально сделана "табличной", чтобы её было легко
// перенести в реальные таблицы (users, progress, transactions...).
// -----------------------------------------------------------------------

const DEFAULT_AVATAR = 'av-fox'
let progressBaseline
let progressQueue = Promise.resolve()

function queueProgress(action) {
  const pending = progressQueue.then(action)
  progressQueue = pending.catch(() => {})
  return pending
}

const initialUser = {
  name: '',
  telegramId: null, // id пользователя Telegram — привязка аккаунта
  telegramUsername: null,
  subject: null, // 'physics' | 'math' | ... — активный предмет, который сейчас просматривается
  primarySubject: null, // предмет, выбранный первым при онбординге
  selectedSubjects: [], // все предметы, выбранные при онбординге (мультивыбор)
  onboardedSubjects: [], // предметы, для которых пройден онбординг (цель+план) — при первом выборе
  // любого другого предмета показывается короткая версия онбординга заново
  goal: null, // 'gaps' | 'exam' | 'grades'
  minutesPerDay: 15,
  lessonsPerWeek: 21,
  lessonsPerDay: 5,
  lessonsDoneToday: 0,
  dayKey: todayKey(),

  points: 0, // XP — рейтинг
  gems: 20, // кристаллы — валюта (стартовый бонус)
  streak: 0,
  freezes: 2,
  lastActiveDate: null, // YYYY-MM-DD
  streakCheckedThrough: null,
  streakEvent: null,
  seenStreakEventId: null,
  weekStart: mondayOfWeek(), // для сброса недельной цели
  lessonsDoneThisWeek: 0,

  avatarId: DEFAULT_AVATAR,
  unlockedAvatars: [DEFAULT_AVATAR, 'av-cat'],
  ownedBoosters: {}, // { 'sh-turbo': 2, ... }
  turboActiveUntil: null,

  subscription: 'free', // legacy fallback; актуальный тариф хранится по предметам
  subjectSubscriptions: {}, // { physics: { tier: 'fan', expiresAt: '2026-12-31' } }
  donationSupported: false, // менеджер подтвердил поддержку проекта
  lessonsSinceLastAd: 0, // legacy поле для совместимости со старыми сохранениями
  lessonsSinceLastSocialPrompt: 0,
  energy: 5, // на бесплатном тарифе тратится по 1 на урок, максимум ENERGY_MAX
  lastEnergyRegenAt: new Date().toISOString(),

  testsUnlocked: false,
  completedLessons: [], // [lessonId]
  lessonAccuracy: {}, // { [lessonId]: процент правильных ответов с первой попытки (лучшая попытка) }
  bestFlashcardFlipByTopic: {}, // { [topicId]: { known, total, date } }
  bestFlashcardMatchByTopic: {}, // { [topicId]: { correct, errors, timeMs, date } }
  bestTestScoreByTest: {}, // { [testId]: { correct, total, date } }

  achievementsUnlocked: [], // [achievementId]
  tourDismissed: [],
  tourVisited: { profile: false, materials: false, leaderboard: false, tests: false, shopTabOpened: false, remindersPrompted: false, leaderboardInvitePrompted: false }, // одноразовые этапы обучения
  leagueDelta: null, // 'up' | 'down' | null — для отображения плашки в личном кабинете
}

export const useAppStore = create(
  persist(
    (set, get) => ({
      progressOutbox: [],
      onboardingDone: false,
      tourDone: false,
      tourStep: 0,
      user: initialUser,
      subjects: defaultSubjects,
      achievementCatalog: achievementsData,
      lastLessonResult: null, // временный объект для передачи результата в модалку
      sectionCompleteNotice: null, // временный объект — раздел только что закрыт целиком, предложить пройти тест
      newAchievement: null, // временный объект — только что открытое достижение (для уведомления)
      activeGameSession: null, // 'cards' | 'test' | null — идёт ли прямо сейчас "живая" сессия
      // с прогрессом, который будет потерян при выходе (не сохраняется между перезагрузками)
      setActiveGameSession: (kind) => set({ activeGameSession: kind }),

      markTourVisited: (key) =>
        set((state) => ({ user: { ...state.user, tourVisited: { ...state.user.tourVisited, [key]: true } } })),

      dismissTourStep: (key) => {
        const { user } = get()
        if (user.tourDismissed.includes(key)) return
        set({ user: { ...user, tourDismissed: [...user.tourDismissed, key] } })
        if (user.telegramId) void api.dismissTourSteps([key])
      },

      clearActiveGameSession: () => set({ activeGameSession: null }),

      pendingNavTarget: null, // маршрут, на который пользователь пытался перейти во время активной сессии
      requestNavigation: (to) => set({ pendingNavTarget: to }),
      cancelNavigation: () => set({ pendingNavTarget: null }),

      materialsResetSignal: 0, // увеличивается при повторном клике на вкладку "Материалы" —
      // сигнал странице сбросить внутреннее состояние (вернуться к списку)
      triggerMaterialsReset: () => set((state) => ({ materialsResetSignal: state.materialsResetSignal + 1 })),

      // ---------------- ОНБОРДИНГ ----------------
      completeTour: () => set({ tourDone: true }),
      advanceTour: () => set((state) => ({ tourStep: state.tourStep + 1 })),

      completeOnboarding: ({ name, subjects, goal, minutesPerDay, currentGrade, desiredGrade, expectedScore, startingScore, telegramId, telegramUsername }) => {
        let plan
        if (goal === 'grades') {
          plan = calcGradeGoalPlan(currentGrade, desiredGrade)
        } else if (goal === 'exam') {
          plan = calcExamGoalPlan(startingScore, expectedScore)
        } else {
          plan = calcWeeklyPlan(minutesPerDay || 15)
        }
        set((state) => ({
          onboardingDone: true,
          user: {
            ...state.user,
            name,
            telegramId: telegramId ?? state.user.telegramId,
            telegramUsername: telegramUsername ?? state.user.telegramUsername,
            subject: subjects[0],
            primarySubject: subjects[0],
            selectedSubjects: subjects,
            onboardedSubjects: [subjects[0]],
            goal,
            minutesPerDay: minutesPerDay || state.user.minutesPerDay,
            lessonsPerWeek: Math.max(5, Math.min(20, Number(plan.lessonsPerDay) || 5)) * 7,
            lessonsPerDay: Math.max(5, Math.min(20, Number(plan.lessonsPerDay) || 5)),
          },
        }))
        // Регистрируем аккаунт в общей базе — привязан к telegram-аккаунту,
        // а не к этому браузеру/устройству. Не блокируем UI ожиданием ответа:
        // если бэкенд не настроен или недоступен, приложение просто
        // продолжает работать локально (см. src/utils/api.js)
        progressBaseline = get().user
        queueProgress(() => api.registerOnboarding({
          name, subjects, goal,
          minutesPerDay: minutesPerDay || 15,
          lessonsPerWeek: Math.max(5, Math.min(20, Number(plan.lessonsPerDay) || 5)) * 7,
          lessonsPerDay: Math.max(5, Math.min(20, Number(plan.lessonsPerDay) || 5)),
        }))
      },

      // Короткая версия онбординга при первом переключении на НОВЫЙ предмет —
      // только цель и план, без имени и приветствия (см. SubjectOnboardingModal)
      completeSubjectOnboarding: (subjectId, { goal, minutesPerDay, lessonsPerWeek, lessonsPerDay }) => {
        if (!get().subjects.some(({ id }) => id === subjectId)) return
        set((state) => ({
          user: {
            ...state.user,
            subject: subjectId,
            onboardedSubjects: state.user.onboardedSubjects.includes(subjectId)
              ? state.user.onboardedSubjects
              : [...state.user.onboardedSubjects, subjectId],
            selectedSubjects: state.user.selectedSubjects.includes(subjectId)
              ? state.user.selectedSubjects
              : [...state.user.selectedSubjects, subjectId],
            goal,
            minutesPerDay: minutesPerDay || state.user.minutesPerDay,
            lessonsPerWeek,
            lessonsPerDay,
          },
        }))
        get().syncToServer()
      },

      // Отправляет текущий прогресс в общую базу (если бэкенд настроен).
      // Вызывается после уроков, тестов, карточек и открытия достижений —
      // не блокирует UI, ошибки сети просто логируются и игнорируются
      syncToServer: () => {
        const { user } = get()
        if (!user.telegramId || !progressBaseline || user.telegramId !== progressBaseline.telegramId) return
        const change = progressChanges(progressBaseline, user)
        progressBaseline = user
        if (Object.keys(change).length) {
          const event = { owner: String(user.telegramId), id: crypto.randomUUID(), change }
          set(state => ({ progressOutbox: [...state.progressOutbox, event] }))
        }
        return get().flushProgress(user.telegramId)
      },

      flushProgress: (id) => queueProgress(async () => {
        const owner = String(id)
        for (;;) {
          const event = get().progressOutbox.find(entry => entry.owner === owner)
          if (!event) return true
          const response = await api.sendProgress(event)
          if (!response?.ok) return false
          set(state => ({ progressOutbox: state.progressOutbox.filter(entry => entry.id !== event.id) }))
        }
      }),

      // ---------------- ЗАГРУЗКА ПРОФИЛЯ С СЕРВЕРА (кросс-девайс) ----------------
      // Вызывается один раз при старте приложения (см. App.jsx), если
      // сервер подтвердил, что для этого telegram-аккаунта уже есть
      // профиль в общей базе — тогда онбординг не проходится заново,
      // а локальное состояние подтягивается из базы (тот же аккаунт,
      // открытый с любого устройства, продолжает с того же места)
      hydrateFromServer: (profile) => {
        const { user } = get()
        const sameUser = String(profile.telegramId) === String(user.telegramId)
        const dismissedOnServer = profile.tourDismissed ?? []
        const pending = sameUser ? user.tourDismissed.filter((key) => !dismissedOnServer.includes(key)) : []
        if (pending.length) void api.dismissTourSteps(pending)
        set((state) => ({
          onboardingDone: true,
          user: {
            ...state.user,
            telegramId: profile.telegramId ?? state.user.telegramId,
            telegramUsername: profile.telegramUsername ?? state.user.telegramUsername,
            name: profile.name ?? state.user.name,
            avatarId: profile.avatarId ?? state.user.avatarId,
            subject: profile.subject ?? state.user.subject,
            primarySubject: profile.primarySubject ?? state.user.primarySubject,
            selectedSubjects: profile.selectedSubjects?.length ? profile.selectedSubjects : state.user.selectedSubjects,
            onboardedSubjects: profile.onboardedSubjects?.length ? profile.onboardedSubjects : state.user.onboardedSubjects,
            goal: profile.goal ?? state.user.goal,
            minutesPerDay: profile.minutesPerDay ?? state.user.minutesPerDay,
            lessonsPerWeek: profile.lessonsPerWeek ?? state.user.lessonsPerWeek,
            lessonsPerDay: profile.lessonsPerDay ?? state.user.lessonsPerDay,
            points: profile.points ?? state.user.points,
            gems: profile.gems ?? state.user.gems,
            streak: profile.streak ?? state.user.streak,
            freezes: profile.freezes ?? state.user.freezes,
            lastActiveDate: profile.lastActiveDate,
            streakCheckedThrough: profile.streakCheckedThrough ?? null,
            streakEvent: profile.streakEvent ?? null,
            seenStreakEventId: String(profile.telegramId) === String(state.user.telegramId) ? state.user.seenStreakEventId : null,
            testsUnlocked: Boolean(profile.testsUnlocked || (sameUser && state.user.testsUnlocked)),
            completedLessons: profile.completedLessons ?? state.user.completedLessons,
            achievementsUnlocked: profile.achievementsUnlocked ?? state.user.achievementsUnlocked,
            tourDismissed: [...dismissedOnServer, ...pending],
            subscription: normalizeSubscriptionTier(profile.subscription ?? state.user.subscription),
            subjectSubscriptions: profile.subjectSubscriptions ?? state.user.subjectSubscriptions,
            donationSupported: Boolean(profile.donationSupported ?? state.user.donationSupported),
            unlockedAvatars: profile.unlockedAvatars?.length ? profile.unlockedAvatars : state.user.unlockedAvatars,
            ownedBoosters: profile.ownedBoosters ?? state.user.ownedBoosters,
            lessonAccuracy: profile.lessonAccuracy ?? state.user.lessonAccuracy,
            bestFlashcardFlipByTopic: profile.bestFlashcardFlipByTopic ?? state.user.bestFlashcardFlipByTopic,
            bestFlashcardMatchByTopic: profile.bestFlashcardMatchByTopic ?? state.user.bestFlashcardMatchByTopic,
            bestTestScoreByTest: profile.bestTestScoreByTest ?? state.user.bestTestScoreByTest,
          },
        }))
        progressBaseline = { ...get().user, testsUnlocked: Boolean(profile.testsUnlocked) }
        if (sameUser && user.testsUnlocked && !profile.testsUnlocked) get().syncToServer()
      },

      // ---------------- СТРИК ----------------
      checkStreakOnLoad: () => {
        set(({ user }) => ({ user: settleStreak(user) }))
      },

      markStreakEventSeen: (id) => {
        set(({ user }) => ({ user: {
          ...user,
          seenStreakEventId: id,
          streakEvent: user.streakEvent?.id === id ? null : user.streakEvent,
        } }))
        void api.acknowledgeStreakEvent(id)
      },

      // Регистрирует любую засчитываемую активность (урок/карточки) — двигает стрик
      registerActivity: () => {
        set(({ user }) => ({ user: recordStreakActivity(user) }))
      },

      // ---------------- ДНЕВНАЯ ЦЕЛЬ ----------------
      ensureDayIsFresh: () => {
        const today = todayKey()
        set((state) => {
          if (state.user.dayKey === today) return state
          return { user: { ...state.user, dayKey: today, lessonsDoneToday: 0 } }
        })
      },

      // ---------------- НЕДЕЛЬНАЯ ЦЕЛЬ ----------------
      ensureWeekIsFresh: () => {
        const monday = mondayOfWeek()
        set((state) => {
          if (state.user.weekStart === monday) return state
          return {
            user: { ...state.user, weekStart: monday, lessonsDoneThisWeek: 0, leagueDelta: null },
          }
        })
      },

      // ---------------- ПРЕДМЕТ ----------------
      setSubjectCatalog: (subjects) => set((state) => {
        const { user } = state
        const subject = subjects.some(({ id }) => id === user.subject)
          ? user.subject
          : subjects.find(({ id }) => user.onboardedSubjects.includes(id))?.id ?? null
        const sameCatalog = subjects.length === state.subjects.length && subjects.every(({ id, name, icon, color }, index) => {
          const previous = state.subjects[index]
          return id === previous.id && name === previous.name && icon === previous.icon && color === previous.color
        })
        if (sameCatalog && subject === user.subject) return state
        return { subjects: sameCatalog ? state.subjects : subjects, user: subject === user.subject ? user : { ...user, subject } }
      }),

      setSubject: (subjectId) => {
        if (get().subjects.some(({ id }) => id === subjectId)) {
          set((state) => ({ user: { ...state.user, subject: subjectId } }))
          get().syncToServer()
        }
      },

      // ---------------- УРОКИ ----------------
      rememberTestAccess: () => {
        const { user } = get()
        if (user.testsUnlocked || !hasUnlockedTests(user)) return
        set({ user: { ...user, testsUnlocked: true } })
        get().syncToServer()
      },

      completeLesson: (lesson, { mistakes = 0, correctFirstTry = 0, totalTasks = 0 } = {}, subjectId) => {
        const { registerActivity } = get()
        const alreadyDone = get().user.completedLessons.includes(lesson.id)
        // Чем меньше ошибок — тем больше итоговых очков (влияет на позицию в лиге)
        const accuracyBonus = mistakes === 0 ? 5 : mistakes <= 2 ? 0 : -3
        const earnedPoints = Math.max(5, lesson.points + accuracyBonus)
        const earnedGems = lesson.type === 'final' ? 8 : 4
        const accuracy = totalTasks > 0 ? Math.round((correctFirstTry / totalTasks) * 100) : 100

        const wasFirstToday = get().user.lastActiveDate !== todayKey()
        registerActivity()
        const newStreak = get().user.streak
        const completedBefore = get().user.completedLessons

        // Если этим уроком закрывается ВЕСЬ раздел целиком (все уроки во
        // всех темах раздела теперь пройдены, а до этого урока — ещё нет),
        // предложим пройти тест по разделу, если для него есть подходящий
        // тест (см. sectionIds в src/data/tests/*.json)
        let sectionCompleteNotice = null
        if (!alreadyDone && lesson.sectionId && subjectId) {
          const course = getCourseStructure(subjectId)
          const section = course.sections.find((s) => s.id === lesson.sectionId)
          if (section) {
            const sectionLessonIds = section.topics.flatMap((t) => t.lessons.map((l) => l.id))
            const wasClosedBefore = sectionLessonIds.every((id) => completedBefore.includes(id))
            const nowCompleted = [...completedBefore, lesson.id]
            const isClosedNow = sectionLessonIds.every((id) => nowCompleted.includes(id))
            if (!wasClosedBefore && isClosedNow) {
              const testsData = getTests(subjectId)
              const matchingTest = testsData.tests.find((t) => (t.sectionIds || []).includes(section.id))
              sectionCompleteNotice = {
                sectionId: section.id,
                sectionTitle: section.title,
                sectionIcon: section.icon,
                testId: matchingTest?.id || null,
              }
            }
          }
        }

        const completedLessons = alreadyDone ? completedBefore : [...completedBefore, lesson.id]
        set((state) => ({
          user: {
            ...state.user,
            points: state.user.points + earnedPoints,
            gems: state.user.gems + earnedGems,
            completedLessons,
            testsUnlocked: hasUnlockedTests({ ...state.user, completedLessons }),
            lessonAccuracy: {
              ...state.user.lessonAccuracy,
              [lesson.id]: Math.max(accuracy, state.user.lessonAccuracy[lesson.id] || 0),
            },
            lessonsDoneThisWeek: alreadyDone
              ? state.user.lessonsDoneThisWeek
              : state.user.lessonsDoneThisWeek + 1,
            lessonsDoneToday: alreadyDone
              ? state.user.lessonsDoneToday
              : state.user.lessonsDoneToday + 1,
          },
          lastLessonResult: {
            lessonId: lesson.id,
            earnedPoints,
            earnedGems,
            mistakes,
            accuracy,
            wasFirstToday,
            newStreak,
          },
          sectionCompleteNotice,
        }))

        get().checkAchievements()
        get().syncToServer()
      },

      clearLessonResult: () => set({ lastLessonResult: null }),
      clearSectionCompleteNotice: () => set({ sectionCompleteNotice: null }),

      // ---------------- КАРТОЧКИ ----------------
      // Кристаллы начисляются, только если ученик побил свой предыдущий
      // рекорд (или это первая попытка) — так очки нельзя "фармить"
      // повторным прохождением одного и того же набора карточек. Рекорд
      // считается отдельно для каждого раздела (topicId)
      submitFlashcardFlipResult: (topicId, { known, total }) => {
        const byTopic = get().user.bestFlashcardFlipByTopic
        const prev = byTopic[topicId] || null
        const isFirstEver = !prev
        const isPerfect = known === total
        const isImprovement = isFirstEver || known > prev.known
        const earnedGems = isImprovement ? (isFirstEver ? 3 : 3 + (known - prev.known)) : 0

        set((state) => ({
          user: {
            ...state.user,
            gems: state.user.gems + earnedGems,
            bestFlashcardFlipByTopic: isImprovement
              ? { ...state.user.bestFlashcardFlipByTopic, [topicId]: { known, total, date: todayKey() } }
              : state.user.bestFlashcardFlipByTopic,
            points: isImprovement ? state.user.points + Math.max(0, known - (prev?.known ?? 0)) : state.user.points,
          },
        }))
        get().registerActivity()
        get().checkAchievements()
        get().syncToServer()
        return { earnedGems, isImprovement, isPerfect }
      },

      submitFlashcardMatchResult: (topicId, { correct, errors, timeMs }) => {
        const byTopic = get().user.bestFlashcardMatchByTopic
        const prev = byTopic[topicId] || null
        const isFirstEver = !prev
        const isPerfect = errors === 0 && correct >= 20
        const isImprovement = isFirstEver || correct > prev.correct || (correct === prev.correct && errors < prev.errors)
        const earnedGems = isImprovement ? (isFirstEver ? 5 : 5 + Math.max(0, correct - prev.correct)) : 0

        set((state) => ({
          user: {
            ...state.user,
            gems: state.user.gems + earnedGems,
            bestFlashcardMatchByTopic: isImprovement
              ? { ...state.user.bestFlashcardMatchByTopic, [topicId]: { correct, errors, timeMs, date: todayKey() } }
              : state.user.bestFlashcardMatchByTopic,
            points: isImprovement ? state.user.points + Math.max(0, correct - (prev?.correct ?? 0)) : state.user.points,
          },
        }))
        get().registerActivity()
        get().checkAchievements()
        get().syncToServer()
        return { earnedGems, isImprovement, isPerfect }
      },

      // ---------------- ТЕСТЫ ----------------
      // Как и с карточками — кристаллы только за улучшение личного рекорда
      // по конкретному пробному тесту
      submitTestResult: (testId, { correct, total }) => {
        const byTest = get().user.bestTestScoreByTest
        const prev = byTest[testId] || null
        const isFirstEver = !prev
        const isPerfect = total > 0 && correct === total
        const isImprovement = isFirstEver || correct > prev.correct
        const earnedGems = isImprovement ? (isFirstEver ? 6 : 6 + (correct - prev.correct)) : 0

        set((state) => ({
          user: {
            ...state.user,
            gems: state.user.gems + earnedGems,
            bestTestScoreByTest: isImprovement
              ? { ...state.user.bestTestScoreByTest, [testId]: { correct, total, date: todayKey() } }
              : state.user.bestTestScoreByTest,
            points: isImprovement ? state.user.points + Math.max(0, correct - (prev?.correct ?? 0)) * 2 : state.user.points,
          },
        }))
        get().registerActivity()
        get().checkAchievements()
        get().syncToServer()
        return { earnedGems, isImprovement, isPerfect }
      },

      // ---------------- МАГАЗИН ----------------
      buyBooster: async (itemId) => {
        const item = shopData.boosters.find((b) => b.id === itemId)
        if (!item) return { ok: false, reason: 'not_found' }
        const { gems } = get().user
        if (gems < item.price) return { ok: false, reason: 'not_enough_gems' }
        if (item.type === 'freeze' && get().user.telegramId) {
          const purchaseId = globalThis.crypto?.randomUUID?.()
          if (!purchaseId) return { ok: false, reason: 'unavailable' }
          get().syncToServer()
          return queueProgress(async () => {
            const result = await api.purchaseFreeze(purchaseId) ?? await api.purchaseFreeze(purchaseId)
            if (!result?.profile) return { ok: false, reason: 'unavailable' }
            const { profile } = result
            if (progressBaseline) progressBaseline = { ...progressBaseline, gems: progressBaseline.gems - item.price }
            set(({ user }) => ({
              user: {
                ...user,
                gems: Math.max(0, user.gems - item.price),
                streak: profile.streak,
                freezes: profile.freezes,
                lastActiveDate: profile.lastActiveDate,
                streakCheckedThrough: profile.streakCheckedThrough,
                streakEvent: profile.streakEvent,
              },
            }))
            return { ok: true }
          })
        }
        set((state) => {
          if (item.type === 'freeze') {
            return { user: { ...state.user, gems: state.user.gems - item.price, freezes: state.user.freezes + 1 } }
          }
          if (itemId === 'sh-turbo') {
            const now = Date.now()
            const start = Math.max(now, Number(state.user.turboActiveUntil || 0))
            return { user: { ...state.user, gems: state.user.gems - item.price, turboActiveUntil: start + 30 * 60 * 1000 } }
          }
          const owned = { ...state.user.ownedBoosters }
          owned[itemId] = (owned[itemId] || 0) + 1
          return { user: { ...state.user, gems: state.user.gems - item.price, ownedBoosters: owned } }
        })
        get().syncToServer()
        return { ok: true }
      },

      consumeBooster: (itemId) => {
        const count = Number(get().user.ownedBoosters?.[itemId] || 0)
        if (count <= 0) return false
        set((state) => ({ user: { ...state.user, ownedBoosters: { ...state.user.ownedBoosters, [itemId]: Math.max(0, Number(state.user.ownedBoosters?.[itemId] || 0) - 1) } } }))
        get().syncToServer()
        return true
      },

      buyAvatar: (avatarId) => {
        const avatar = shopData.avatars.find((a) => a.id === avatarId)
        if (!avatar) return { ok: false }
        const { gems, unlockedAvatars } = get().user
        if (unlockedAvatars.includes(avatarId)) {
          set((state) => ({
            user: {
              ...state.user,
              avatarId,
              tourVisited: avatarId === 'av-cat' ? { ...state.user.tourVisited, catAvatarPicked: true } : state.user.tourVisited,
            },
          }))
          get().syncToServer()
          return { ok: true }
        }
        if (gems < avatar.price) return { ok: false, reason: 'not_enough_gems' }
        set((state) => ({
          user: {
            ...state.user,
            gems: state.user.gems - avatar.price,
            unlockedAvatars: [...state.user.unlockedAvatars, avatarId],
            avatarId,
            tourVisited: avatarId === 'av-cat' ? { ...state.user.tourVisited, catAvatarPicked: true } : state.user.tourVisited,
          },
        }))
        get().syncToServer()
        return { ok: true }
      },

      // Одноразовый флаг tourVisited.catAvatarPicked (а не сравнение с
      // текущим avatarId) — так гид не будет снова требовать вернуть именно
      // котика, если ученик позже выберет другую аватарку (это был баг)
      selectAvatar: (avatarId) => {
        set((state) => ({
          user: {
            ...state.user,
            avatarId,
            tourVisited: avatarId === 'av-cat' ? { ...state.user.tourVisited, catAvatarPicked: true } : state.user.tourVisited,
          },
        }))
        get().syncToServer()
      },

      // ---------------- ПОДПИСКА ----------------
      setSubscription: (tier, subjectId = get().user.subject) => {
        const normalized = normalizeSubscriptionTier(tier)
        set((state) => ({
          user: {
            ...state.user,
            subscription: normalized,
            subjectSubscriptions: subjectId
              ? { ...state.user.subjectSubscriptions, [subjectId]: { tier: normalized } }
              : state.user.subjectSubscriptions,
          },
        }))
        get().syncToServer()
      },

      // ---------------- ЭНЕРГИЯ (совместимость со старыми профилями) ----------------
      // Восстанавливает энергию по времени, прошедшему с последнего
      // пополнения — вызывается при каждом запуске приложения и перед
      // попыткой потратить энергию
      regenEnergy: () =>
        set((state) => {
          if (getSubscriptionForSubject(state.user) === 'fan') return {}
          const hoursPassed = (Date.now() - new Date(state.user.lastEnergyRegenAt).getTime()) / 3_600_000
          const regenerated = Math.floor(hoursPassed / ENERGY_REGEN_HOURS)
          if (regenerated <= 0 || state.user.energy >= ENERGY_MAX) return {}
          const newEnergy = Math.min(ENERGY_MAX, state.user.energy + regenerated)
          // Advance the regeneration anchor by the number of elapsed intervals.
          // Otherwise every later check would count the same hours again and
          // grant energy repeatedly. When full, start a fresh countdown only
          // after the next energy is spent.
          const nextAnchor = newEnergy >= ENERGY_MAX
            ? new Date().toISOString()
            : new Date(new Date(state.user.lastEnergyRegenAt).getTime() + regenerated * ENERGY_REGEN_HOURS * 3_600_000).toISOString()
          return {
            user: {
              ...state.user,
              energy: newEnergy,
              lastEnergyRegenAt: nextAnchor,
            },
          }
        }),

      // Все уроки доступны без ограничений.
      spendEnergy: () => true,

      // После нескольких уроков вместо рекламы показываем просьбу поддержать
      // проекту на Бусти. После подтверждённой поддержки предложение больше
      // не показывается.
      registerLessonForAds: () => {
        const { user } = get()
        // Напоминания о поддержке остаются добровольными; премиальных тарифов нет.

        const donationNext = (user.lessonsSinceLastAd || 0) + 1
        const shouldShowDonation = !user.donationSupported && donationNext >= DONATION_PROMPT_EVERY_N_LESSONS

        set((state) => ({
          user: {
            ...state.user,
            lessonsSinceLastAd: shouldShowDonation ? 0 : donationNext,
          },
        }))

        if (shouldShowDonation) return 'donation'
        return false
      },

      // ---------------- ДОСТИЖЕНИЯ ----------------
      checkAchievements: () => {
        const { user } = get()
        const unlocked = new Set(user.achievementsUnlocked)
        const newlyUnlocked = []

        const tests = Object.values(user.bestTestScoreByTest || {})
        const perfectTests = tests.filter((r) => r && r.total > 0 && r.correct === r.total).length
        const totals = {
          lessonsCompleted: user.completedLessons.length,
          streak: user.streak,
          points: user.points,
          gems: user.gems,
          perfectLessons: Object.values(user.lessonAccuracy || {}).filter((accuracy) => accuracy === 100).length,
          flashcardTopics: Object.values(user.bestFlashcardFlipByTopic || {}).filter((r) => r?.total > 0).length,
          matchTopics: Object.values(user.bestFlashcardMatchByTopic || {}).filter((r) => r?.correct > 0).length,
          testsCompleted: tests.filter((r) => r?.total > 0).length,
          perfectTests,
        }
        const conditionMap = {
          sectionCompleted: user.completedLessons.includes('les-um-final'),
          leagueUp: user.leagueDelta === 'up',
          perfectFlashcards: Object.values(user.bestFlashcardFlipByTopic || {}).some((r) => r && r.total > 0 && r.known === r.total),
          perfectMatching: Object.values(user.bestFlashcardMatchByTopic || {}).some((r) => r && r.errors === 0 && r.correct >= 20),
          perfectTest: perfectTests > 0,
        }
        const catalog = getAllAchievements(get().achievementCatalog)
        for (const ach of catalog.filter((item) => item.category === 'Общие')) {
          const [metric, threshold] = ach.condition.split('>=')
          const earned = threshold === undefined ? conditionMap[metric] === true : totals[metric] >= Number(threshold)
          if (!unlocked.has(ach.id) && earned) {
            unlocked.add(ach.id)
            newlyUnlocked.push(ach)
          }
        }

        // Достижения за карточки — отдельные для каждого раздела/темы
        for (const ach of catalog.filter((item) => item.category === 'Карточки')) {
          if (unlocked.has(ach.id)) continue
          const done =
            ach.kind === 'flip'
              ? (() => {
                  const r = user.bestFlashcardFlipByTopic[ach.topicId]
                  return r && r.total > 0 && r.known === r.total
                })()
              : (() => {
                  const r = user.bestFlashcardMatchByTopic[ach.topicId]
                  return r && r.errors === 0 && r.correct > 0
                })()
          if (done) {
            unlocked.add(ach.id)
            newlyUnlocked.push(ach)
          }
        }

        // Достижения за пробные тесты — отдельные для каждого теста
        for (const ach of catalog.filter((item) => item.category === 'Тесты')) {
          if (unlocked.has(ach.id)) continue
          const r = user.bestTestScoreByTest[ach.testId]
          if (r && r.total > 0 && r.correct === r.total) {
            unlocked.add(ach.id)
            newlyUnlocked.push(ach)
          }
        }

        if (newlyUnlocked.length > 0) {
          // Каждое достижение — небольшая награда: очки и кристаллы
          const ACHIEVEMENT_GEMS = 15
          const ACHIEVEMENT_POINTS = 10
          const bonusGems = newlyUnlocked.length * ACHIEVEMENT_GEMS
          const bonusPoints = newlyUnlocked.length * ACHIEVEMENT_POINTS
          set((state) => ({
            user: {
              ...state.user,
              achievementsUnlocked: Array.from(unlocked),
              gems: state.user.gems + bonusGems,
              points: state.user.points + bonusPoints,
            },
            // Показываем уведомление только для первого из новых достижений за раз —
            // этого достаточно, второе всплывёт при следующей проверке
            newAchievement: { ...newlyUnlocked[0], earnedGems: ACHIEVEMENT_GEMS, earnedPoints: ACHIEVEMENT_POINTS },
          }))
        }
      },

      clearNewAchievement: () => set({ newAchievement: null }),

      // ---------------- СБРОС (для демо) ----------------
      resetProgress: () => set({ onboardingDone: false, tourDone: false, tourStep: 0, user: initialUser, lastLessonResult: null, sectionCompleteNotice: null, newAchievement: null }),
    }),
    {
      name: 'eduquest-db',
      // activeGameSession — чисто временный флаг ("идёт игра прямо сейчас"),
      // его не нужно сохранять между перезагрузками страницы
      partialize: (state) => {
        const { activeGameSession: _a, pendingNavTarget: _p, materialsResetSignal: _m, ...rest } = state
        return rest
      },
      // Между версиями приложения в user появлялись новые поля (например,
      // bestTestScoreByTest). Без явного merge zustand просто ЗАМЕНЯЕТ user
      // целиком сохранённым объектом — и если он из старой версии, новых
      // полей в нём нет, а обращение к ним где-то в коде роняет весь экран
      // в белый. Поэтому докладываем новые поля поверх сохранённых
      merge: (persistedState, currentState) => {
        const persisted = persistedState || {}
        return {
          ...currentState,
          ...persisted,
          user: {
            ...currentState.user,
            ...(persisted.user || {}),
            // Сохраняем новые и старые флаги обучения вместе с дефолтами.
            // Иначе старое сохранение без remindersPrompted сбрасывало флаг,
            // и Квант повторно спрашивал время после каждого обновления.
            tourVisited: {
              ...currentState.user.tourVisited,
              ...((persisted.user && persisted.user.tourVisited) || {}),
            },
          },
        }
      },
    }
  )
)

progressBaseline = useAppStore.getState().user
