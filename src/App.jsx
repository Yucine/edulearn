import { Suspense, lazy, useDeferredValue, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useAppStore } from './store/useAppStore'
import AppShell from './components/AppShell'
import Mascot from './components/Mascot'
import BottomNav from './components/BottomNav'
import { NAV_TABS } from './data/navTabs'
// Dashboard и Onboarding — то, что видит студент в первые секунды после
// открытия приложения, поэтому они остаются в основном бандле. Остальные
// страницы подгружаются отдельными чанками по требованию (React.lazy) —
// это не влияет на нагрузку на сервер напрямую, но при 1000+ одновременных
// студентов ощутимо сокращает объём JS, который отдаёт Vercel на каждую
// открытую сессию: /admin (с редактором контента) весит заметную часть
// бандла, а его не открывает НИ ОДИН студент
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
const Lesson = lazy(() => import('./pages/Lesson'))
const Materials = lazy(() => import('./pages/Materials'))
const Tests = lazy(() => import('./pages/Tests'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const Profile = lazy(() => import('./pages/Profile'))
const Admin = lazy(() => import('./pages/Admin'))
import AchievementOverlay from './components/AchievementOverlay'
import StreakEventOverlay from './components/StreakEventOverlay'
import TourGuide from './components/TourGuide'
import ConfirmExitModal from './components/ConfirmExitModal'
import { getTabLockInfo, hasUnlockedTests, progressSubjects } from './utils/featureUnlocks'
import { isTelegramMiniApp } from './utils/telegram'
import { api, getDevTelegramId } from './utils/api'
import { flushReminderPreferences } from './utils/reminderPreferences'
import { todayKey } from './utils/dates'
import { getCachedCourse, getCourseOutline, preloadMaterials, primeCourseCache } from './utils/courseCache'

function AppRoutes() {
  const onboardingDone = useAppStore((s) => s.onboardingDone)
  const user = useAppStore((s) => s.user)
  const [, setCourseVersion] = useState(0)
  const markStreakEventSeen = useAppStore((s) => s.markStreakEventSeen)
  const [streakNotice, setStreakNotice] = useState(null)
  const newAchievement = useAppStore((s) => s.newAchievement)
  const clearNewAchievement = useAppStore((s) => s.clearNewAchievement)
  const lastLessonResult = useAppStore((s) => s.lastLessonResult)
  const pendingNavTarget = useAppStore((s) => s.pendingNavTarget)
  const cancelNavigation = useAppStore((s) => s.cancelNavigation)
  const clearActiveGameSession = useAppStore((s) => s.clearActiveGameSession)
  const triggerMaterialsReset = useAppStore((s) => s.triggerMaterialsReset)
  const activeGameSession = useAppStore((s) => s.activeGameSession)
  const location = useLocation()
  const deferredLocation = useDeferredValue(location)
  const switchingTabs = NAV_TABS.some(tab => tab.to === location.pathname)
    && NAV_TABS.some(tab => tab.to === deferredLocation.pathname)
  const pageLocation = switchingTabs ? deferredLocation : location
  const navigate = useNavigate()

  // Во время активного урока, карточек или теста навигацию (нижнюю панель
  // на мобильном / боковую на десктопе) прячем целиком — чтобы не отвлекать
  // и не давать случайно уйти со страницы мимо предупреждения о прогрессе
  const hideNav = location.pathname === '/onboarding' || location.pathname === '/admin' || location.pathname.startsWith('/lesson') || Boolean(activeGameSession)

  useEffect(() => {
    let active = true
    if (location.pathname !== '/admin') {
      primeCourseCache(user.subject).then((content) => {
        if (!active) return
        if (content) setCourseVersion((version) => version + 1)
        preloadMaterials(user.subject)
      })
    }
    return () => { active = false }
  }, [location.pathname, user.subject])

  // Восстанавливаем постоянный доступ и для профилей, созданных до этой отметки.
  useEffect(() => {
    if (!onboardingDone || user.testsUnlocked || !user.completedLessons.length) return
    const remember = useAppStore.getState().rememberTestAccess
    if (hasUnlockedTests(user)) {
      remember()
      return
    }
    let active = true
    for (const subject of progressSubjects(user)) {
      if (!getCachedCourse(subject) && !getCourseOutline(subject)) {
        primeCourseCache(subject).then(() => { if (active) remember() })
      }
    }
    return () => { active = false }
  }, [onboardingDone, user])

  useEffect(() => {
    const event = user.streakEvent
    if (!onboardingDone || location.pathname === '/admin' || !event) return
    if (event.id !== user.seenStreakEventId) setStreakNotice(event)
    markStreakEventSeen(event.id)
  }, [onboardingDone, location.pathname, user.streakEvent, user.seenStreakEventId, markStreakEventSeen])

  const confirmLeave = () => {
    clearActiveGameSession()
    const target = pendingNavTarget
    cancelNavigation()
    if (target === '/materials') triggerMaterialsReset()
    if (target) navigate(target)
  }

  return (
    <AppShell withBottomNav={!hideNav}>
      <Suspense fallback={<BootSplash />}>
      <Routes location={pageLocation}>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route
          path="/dashboard"
          element={onboardingDone ? <Dashboard /> : <Navigate to="/onboarding" replace />}
        />
        <Route
          path="/lesson/:lessonId"
          element={onboardingDone ? <Lesson /> : <Navigate to="/onboarding" replace />}
        />
        <Route
          path="/materials"
          element={
            onboardingDone
              ? getTabLockInfo('materials', user).locked
                ? <Navigate to="/dashboard" replace />
                : <Materials />
              : <Navigate to="/onboarding" replace />
          }
        />
        <Route
          path="/tests"
          element={
            onboardingDone
              ? getTabLockInfo('tests', user).locked
                ? <Navigate to="/dashboard" replace />
                : <Tests />
              : <Navigate to="/onboarding" replace />
          }
        />
        <Route
          path="/leaderboard"
          element={
            onboardingDone
              ? getTabLockInfo('leaderboard', user).locked
                ? <Navigate to="/dashboard" replace />
                : <Leaderboard />
              : <Navigate to="/onboarding" replace />
          }
        />
        <Route
          path="/profile"
          element={
            onboardingDone
              ? getTabLockInfo('profile', user).locked
                ? <Navigate to="/dashboard" replace />
                : <Profile />
              : <Navigate to="/onboarding" replace />
          }
        />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<Navigate to={onboardingDone ? '/dashboard' : '/onboarding'} replace />} />
      </Routes>
      </Suspense>
      {!hideNav && onboardingDone && <BottomNav />}
      {onboardingDone && user.subject && location.pathname !== '/admin' && <TourGuide />}
      {onboardingDone && newAchievement && !lastLessonResult && (
        <AchievementOverlay achievement={newAchievement} onDone={clearNewAchievement} />
      )}
      {streakNotice && <StreakEventOverlay key={streakNotice.id} event={streakNotice} onDone={() => setStreakNotice(null)} />}
      <ConfirmExitModal open={Boolean(pendingNavTarget)} onConfirm={confirmLeave} onCancel={cancelNavigation} />
    </AppShell>
  )
}

// Приложение открывается ТОЛЬКО внутри Telegram (кнопка меню бота) —
// никакой отдельной регистрации/входа по почте или паролю для учеников
// нет и быть не должно. Единственное исключение — панель менеджера
// (/admin), у неё свой вход по почте/паролю, она открывается в обычном
// браузере. И ещё одно исключение — локальная разработка (npm run dev,
// вне Telegram): можно открыть приложение как ?devTelegramId=12345
function OpenInTelegramGate() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-8 text-center" style={{ background: 'linear-gradient(180deg, var(--orange-soft), var(--bg) 40%)' }}>
      <div
        className="w-24 h-24 flex items-center justify-center mb-5"
      >
        <Mascot pose="confident" size={102} />
      </div>
      <h1 className="font-display text-[22px] font-bold mb-3">Открой меня в Telegram</h1>
      <p className="text-[14.5px] leading-relaxed max-w-[320px]" style={{ color: 'var(--ink-soft)' }}>
        Gamma.exe работает только внутри Telegram — так твой прогресс привязан к твоему аккаунту и виден на любом
        устройстве. Открой бота в Telegram и нажми кнопку меню, чтобы запустить приложение.
      </p>
    </div>
  )
}

function BootSplash() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)', color: 'var(--ink)' }}>
      <div
        className="w-20 h-20 flex items-center justify-center animate-pulse"
      >
        <Mascot pose="thinking" size={86} />
      </div>
    </div>
  )
}

export default function App() {
  const checkStreakOnLoad = useAppStore((s) => s.checkStreakOnLoad)
  const ensureWeekIsFresh = useAppStore((s) => s.ensureWeekIsFresh)
  const ensureDayIsFresh = useAppStore((s) => s.ensureDayIsFresh)
  const regenEnergy = useAppStore((s) => s.regenEnergy)
  const hydrateFromServer = useAppStore((s) => s.hydrateFromServer)
  const resetProgress = useAppStore((s) => s.resetProgress)

  const [booting, setBooting] = useState(true)
  const [blocked, setBlocked] = useState(false)

  const isAdminRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')

  // При каждом запуске приложения:
  // 1) проверяем, что оно открыто внутри Telegram (иначе — блокирующий
  //    экран, кроме /admin — панель менеджера работает в обычном браузере);
  // 2) если да — спрашиваем сервер, есть ли уже профиль для этого
  //    telegram-аккаунта; если есть — подтягиваем его (тот же аккаунт с
  //    любого устройства продолжает с того места, где остановился, а не
  //    начинает онбординг заново);
  // 3) сверяем стрик/дневную/недельную цель/энергию, как и раньше.
  useEffect(() => {
    let cancelled = false

    async function boot() {
      const inTelegram = isTelegramMiniApp()
      const devId = getDevTelegramId()

      if (!inTelegram && !devId && !isAdminRoute) {
        if (!cancelled) {
          setBlocked(true)
          setBooting(false)
        }
        return
      }

      if (inTelegram || devId) {
        void flushReminderPreferences()
        const pendingSubjects = isAdminRoute ? null : api.getSubjects()
        try {
          const cachedSubject = useAppStore.getState().user.subject
          if (!isAdminRoute && cachedSubject) void primeCourseCache(cachedSubject)
          const store = useAppStore.getState()
          const owner = store.user.telegramId
          if (owner && store.progressOutbox.some(event => event.owner === String(owner))) await store.flushProgress(owner)
          const res = await api.authMe()
          if (cancelled) return
          if (Array.isArray(res?.achievementCatalog)) useAppStore.setState({ achievementCatalog: res.achievementCatalog })
          if (res?.exists && res.profile) {
            const pending = useAppStore.getState().progressOutbox.some(event => event.owner === String(res.profile.telegramId))
            if (!pending || String(owner) !== String(res.profile.telegramId)) hydrateFromServer(res.profile)
            if (!isAdminRoute) void primeCourseCache(res.profile.subject)
          } else if (res && !res.exists) {
            // Сервер не знает такого telegram-аккаунта, а локально уже
            // сохранён пройденный онбординг — это значит, что базу данных
            // очистили (например, для тестирования "с нуля"), а на этом
            // устройстве остался локальный кэш от прошлого раза. Раз
            // сервер — источник правды, сбрасываем локальный прогресс, и
            // ученик снова проходит онбординг, как и должно быть после
            // очистки базы
            if (useAppStore.getState().onboardingDone) {
              resetProgress()
            }
          }
        } catch {
          // Сервер недоступен — продолжаем с тем, что есть локально
        }
        if (pendingSubjects) {
          const subjects = await pendingSubjects
          if (cancelled) return
          const state = useAppStore.getState()
          state.setSubjectCatalog(subjects ?? state.subjects)
          if (window.location.pathname === '/tests' && state.onboardingDone && !hasUnlockedTests(state.user)) {
            const current = useAppStore.getState()
            const enrolled = current.subjects.filter(({ id }) => current.user.onboardedSubjects.includes(id))
            await Promise.all(enrolled.map(({ id }) => primeCourseCache(id)))
          }
        }
      }

      if (cancelled) return
      if (!isAdminRoute) checkStreakOnLoad()
      ensureWeekIsFresh()
      ensureDayIsFresh()
      regenEnergy()
      setBooting(false)
    }

    boot()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (booting || blocked || isAdminRoute) return
    let activeDay = todayKey()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const store = useAppStore.getState()
        if (store.progressOutbox.length) void store.flushProgress(store.user.telegramId)
        void api.getSubjects().then((subjects) => {
          if (subjects) useAppStore.getState().setSubjectCatalog(subjects)
        })
        if (activeDay !== todayKey()) {
          activeDay = todayKey()
          checkStreakOnLoad()
          ensureWeekIsFresh()
          ensureDayIsFresh()
        }
      }
      void flushReminderPreferences()
    }
    const flush = () => {
      void flushReminderPreferences()
      const store = useAppStore.getState()
      if (store.progressOutbox.length) void store.flushProgress(store.user.telegramId)
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flush)
    window.addEventListener('online', flush)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('online', flush)
    }
  }, [booting, blocked, isAdminRoute, checkStreakOnLoad, ensureWeekIsFresh, ensureDayIsFresh])

  if (booting) return <BootSplash />
  if (blocked) return <OpenInTelegramGate />

  return <AppRoutes />
}
