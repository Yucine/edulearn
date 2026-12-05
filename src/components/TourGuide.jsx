import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import Mascot from './Mascot'
import { useAppStore } from '../store/useAppStore'
import { api } from '../utils/api'
import { getTabLockInfo } from '../utils/featureUnlocks'

// Гид-кот подсказывает СЛЕДУЮЩИЙ шаг, исходя из реального прогресса
// пользователя (а не фиксированной последовательности) — так подсказки не
// расходятся с системой постепенного открытия вкладок (см. featureUnlocks.js)
// и сами "ждут", пока откроется нужный раздел
function computeStep(user) {
  if (user.completedLessons.length === 0) {
    return {
      key: 'lesson',
      text: 'Привет! Я Квант, буду подсказывать. Это твоя дорога уроков — нажми на подсвеченный урок, чтобы начать!',
      targetSelector: '[data-tour-target="lesson-current"]',
      // Как только ученик открыл сам урок (даже если не прошёл его до
      // конца) — засчитываем это как "увидел подсказку" и больше её не
      // показываем на дороге уроков, пока не выйдет обратно. Заново
      // подсказка не появится, даже если урок не завершён — иначе она бы
      // мешала при каждом возврате на дорогу (это и был баг)
      visitOnRoute: '/lesson',
      hideOnceVisited: true,
    }
  }

  if (user.completedLessons.length >= 3 && !user.tourVisited.remindersPrompted) {
    return { key: 'reminders', text: 'Ты уже прошёл три урока! Хочешь, я буду напоминать тебе о занятиях в Telegram? Выбери удобное время или откажись от напоминаний.', targetSelector: null }
  }

  // После настройки напоминаний отдельный этап обучения сообщает об открытии таблицы лидеров.
  const leaderboardUnlocked = !getTabLockInfo('leaderboard', user).locked
  if (user.tourVisited.remindersPrompted && leaderboardUnlocked && !user.tourVisited.leaderboardInvitePrompted) {
    return { key: 'leaderboardInvitePrompted', text: 'Отлично, с напоминаниями разобрались! Для тебя открылся новый раздел — «Лидеры». Нажми на подсвеченную вкладку, и я расскажу, как устроены лиги, очки и награды!', targetSelector: '[data-tour-target="nav-leaderboard"]', visitOnRoute: '/leaderboard' }
  }

  // Профиль → магазин → аватарка-котик — три отдельных, последовательных шага.
  // ВАЖНО: это одноразовый шаг обучения, поэтому проверяем флаг
  // tourVisited.catAvatarPicked (выставляется один раз, когда аватарка
  // куплена/выбрана впервые), а НЕ текущий avatarId — иначе если ученик
  // позже выберет другую аватарку, подсказка появится снова и заблокирует
  // выбор чего-либо, кроме котика (это и был баг)
  if (!user.tourVisited.catAvatarPicked && user.avatarId !== 'av-cat') {
    if (!user.tourVisited.profile) {
      return {
        key: 'profile',
        text: 'За прохождение уроков тебе будут начисляться кристаллы. Время совершить свою первую покупку — загляни в профиль!',
        targetSelector: '[data-tour-target="nav-profile"]',
        visitOnRoute: '/profile',
      }
    }
    if (!user.tourVisited.shopTabOpened) {
      return {
        key: 'go-shop',
        text: 'Открой вкладку «Магазин».',
        targetSelector: '[data-tour-target="shop-tab"]',
        visitOnRoute: null, // засчитывается по клику на саму вкладку (см. Profile.jsx)
      }
    }
    return {
      key: 'pick-cat',
      text: 'Выбери котика и купи его за 0 кристаллов — это твоя первая покупка в магазине!',
      targetSelector: '[data-tour-target="avatar-cat"]',
      visitOnRoute: null, // засчитывается, когда выбрана именно аватарка-котик
    }
  }

  // Знания → тема карточек → режим соотнесения
  if (!user.tourVisited.materials) {
    if (!user.tourVisited['go-materials']) {
      return {
        key: 'go-materials',
        text: 'Отличный выбор! Теперь загляни во вкладку «Знания».',
        targetSelector: '[data-tour-target="nav-materials"]',
        visitOnRoute: '/materials',
      }
    }
    return {
      key: 'pick-match',
      text: 'Выбери любую тему карточек и попробуй режим «Соотнесение на время».',
      targetSelector: '[data-tour-target="match-mode-button"]',
      // Полное прохождение раунда отмечается флагом tourVisited.materials
      // (см. CardsSection.jsx, MatchMode.finish) — а сам факт, что ученик
      // уже ОТКРЫЛ режим соотнесения (даже если вышел, не доиграв),
      // отмечается отдельным флагом ниже и просто прячет подсказку, не
      // продвигая тур дальше по-настоящему
      visitOnRoute: null,
      hideOnceVisited: true,
    }
  }

  const testsUnlocked = !getTabLockInfo('tests', user).locked
  if (testsUnlocked && !user.tourVisited.tests) {
    return {
      key: 'tests',
      text: 'Ты закрыл первый раздел — открылись «Тесты ЦТ»! Попробуй пробный тест по этому разделу.',
      targetSelector: '[data-tour-target="nav-tests"]',
      visitOnRoute: '/tests',
    }
  }
  return null
}

export default function TourGuide() {
  const location = useLocation()
  const user = useAppStore((s) => s.user)
  const markTourVisited = useAppStore((s) => s.markTourVisited)
  const activeGameSession = useAppStore((s) => s.activeGameSession)
  const [rect, setRect] = useState(null)
  const rafRef = useRef(null)
  const [dismissedKey, setDismissedKey] = useState(null)
  const [reminderTime, setReminderTime] = useState('18:00')
  const [savingReminder, setSavingReminder] = useState(false)

  // Как только пользователь реально ЗАШЁЛ в режим соотнесения (а не просто
  // навёлся на кнопку), подсказку прячем сразу — не дожидаясь завершения
  const onLessonRoute = location.pathname.startsWith('/lesson') || Boolean(activeGameSession)
  const step = computeStep(user)
  // Для шагов с hideOnceVisited (см. computeStep) подсказка прячется, как
  // только ученик один раз открыл нужный экран/режим — даже если не довёл
  // дело до конца. Тур при этом логически остаётся на том же шаге (ждёт
  // реального завершения действия для перехода к следующему), просто сам
  // всплывающий баннер и прожектор больше не показываются повторно
  const hiddenBecauseAlreadyVisited = Boolean(step?.hideOnceVisited && user.tourVisited[step.key])

  useEffect(() => {
    if (!step?.visitOnRoute) return
    if (location.pathname.startsWith(step.visitOnRoute)) {
      markTourVisited(step.key)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, step?.key])

  // Непрерывно отслеживаем положение реального элемента-цели и рисуем
  // "прожектор" точно поверх него
  useEffect(() => {
    if (!step?.targetSelector || onLessonRoute || dismissedKey === step?.key || hiddenBecauseAlreadyVisited) {
      setRect(null)
      return
    }
    const loop = () => {
      const candidates = document.querySelectorAll(step.targetSelector)
      let found = null
      for (const el of candidates) {
        const r = el.getBoundingClientRect()
        if (r.width > 0 && r.height > 0) {
          found = r
          break
        }
      }
      setRect(found ? { top: found.top, left: found.left, width: found.width, height: found.height } : null)
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafRef.current)
  }, [step, onLessonRoute, dismissedKey, hiddenBecauseAlreadyVisited, location.pathname])


  // Если настройки уже существуют на сервере (например, после перезагрузки
  // страницы или входа с другого устройства), повторно не запускаем этот этап.
  useEffect(() => {
    let cancelled = false
    api.getReminderSettings().then((result) => {
      if (!cancelled && result?.settings) markTourVisited('remindersPrompted')
    }).catch(() => {})
    return () => { cancelled = true }
  }, [markTourVisited])

  const finishReminderPrompt = async (enabled) => {
    setSavingReminder(true)
    try {
      await api.saveReminderSettings({ enabled, time: reminderTime, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Moscow' })
    } catch (error) {
      console.warn('[Gamma] Не удалось сохранить настройки напоминаний:', error)
    } finally {
      // Выбор пользователя — одноразовый этап обучения. Флаг хранится локально
      // даже если сеть временно недоступна, чтобы окно не появлялось при каждом обновлении.
      markTourVisited('remindersPrompted')
      setSavingReminder(false)
    }
  }

  if (!step || onLessonRoute || dismissedKey === step.key || hiddenBecauseAlreadyVisited) return null

  const pad = 8
  const overlayColor = 'rgba(20,20,50,0.6)'

  let holeRadius = 18
  if (rect) {
    const w = rect.width + pad * 2
    const h = rect.height + pad * 2
    const isRoundish = Math.abs(w - h) < Math.min(w, h) * 0.25
    holeRadius = isRoundish ? Math.min(w, h) / 2 : 18
  }

  return (
    <>
      {rect && (
        <div className="fixed inset-0 z-[44]" style={{ pointerEvents: 'none' }}>
          <div className="absolute pointer-events-none" style={{ top: 0, left: 0, right: 0, height: Math.max(0, rect.top - pad), background: overlayColor }} />
          <div className="absolute pointer-events-none" style={{ top: rect.top + rect.height + pad, left: 0, right: 0, bottom: 0, background: overlayColor }} />
          <div className="absolute pointer-events-none" style={{ top: rect.top - pad, left: 0, width: Math.max(0, rect.left - pad), height: rect.height + pad * 2, background: overlayColor }} />
          <div className="absolute pointer-events-none" style={{ top: rect.top - pad, left: rect.left + rect.width + pad, right: 0, height: rect.height + pad * 2, background: overlayColor }} />

          <div className="absolute pointer-events-none" style={{ top: rect.top - pad, left: rect.left - pad, width: holeRadius, height: holeRadius, background: `radial-gradient(circle at bottom right, transparent 0 ${holeRadius}px, ${overlayColor} ${holeRadius}px 100%)` }} />
          <div className="absolute pointer-events-none" style={{ top: rect.top - pad, left: rect.left + rect.width + pad - holeRadius, width: holeRadius, height: holeRadius, background: `radial-gradient(circle at bottom left, transparent 0 ${holeRadius}px, ${overlayColor} ${holeRadius}px 100%)` }} />
          <div className="absolute pointer-events-none" style={{ top: rect.top + rect.height + pad - holeRadius, left: rect.left - pad, width: holeRadius, height: holeRadius, background: `radial-gradient(circle at top right, transparent 0 ${holeRadius}px, ${overlayColor} ${holeRadius}px 100%)` }} />
          <div className="absolute pointer-events-none" style={{ top: rect.top + rect.height + pad - holeRadius, left: rect.left + rect.width + pad - holeRadius, width: holeRadius, height: holeRadius, background: `radial-gradient(circle at top left, transparent 0 ${holeRadius}px, ${overlayColor} ${holeRadius}px 100%)` }} />

          <motion.div
            className="absolute"
            style={{
              top: rect.top - pad,
              left: rect.left - pad,
              width: rect.width + pad * 2,
              height: rect.height + pad * 2,
              borderRadius: holeRadius,
              border: '3px solid #fff',
              boxShadow: '0 0 0 4px var(--secondary)',
              pointerEvents: 'none',
            }}
            animate={{ scale: [1, 1.04, 1] }}
            transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      )}

      <div className="fixed inset-x-0 bottom-24 z-[45] flex justify-center px-4 pointer-events-none">
        <AnimatePresence mode="wait">
          <motion.div
            key={step.key}
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="pointer-events-none w-full max-w-[380px] rounded-3xl p-3.5 flex items-start gap-2.5 relative"
            style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-pop)', border: '2px solid var(--secondary)' }}
          >
            <div
              className="w-14 h-14 flex items-center justify-center shrink-0"
            >
              <Mascot pose={step.key === 'pick-match' ? 'idea' : 'thinking'} size={64} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-bold mb-0.5" style={{ color: 'var(--secondary)' }}>Квант</p>
              <p className="text-[13px] leading-snug pr-4" style={{ color: 'var(--ink)' }}>{step.text}</p>
              {step.key === 'reminders' && <div className="pointer-events-auto mt-3 flex flex-col gap-2">
                <input aria-label="Время напоминания" type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className="rounded-xl p-2" style={{ background: 'var(--surface-muted)', color: 'var(--ink)' }} />
                <button disabled={savingReminder} onClick={() => finishReminderPrompt(true)} className="rounded-xl py-2 font-bold text-white" style={{ background: 'var(--primary)' }}>Выбрать время</button>
                <button disabled={savingReminder} onClick={() => finishReminderPrompt(false)} className="rounded-xl py-2 font-semibold" style={{ background: 'var(--surface-muted)', color: 'var(--ink)' }}>Отказаться</button>
              </div>}

            </div>
            <button
              onClick={() => setDismissedKey(step.key)}
              className="pointer-events-auto absolute top-2 right-2.5 text-[10px] font-semibold"
              style={{ color: 'var(--ink-faint)', opacity: 0.7 }}
            >
              Скрыть
            </button>
          </motion.div>
        </AnimatePresence>
      </div>
    </>
  )
}
