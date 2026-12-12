import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import { findLessonAnySubject, getLessonAccessStatus } from '../utils/course'
import { primeCourseCache } from '../utils/courseCache'
import { syncTelegramBackButton } from '../utils/telegram'
import Icon from '../components/Icon'
import Formula from '../components/Formula'
import RichText from '../components/RichText'
import TaskImage from '../components/tasks/TaskImage'
import RewardModal from '../components/RewardModal'
import StreakUpOverlay from '../components/StreakUpOverlay'
import SectionCompleteModal from '../components/SectionCompleteModal'
import PraiseOverlay from '../components/PraiseOverlay'
import ConfirmExitModal from '../components/ConfirmExitModal'
import AdModal from '../components/AdModal'
import ReportButton from '../components/ReportButton'
import ChoiceTask from '../components/tasks/ChoiceTask'
import InputTask from '../components/tasks/InputTask'
import TrueFalseTask from '../components/tasks/TrueFalseTask'
import MatchTask from '../components/tasks/MatchTask'

const TASK_COMPONENTS = {
  choice: ChoiceTask,
  input: InputTask,
  truefalse: TrueFalseTask,
  match: MatchTask,
}

const MILESTONE_PHRASES = ['Отличная серия!', 'Так держать!', 'Ты в ударе!', 'Продолжай в том же духе!']
const ENCOURAGE_PHRASES = [
  'Не страшно — ошибки помогают учиться!',
  'Бывает! Ещё одна попытка впереди.',
  'Почти! Присмотрись повнимательнее в следующий раз.',
  'Ничего, у тебя обязательно получится.',
]

export default function Lesson() {
  const { lessonId } = useParams()
  const navigate = useNavigate()
  const subjects = useAppStore((s) => s.subjects)
  const selectedSubject = useAppStore((s) => s.user.subject)
  const [lookup, setLookup] = useState(null)

  // Если менеджер отредактировал этот курс через панель /admin — подгружаем
  // актуальную версию из базы ДО того, как страница урока построит своё
  // внутреннее состояние (очередь заданий и т.д.), иначе при прямом
  // переходе по ссылке на урок (например, обновление страницы) можно
  // увидеть старую/встроенную версию урока, пока запрос ещё летит
  useEffect(() => {
    let cancelled = false
    const resolveLesson = async () => {
      const activeIds = subjects.map(({ id }) => id)
      const cached = findLessonAnySubject(lessonId, activeIds)
      const preferred = cached?.subjectId ?? selectedSubject
      if (preferred && activeIds.includes(preferred)) await primeCourseCache(preferred)
      let found = findLessonAnySubject(lessonId, activeIds)
      if (!cancelled && !found) {
        await Promise.all(activeIds.filter((id) => id !== preferred).map(primeCourseCache))
        found = findLessonAnySubject(lessonId, activeIds)
      }
      if (!cancelled) setLookup({ lessonId, lessonInfo: found })
    }
    void resolveLesson()
    return () => {
      cancelled = true
    }
  }, [lessonId, subjects, selectedSubject])

  if (lookup?.lessonId !== lessonId) return <p role="status" className="p-6 text-center">Загружаем урок…</p>
  const { lessonInfo } = lookup
  if (!lessonInfo?.lesson || !subjects.some(({ id }) => id === lessonInfo.subjectId)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <Icon name="CircleAlert" size={40} style={{ color: 'var(--coral)' }} className="mb-4" />
        <p className="font-display text-[20px] font-bold mb-2">Урок не найден</p>
        <p className="text-[13px] mb-5" style={{ color: 'var(--ink-soft)' }}>Похоже, этот урок был удалён или ещё не опубликован.</p>
        <button onClick={() => navigate('/dashboard')} className="px-5 py-3 rounded-2xl font-bold text-white" style={{ background: 'var(--primary)' }}>Вернуться к пути</button>
      </div>
    )
  }

  const access = getLessonAccessStatus(lessonInfo.subjectId, lessonId, useAppStore.getState().user)
  if (!access || access.status === 'locked') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <Icon name="Lock" size={40} style={{ color: 'var(--ink-faint)' }} className="mb-4" />
        <p className="font-display text-[20px] font-bold mb-2">Этот урок пока закрыт</p>
        <p className="text-[13px] leading-relaxed max-w-[300px] mb-5" style={{ color: 'var(--ink-soft)' }}>
          {access?.reason === 'accuracy'
            ? 'Сначала пройди все обычные уроки этой темы с точностью не ниже 80%.'
            : 'Сначала заверши предыдущий урок на пути.'}
        </p>
        <button onClick={() => navigate('/dashboard')} className="px-5 py-3 rounded-2xl font-bold text-white" style={{ background: 'var(--primary)' }}>Вернуться к пути</button>
      </div>
    )
  }

  // key={lessonId} гарантирует, что при переходе на другой урок (или после
  // догрузки актуальной версии текущего) весь внутренний стейт (очередь
  // заданий, попытки, счётчики) пересоздаётся с нуля, а не тянет старые
  // значения из предыдущего рендера
  return <LessonRunner key={lessonId} lesson={lessonInfo.lesson} subjectId={lessonInfo.subjectId} />
}

function LessonRunner({ lesson, subjectId }) {
  const navigate = useNavigate()
  const lessonTheory = Array.isArray(lesson.theory) ? lesson.theory : []
  const lessonTasks = Array.isArray(lesson.tasks) ? lesson.tasks : []
  const completeLesson = useAppStore((s) => s.completeLesson)
  const ownedBoosters = useAppStore((s) => s.user.ownedBoosters || {})
  const consumeBooster = useAppStore((s) => s.consumeBooster)
  const [showBearConfirm, setShowBearConfirm] = useState(false)
  const [showSecondChanceConfirm, setShowSecondChanceConfirm] = useState(false)
  const [secondChanceArmed, setSecondChanceArmed] = useState(false)
  const [taskRetryKey, setTaskRetryKey] = useState(0)
  const [bearHintTaskId, setBearHintTaskId] = useState(null)
  const lastLessonResult = useAppStore((s) => s.lastLessonResult)
  // Результат принадлежит только тому уроку, который его создал. Не показываем
  // сводку прошлого урока при первом открытии следующего.
  const currentLessonResult = lastLessonResult?.lessonId === lesson?.id ? lastLessonResult : null
  const clearLessonResult = useAppStore((s) => s.clearLessonResult)
  const sectionCompleteNotice = useAppStore((s) => s.sectionCompleteNotice)
  const clearSectionCompleteNotice = useAppStore((s) => s.clearSectionCompleteNotice)
  const setActiveGameSession = useAppStore((s) => s.setActiveGameSession)
  const clearActiveGameSession = useAppStore((s) => s.clearActiveGameSession)
  const spendEnergy = useAppStore((s) => s.spendEnergy)
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const energySpentRef = useRef(false)
  // Prevent the completion effect from firing twice before the store update renders.
  const completionStartedRef = useRef(false)

  // На бесплатном тарифе урок стоит 1 энергию — списываем один раз при
  // открытии урока; если энергии не осталось, урок не начинается
  useEffect(() => {
    if (!lesson || energySpentRef.current) return
    energySpentRef.current = true
    spendEnergy()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson])

  // Помечаем в сторе, что идёт "живой" урок — нужно для предупреждения при
  // попытке уйти (клик по вкладке навигации и т.п.), плюс на время урока
  // прячем нижнюю панель/боковую панель навигации целиком
  useEffect(() => {
    setActiveGameSession('lesson')
    return () => clearActiveGameSession()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const requestExitLesson = () => setShowExitConfirm(true)
  const confirmExitLesson = () => {
    clearActiveGameSession()
    navigate('/dashboard')
  }

  // Внутри Telegram Mini App показываем системную кнопку "Назад" вместо
  // (или вместе с) нашей кнопкой закрытия
  useEffect(() => {
    return syncTelegramBackButton(true, requestExitLesson)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [theoryIdx, setTheoryIdx] = useState(0)
  const [phase, setPhase] = useState(lesson?.theory?.length ? 'theory' : 'tasks')

  // Два чётко разделённых прохода:
  // 1) все задания по исходному порядку;
  // 2) только задания с ошибками — также по исходному порядку.
  // Ошибка в первом проходе НЕ возвращает задание в текущую очередь.
  const [queue, setQueue] = useState(() => lesson?.tasks.map((t) => t.id) ?? [])
  const [taskPass, setTaskPass] = useState('first') // 'first' | 'review'
  const [mistakeIds, setMistakeIds] = useState([])
  const [solvedIds, setSolvedIds] = useState([])
  const [attemptsMap, setAttemptsMap] = useState({}) // { taskId: number }
  const [mistakesTotal, setMistakesTotal] = useState(0)
  const [correctFirstTry, setCorrectFirstTry] = useState(0)
  const [revealTask, setRevealTask] = useState(null) // задача, для которой показываем финальный ответ

  // Ответ дан, но переход дальше ждёт нажатия кнопки "Далее" учеником
  const [pendingCorrect, setPendingCorrect] = useState(null)
  const [wrongPhrase, setWrongPhrase] = useState('')
  const [correctStreak, setCorrectStreak] = useState(0)
  const [milestone, setMilestone] = useState(null)

  // Показываем награду по цепочке шагов: статистика урока → (если стрик
  // увеличился) полноэкранная анимация стрика → (если этим уроком закрыт
  // весь раздел) предложение пройти тест по разделу → (если на бесплатном
  // подошла очередь) экран поддержки → назад на дорогу уроков
  const [rewardStep, setRewardStep] = useState(null) // null | 'stats' | 'streak' | 'section' | 'ad'
  const [pendingAd, setPendingAd] = useState(false)
  const registerLessonForAds = useAppStore((s) => s.registerLessonForAds)

  // Единая точка перехода к следующему шагу цепочки — так порядок шагов
  // описан один раз, а не продублирован в обработчике каждого экрана
  const advanceReward = (from) => {
    if (from === 'stats' && currentLessonResult?.wasFirstToday) {
      setRewardStep('streak')
      return
    }
    if ((from === 'stats' || from === 'streak') && sectionCompleteNotice) {
      setRewardStep('section')
      return
    }
    if (from !== 'ad' && pendingAd) {
      setRewardStep('ad')
      return
    }
    clearLessonResult()
    clearSectionCompleteNotice()
    setRewardStep(null)
    try { localStorage.setItem('eduquest-path-last-lesson', lessonId) } catch {}
    navigate('/dashboard')
  }

  const totalSteps = (lesson?.theory?.length ?? 0) + (lesson?.tasks?.length ?? 0)
  const taskProgress = taskPass === 'first'
    ? lessonTasks.length - queue.length
    : lessonTasks.length + mistakeIds.length - queue.length
  const currentStepNum =
    phase === 'theory' ? theoryIdx + 1 : (lesson?.theory?.length ?? 0) + taskProgress + 1

  const activeTaskId = revealTask ? revealTask.id : queue[0]
  const isQueueEmpty = queue.length === 0 && !revealTask

  useEffect(() => {
    if (!lesson || phase !== 'tasks' || !isQueueEmpty || currentLessonResult || completionStartedRef.current) return

    // Когда закончились все исходные задания, запускаем отдельный второй
    // проход по ошибочным заданиям. mistakeIds пополняется по мере первого
    // прохода, поэтому порядок в нём совпадает с порядком заданий в уроке.
    if (taskPass === 'first' && mistakeIds.length > 0) {
      setTaskPass('review')
      setQueue(mistakeIds)
      return
    }

    completionStartedRef.current = true
    completeLesson(lesson, { mistakes: mistakesTotal, correctFirstTry, totalTasks: lessonTasks.length }, subjectId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isQueueEmpty, lesson, taskPass, mistakeIds, lastLessonResult])

  useEffect(() => {
    if (currentLessonResult) clearActiveGameSession()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLessonResult])

  useEffect(() => {
    if (currentLessonResult && !rewardStep) {
      setRewardStep('stats')
      setPendingAd(registerLessonForAds())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLessonResult])

  useEffect(() => {
    if (!milestone) return
    const t = setTimeout(() => setMilestone(null), 1200)
    return () => clearTimeout(t)
  }, [milestone])

  // Каждые 3 верных ответа подряд — поддерживающая надпись. Побочный эффект
  // вынесен в отдельный useEffect (а не внутрь функционального сеттера
  // setCorrectStreak), иначе в StrictMode он срабатывал бы дважды и мог
  // "мигать"
  useEffect(() => {
    if (correctStreak > 0 && correctStreak % 3 === 0) {
      setMilestone(MILESTONE_PHRASES[Math.floor(Math.random() * MILESTONE_PHRASES.length)])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [correctStreak])

  // Задание отвечено — фиксируем результат, но НЕ двигаем очередь: ученик
  // сам решает, когда идти дальше, нажимая кнопку "Далее"
  const handleAnswer = (correct) => {
    if (pendingCorrect !== null) return
    if (!correct && secondChanceArmed) { setSecondChanceArmed(false); setTaskRetryKey((n) => n + 1); return }
    setPendingCorrect(correct)
    if (correct) {
      if (attempts === 0) setCorrectFirstTry((c) => c + 1)
      setCorrectStreak((s) => s + 1)
    } else {
      setCorrectStreak(0)
      setMistakesTotal((m) => m + 1)
      setWrongPhrase(ENCOURAGE_PHRASES[Math.floor(Math.random() * ENCOURAGE_PHRASES.length)])
    }
  }

  // Кнопка «Далее» подтверждает результат попытки.
  // В первом проходе любая ошибка сохраняет задание для повторения и сразу
  // переводит ученика к следующему исходному заданию. Во втором проходе
  // подсказки работают по уровням: ошибка №2 показывает подсказку 2, ошибка
  // №3 раскрывает ответ и завершает это задание.
  const handleContinue = () => {
    const taskId = activeTaskId
    const correct = pendingCorrect
    setPendingCorrect(null)

    // Соотнесение считается завершённым только после правильного соединения
    // всех пар; промежуточные ошибки не добавляют его в список повторения.
    if (correct || activeTask?.type === 'match') {
      setSolvedIds((s) => s.includes(taskId) ? s : [...s, taskId])
      setQueue((q) => q.slice(1))
      return
    }

    const nextAttempts = attempts + 1
    setAttemptsMap((a) => ({ ...a, [taskId]: nextAttempts }))

    if (taskPass === 'first') {
      // Запоминаем ошибочное задание один раз. Оно будет показано только
      // после того, как пользователь закончит весь первый проход.
      setMistakeIds((ids) => ids.includes(taskId) ? ids : [...ids, taskId])
      setQueue((q) => q.slice(1))
      return
    }

    if (nextAttempts >= 3) {
      // На повторном проходе третья ошибка раскрывает ответ и ведёт дальше.
      setQueue((q) => q.slice(1))
      setRevealTask(lessonTasks.find((t) => t.id === taskId))
    }
    // На повторном проходе после первой ошибки задания показывается подсказка 1,
    // после второй — подсказка 2. Задание остаётся текущим до ответа/раскрытия.
  }

  const handleRevealContinue = () => {
    setSolvedIds((s) => [...s, revealTask.id])
    setRevealTask(null)
  }

  const advanceTheory = () => {
    if (!lesson) return
    if (theoryIdx + 1 < lessonTheory.length) setTheoryIdx((i) => i + 1)
    else setPhase('tasks')
  }

  // Enter подтверждает текущее действие — так же, как клик по кнопке
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Enter') return
      const target = e.target
      if (target instanceof HTMLElement && (target.matches('input, textarea, select, button') || target.isContentEditable)) return
      if (phase === 'theory') {
        advanceTheory()
      } else if (revealTask) {
        handleRevealContinue()
      } else if (pendingCorrect !== null) {
        handleContinue()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, revealTask, pendingCorrect, theoryIdx])


  const activeTask = lessonTasks.find((t) => t.id === activeTaskId)
  const attempts = attemptsMap[activeTaskId] || 0
  const hintLevel = (attempts >= 2 ? 2 : attempts >= 1 ? 1 : 0) || (bearHintTaskId === activeTaskId ? 1 : 0)
  const TaskComponent = activeTask ? TASK_COMPONENTS[activeTask.type] : null

  const progressPct = Math.min(100, Math.round((currentStepNum / totalSteps) * 100))

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)' }}>
      <PraiseOverlay text={milestone} />
      {showSecondChanceConfirm && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-5" style={{ background: 'rgba(10,12,20,.65)' }}>
          <div className="w-full max-w-sm rounded-3xl p-5" style={{ background: 'var(--surface)', color: 'var(--ink)' }}>
            <div className="flex items-center gap-2 mb-2"><Icon name="RotateCcw" size={22} style={{ color: 'var(--primary)' }} /><h2 className="font-display text-lg font-bold">Использовать «Второй шанс»?</h2></div>
            <p className="text-sm mb-5" style={{ color: 'var(--ink-soft)' }}>Если ошибёшься в текущем задании, сможешь сразу попробовать ещё раз. Бустер будет потрачен.</p>
            <div className="flex gap-2"><button onClick={() => setShowSecondChanceConfirm(false)} className="flex-1 py-3 rounded-xl font-bold" style={{ background: 'var(--surface-muted)' }}>Отмена</button><button onClick={() => { if (consumeBooster('sh-second-chance')) setSecondChanceArmed(true); setShowSecondChanceConfirm(false) }} className="flex-1 py-3 rounded-xl font-bold text-white" style={{ background: 'var(--primary)' }}>Использовать</button></div>
          </div>
        </div>
      )}
      {showBearConfirm && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-5" style={{ background: 'rgba(10,12,20,.65)' }}>
          <div className="w-full max-w-sm rounded-3xl p-5" style={{ background: 'var(--surface)', color: 'var(--ink)' }}>
            <div className="flex items-center gap-2 mb-2"><Icon name="Lightbulb" size={22} style={{ color: 'var(--amber)' }} /><h2 className="font-display text-lg font-bold">Использовать «Медвежью услугу»?</h2></div>
            <p className="text-sm mb-5" style={{ color: 'var(--ink-soft)' }}>Бустер будет потрачен, а подсказка к текущему заданию появится сразу.</p>
            <div className="flex gap-2"><button onClick={() => setShowBearConfirm(false)} className="flex-1 py-3 rounded-xl font-bold" style={{ background: 'var(--surface-muted)' }}>Отмена</button><button onClick={() => { if (consumeBooster('sh-bear')) { setBearHintTaskId(activeTaskId); setShowBearConfirm(false) } }} className="flex-1 py-3 rounded-xl font-bold text-white" style={{ background: 'var(--primary)' }}>Использовать</button></div>
          </div>
        </div>
      )}
      <ConfirmExitModal open={showExitConfirm} onConfirm={confirmExitLesson} onCancel={() => setShowExitConfirm(false)} />

      {/* Верхняя панель с прогрессом */}
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
      <header className="lesson-heading">
        <button aria-label="Выйти из урока" onClick={requestExitLesson}><Icon name="X" size={22}/></button>
        <ProgressBar className="lesson-progress" label="Прогресс урока" value={progressPct}/>
        <span>{Math.min(currentStepNum, totalSteps)} из {totalSteps}</span>
        {phase === 'tasks' && (revealTask || activeTask) && <ReportButton key={(revealTask || activeTask).id} source="lesson" subjectId={subjectId} item={lesson} task={revealTask || activeTask}/>}
      </header>
=======
      <div className="px-4 pt-4 pb-2 flex items-center gap-3">
        <button onClick={requestExitLesson} className="shrink-0">
          <Icon name="X" size={22} style={{ color: 'var(--ink-soft)' }} />
        </button>
        <div className="relative flex-1">
          <div className="h-2.5 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
            <motion.div className="h-full rounded-full" style={{ background: 'var(--primary)' }} animate={{ width: `${progressPct}%` }} transition={{ duration: 0.4 }} />
          </div>
          {phase === 'tasks' && (revealTask || activeTask) && (
            <div className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-full" style={{ background: 'var(--bg)' }}>
              <ReportButton key={(revealTask || activeTask).id} source="lesson" subjectId={subjectId} item={lesson} task={revealTask || activeTask} />
            </div>
          )}
        </div>
        <span className="text-[12px] font-bold shrink-0" style={{ color: 'var(--ink-soft)' }}>
          {Math.min(currentStepNum, totalSteps)} из {totalSteps}
        </span>
      </div>
>>>>>>> parent of 8775d9b (редизайн)

      <div className="px-5 pt-1">
        <div className="lesson-tools flex flex-wrap justify-end items-center gap-2 mb-1.5 min-w-0">
=======
=======
>>>>>>> parent of 8775d9b (редизайн)
      <div className="px-4 pt-4 pb-2 flex items-center gap-3">
        <button onClick={requestExitLesson} className="shrink-0">
          <Icon name="X" size={22} style={{ color: 'var(--ink-soft)' }} />
        </button>
        <div className="relative flex-1">
          <div className="h-2.5 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
            <motion.div className="h-full rounded-full" style={{ background: 'var(--primary)' }} animate={{ width: `${progressPct}%` }} transition={{ duration: 0.4 }} />
          </div>
          {phase === 'tasks' && (revealTask || activeTask) && (
            <div className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-full" style={{ background: 'var(--bg)' }}>
              <ReportButton key={(revealTask || activeTask).id} source="lesson" subjectId={subjectId} item={lesson} task={revealTask || activeTask} />
            </div>
          )}
        </div>
        <span className="text-[12px] font-bold shrink-0" style={{ color: 'var(--ink-soft)' }}>
          {Math.min(currentStepNum, totalSteps)} из {totalSteps}
        </span>
      </div>

      <div className="px-5 pt-1">
        <div className="flex flex-wrap justify-center items-center gap-2 mb-1.5 min-w-0">
          <div className="basis-full text-center"><span className="inline-flex items-center justify-center whitespace-nowrap text-[10.5px] font-bold px-2 py-1 rounded-full" style={{ background: 'rgba(79,93,255,0.09)', color: 'var(--primary)' }}>
            {lesson.type === 'new' ? 'Новая тема' : lesson.type === 'reinforce' ? 'Закрепление' : 'Итоговое занятие'}
          </span></div>
          {lesson.topicTitle && (
            <span className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>{lesson.topicTitle}</span>
          )}
>>>>>>> parent of 8775d9b (редизайн)
          {phase === 'tasks' && activeTask && !revealTask && (
            <>
            <button type="button" onClick={() => setShowSecondChanceConfirm(true)} disabled={Number(ownedBoosters['sh-second-chance'] || 0) < 1 || secondChanceArmed} className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold disabled:opacity-35" style={{ color: 'var(--primary)' }} title="Активировать второй шанс"><Icon name="RotateCcw" size={15} /> ×{ownedBoosters['sh-second-chance'] || 0}</button>
            <button type="button" onClick={() => setShowBearConfirm(true)} disabled={Number(ownedBoosters['sh-bear'] || 0) < 1 || hintLevel >= 1} className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold disabled:opacity-35" style={{ color: 'var(--amber)' }} title="Показать подсказку за бустер"><Icon name="Lightbulb" size={15} /> ×{ownedBoosters['sh-bear'] || 0}</button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 px-5 py-4 md:px-10 md:py-8 w-full min-w-0">
        <AnimatePresence mode="wait">
          {phase === 'theory' && lessonTheory[theoryIdx] && (
            <motion.div
              key={`theory-${theoryIdx}`}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
                style={{ background: 'var(--primary)' }}
=======
                style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
                style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
                style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))' }}
>>>>>>> parent of 8775d9b (редизайн)
              >
                <Icon name="Sparkles" size={26} style={{ color: '#fff' }} />
              </div>
              <h2 className="font-display text-[22px] font-bold mb-3" style={{ color: 'var(--ink)' }}>
                <RichText>{lessonTheory[theoryIdx].heading}</RichText>
              </h2>
              <p className="text-[15px] leading-relaxed mb-5" style={{ color: 'var(--ink-soft)' }}>
                <RichText>{lessonTheory[theoryIdx].text}</RichText>
              </p>
              {lessonTheory[theoryIdx].image && (
                <img
                  src={lessonTheory[theoryIdx].image}
                  alt={lessonTheory[theoryIdx].imageAlt || lessonTheory[theoryIdx].heading}
                  loading="lazy"
                  className="block w-full rounded-2xl mb-5 object-contain max-h-[420px] border"
                  style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                  onError={(e) => { e.currentTarget.parentElement?.removeChild(e.currentTarget) }}
                />
              )}
              {(lessonTheory[theoryIdx].latex || lessonTheory[theoryIdx].formula) && (
                <div
                  className="rounded-2xl py-5 text-center"
                  style={{ background: 'var(--surface-muted)' }}
                >
                  <Formula
                    latex={lessonTheory[theoryIdx].latex}
                    fallback={lessonTheory[theoryIdx].formula}
                    size="lg"
                    color="var(--primary)"
                  />
                </div>
              )}
            </motion.div>
          )}

          {phase === 'tasks' && revealTask && (
            <motion.div
              key={`reveal-${revealTask.id}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.25 }}
            >
              <div className="flex items-center gap-2 mb-4">
                <Icon name="X" size={18} style={{ color: 'var(--coral)' }} />
                <span className="font-bold text-[14px]" style={{ color: 'var(--coral)' }}>Правильный ответ</span>
              </div>
              <p className="font-display text-[18px] font-bold mb-4"><RichText>{revealTask.question}</RichText></p>
              <TaskImage task={revealTask} />
              {revealTask.type === 'input' && (
                <div className="rounded-2xl py-4 text-center font-mono-num text-[20px] font-bold mb-3" style={{ background: 'var(--surface-muted)', color: 'var(--mint)' }}>
                  <RichText>{revealTask.correct}</RichText>
                </div>
              )}
              {revealTask.type === 'choice' && (
                <div className="rounded-2xl py-4 px-4 text-center font-bold mb-3" style={{ background: 'var(--surface-muted)', color: 'var(--mint)' }}>
                  <RichText>{revealTask.options[revealTask.correct]}</RichText>
                </div>
              )}
              {revealTask.type === 'truefalse' && (
                <div className="rounded-2xl py-4 px-4 text-center font-bold mb-3" style={{ background: 'var(--surface-muted)', color: 'var(--mint)' }}>
                  {revealTask.correct ? 'Верно' : 'Неверно'}
                </div>
              )}
              {(revealTask.latex || revealTask.formula) && (
                <div className="rounded-2xl py-3 text-center" style={{ background: 'rgba(79,93,255,0.08)' }}>
                  <Formula latex={revealTask.latex} fallback={revealTask.formula} color="var(--primary)" />
                </div>
              )}
            </motion.div>
          )}

          {phase === 'tasks' && !revealTask && activeTask && TaskComponent && (
            <motion.div
              key={`task-${activeTask.id}-${attempts}-${taskRetryKey}`}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              <TaskComponent task={activeTask} hintLevel={hintLevel} deferFormula onAnswer={handleAnswer} />

              {pendingCorrect !== null && (
                <>
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-4 p-3 rounded-2xl flex items-center gap-3"
                    style={{
                      background: pendingCorrect ? 'rgba(31,190,114,0.08)' : 'rgba(255,90,110,0.08)',
                    }}
                  >
                    {!pendingCorrect && <img src="/mascot/sad.webp" alt="Квант поддерживает после ошибки" className="w-14 h-14 object-contain shrink-0" />}
                    {pendingCorrect && <Icon name="CheckCircle2" size={18} style={{ color: 'var(--mint)' }} className="shrink-0" />}
                    <p className="text-[13px]" style={{ color: pendingCorrect ? 'var(--ink)' : 'var(--ink-soft)' }}>
                      <RichText>{pendingCorrect
                        ? activeTask?.hint || 'Верно! Так держать.'
                        : (wrongPhrase || 'Ничего страшного — попробуй ещё раз.')}</RichText>
                    </p>
                  </motion.div>

                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {phase === 'tasks' && revealTask && (
        <div className="sticky bottom-0 z-20 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]" style={{ background: 'var(--bg)' }}>
          <button onClick={handleRevealContinue} className="w-full py-3.5 rounded-2xl font-bold text-white flex items-center justify-center gap-2" style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}>
            Понятно, дальше <Icon name="ChevronRight" size={18} />
          </button>
        </div>
      )}

      {phase === 'tasks' && !revealTask && pendingCorrect !== null && (
        <div className="sticky bottom-0 z-20 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]" style={{ background: 'var(--bg)' }}>
          <button
            onClick={handleContinue}
            className="w-full py-3.5 rounded-2xl font-bold text-white flex items-center justify-center gap-2"
            style={{ background: pendingCorrect ? 'var(--mint)' : 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
          >
            {pendingCorrect ? 'Верно! Далее' : 'Далее'} <Icon name="ChevronRight" size={18} />
          </button>
        </div>
      )}

      {phase === 'theory' && (
        <div className="sticky bottom-0 z-20 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]" style={{ background: 'var(--bg)' }}>
          <button
            onClick={advanceTheory}
            className="w-full py-3.5 rounded-2xl font-bold text-white flex items-center justify-center gap-2"
            style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
          >
            {theoryIdx + 1 < lessonTheory.length ? 'Дальше' : 'К заданиям'}
            <Icon name="ChevronRight" size={18} />
          </button>
        </div>
      )}

      {rewardStep === 'stats' && currentLessonResult && (
        <RewardModal
          result={currentLessonResult}
          onContinue={() => advanceReward('stats')}
        />
      )}

      {rewardStep === 'streak' && currentLessonResult && (
        <StreakUpOverlay
          streak={currentLessonResult.newStreak}
          onDone={() => advanceReward('streak')}
        />
      )}

      {rewardStep === 'section' && sectionCompleteNotice && (
        <SectionCompleteModal
          notice={sectionCompleteNotice}
          onTakeTest={() => {
            clearLessonResult()
            clearSectionCompleteNotice()
            setRewardStep(null)
            navigate('/tests', { state: { openTestId: sectionCompleteNotice.testId } })
          }}
          onSkip={() => advanceReward('section')}
        />
      )}

      {rewardStep === 'ad' && (
        <AdModal
          mode={pendingAd || 'donation'}
          onClose={() => advanceReward('ad')}
        />
      )}
    </div>
  )
}
