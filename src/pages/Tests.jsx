import ProgressBar from '../components/ProgressBar'
import MaterialLoadState from '../components/MaterialLoadState'
import { useMaterialContent } from '../utils/useMaterialContent'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import { getTests } from '../data/tests'
import { primeContent } from '../utils/courseCache'
import { syncTelegramBackButton } from '../utils/telegram'
import Icon from '../components/Icon'
import ConfirmExitModal from '../components/ConfirmExitModal'
import PreviewSheet from '../components/PreviewSheet'
import ReportButton from '../components/ReportButton'
import ChoiceTask from '../components/tasks/ChoiceTask'
import InputTask from '../components/tasks/InputTask'
import TrueFalseTask from '../components/tasks/TrueFalseTask'

const TASK_COMPONENTS = { choice: ChoiceTask, input: InputTask, truefalse: TrueFalseTask }

export default function Tests() {
  const user = useAppStore((s) => s.user)
  const subjects = useAppStore((s) => s.subjects)
  const navigate = useNavigate()
  const location = useLocation()
  const [activeTest, setActiveTest] = useState(null)
  const [previewTest, setPreviewTest] = useState(null) // тест, для которого сейчас показано превью перед стартом
  const [filter, setFilter] = useState(null)
  const activeSubject = user.onboardedSubjects.includes(filter) && subjects.some((s) => s.id === filter) ? filter : user.subject
  const allowedSubjects = subjects.filter((s) => user.onboardedSubjects.includes(s.id))
    .sort((a, b) => Number(b.id === activeSubject) - Number(a.id === activeSubject))
  useMaterialContent(activeSubject, 'tests')

  // Если сюда пришли из уведомления "раздел закрыт — пройди тест" (см.
  // SectionCompleteModal), сразу открываем превью нужного теста
  useEffect(() => {
    const wantedId = location.state?.openTestId
    if (!wantedId) return
    let active = true
    const openPreview = async () => {
      await primeContent(user.subject, 'tests')
      if (!active) return
      const current = getTests(user.subject).tests.find((item) => item.id === wantedId)
      if (current) setPreviewTest({ ...current, subjectId: user.subject })
      else {
        await Promise.all(subjects.map(({ id }) => primeContent(id, 'tests')))
        if (!active) return
        for (const { id } of subjects) {
          const test = getTests(id).tests.find((item) => item.id === wantedId)
          if (test) {
            setPreviewTest({ ...test, subjectId: id })
            break
          }
        }
      }
      navigate(location.pathname, { replace: true, state: {} })
    }
    void openPreview()
    return () => { active = false }
  }, [location.pathname, location.state?.openTestId, navigate, subjects, user.subject])

  // Список тестов всегда относится к выбранному предмету. Доступ к разделу
  // тестов глобально открывается после полного завершения любой темы любого предмета.
  const allTests = getTests(activeSubject).tests

  if (activeTest && subjects.some(({ id }) => id === activeTest.subjectId)) {
    return <TestRunner test={activeTest} subjectId={activeTest.subjectId} onExit={() => setActiveTest(null)} />
  }

  return (
    <div className="section-page pt-4 pb-4">
      <div className="px-4">
        <h1 className="font-display text-[22px] font-bold mb-1">Тесты</h1>
        <p className="text-[13px] mb-4" style={{ color: 'var(--ink-soft)' }}>
          Пробные тесты в формате экзамена — без подсказок, на время
        </p>
      </div>

      <div className="catalog-heading"><h2>{subjects.find((s) => s.id === activeSubject)?.name}</h2><p>Доступно тестов · {allTests.length}</p></div>
      {allowedSubjects.length > 1 && <div className="filter-tabs">{allowedSubjects.map((s) => <button key={s.id} aria-pressed={activeSubject === s.id} onClick={() => setFilter(s.id)}>{s.name}</button>)}</div>}
      <div className="test-catalog px-4 flex flex-col gap-2.5">
        {!allTests.length && <MaterialLoadState subject={activeSubject} kind="tests" empty="Тестов пока нет." />}
        {allTests.map((test) => {
          const best = user.bestTestScoreByTest[test.id]
          const locked = false // все тесты доступны обоим тарифам
          return (
            <button
              key={test.id}
              disabled={!test.tasks.length}
              onClick={() => (locked ? navigate('/profile', { state: { openSubscription: true } }) : setPreviewTest({ ...test, subjectId: activeSubject }))}
              className="rounded-2xl p-4 text-left relative"
              style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)', opacity: locked ? 0.7 : 1 }}
            >
              <div className="flex items-center justify-between mb-1">
                <p className="font-bold text-[15px] flex items-center gap-1.5">
                  {test.title}
                  {locked && <Icon name="Lock" size={13} style={{ color: 'var(--ink-faint)' }} />}
                </p>
                <Icon name="ChevronRight" size={18} style={{ color: 'var(--ink-faint)' }} />
              </div>
              <p className="text-[12px] mb-2" style={{ color: 'var(--ink-soft)' }}>{test.description}</p>
              <div className="flex items-center gap-3 text-[11.5px]" style={{ color: 'var(--ink-faint)' }}>
                <span className="flex items-center gap-1"><Icon name="Timer" size={13} /> {test.timeLimitMin} мин</span>
                <span className="flex items-center gap-1"><Icon name="Target" size={13} /> {test.tasks.length} заданий</span>
                {!test.tasks.length && <span>Пока нет заданий</span>}
                {!locked && best && (
                  <span className="flex items-center gap-1 font-bold" style={{ color: 'var(--mint)' }}>
                    <Icon name="Trophy" size={13} /> лучший результат {best.correct}/{best.total}
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>

      {previewTest && subjects.some(({ id }) => id === previewTest.subjectId) && (
        <PreviewSheet
          badge="Пробный тест"
          subtitle={`${previewTest.tasks.length} заданий`}
          title={previewTest.title}
          description={previewTest.description}
          stats={[
            { icon: 'Timer', label: `${previewTest.timeLimitMin} мин` },
            { icon: 'Star', label: `до +${previewTest.tasks.length * 2} очков`, color: 'var(--primary)' },
          ]}
          startLabel="Начать тест"
          onClose={() => setPreviewTest(null)}
          onStart={() => {
            setActiveTest(previewTest)
            setPreviewTest(null)
          }}
        />
      )}
    </div>
  )
}

function TestRunner({ test, subjectId, onExit }) {
  const submitTestResult = useAppStore((s) => s.submitTestResult)
  const setActiveGameSession = useAppStore((s) => s.setActiveGameSession)
  const clearActiveGameSession = useAppStore((s) => s.clearActiveGameSession)
  const [idx, setIdx] = useState(0)
  const [pendingCorrect, setPendingCorrect] = useState(null)
  const [answers, setAnswers] = useState(() => Array(test.tasks.length).fill(null)) // ответ по индексу задания
  const [timeLeft, setTimeLeft] = useState(test.timeLimitMin * 60)
  const [done, setDone] = useState(false)
  const [outcome, setOutcome] = useState(null)
  const [expandedIdx, setExpandedIdx] = useState(null)
  const [showConfirm, setShowConfirm] = useState(false)

  const task = test.tasks[idx]
  const TaskComponent = task ? TASK_COMPONENTS[task.type] : null

  // Помечаем в сторе, что идёт "живой" тест — нужно для предупреждения при
  // попытке выйти из приложения через другую вкладку навигации
  useEffect(() => {
    if (done) {
      clearActiveGameSession()
      return
    }
    setActiveGameSession('test')
    return () => clearActiveGameSession()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  const requestExit = () => {
    if (done) onExit()
    else setShowConfirm(true)
  }

  // Внутри Telegram Mini App системная кнопка "Назад" ведёт себя так же,
  // как крестик на экране — с тем же предупреждением о прогрессе
  useEffect(() => {
    return syncTelegramBackButton(true, requestExit)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  useEffect(() => {
    if (done) return
    if (timeLeft <= 0) {
      finish(answers)
      return
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, done])

  const finish = (finalAnswers) => {
    if (done) return
    setDone(true)
    const correctCount = finalAnswers.filter((a) => a?.correct).length
    setOutcome(submitTestResult(test.id, { correct: correctCount, total: test.tasks.length }))
  }

  const handleAnswer = (correct) => {
    if (pendingCorrect !== null) return
    setPendingCorrect(correct)
  }

  const handleContinue = () => {
    const finalAnswers = [...answers]
    finalAnswers[idx] = { task, correct: pendingCorrect }
    setAnswers(finalAnswers)
    setPendingCorrect(null)
    const nextUnanswered = finalAnswers.findIndex((a) => !a)
    if (nextUnanswered < 0) finish(finalAnswers)
    else setIdx(nextUnanswered)
  }

  // Enter подтверждает текущее задание, как и клик по кнопке "Далее"
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Enter' && pendingCorrect !== null) handleContinue()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCorrect, idx, answers])

  if (done) {
    const completedAnswers = answers.filter(Boolean)
    const correctCount = completedAnswers.filter((a) => a.correct).length
    const topics = new Map()
    test.tasks.forEach((task, i) => {
      const title = task.topicTitle?.trim() || (typeof task.topic === 'string' && task.topic.trim()) || 'Задания без указанной темы'
      const group = topics.get(title) || { correct: 0, total: 0 }
      group.total++
      if (answers[i]?.correct) group.correct++
      topics.set(title, group)
    })
    const pct = Math.round((test.tasks.length ? correctCount / test.tasks.length : 0) * 100)
    return (
      <div className="px-4 pt-8 pb-8 flex flex-col items-center text-center">
        <div className="result-hero"><h2>Результат теста</h2><p>{test.title}</p><strong>{pct}%</strong><p>{correctCount} из {test.tasks.length} заданий</p></div>
        <section className="topic-results">
          <h2>Разбор по темам</h2>
          {Array.from(topics, ([title, group]) => (
            <div className="panel" key={title}>
              <b>{title}</b><span>{group.correct}/{group.total}</span>
              <ProgressBar label={title} value={group.correct} total={group.total}/>
              {group.correct < group.total && <p>Стоит повторить · {group.total - group.correct} из {group.total} заданий. Разбор доступен ниже.</p>}
            </div>
          ))}
        </section>
        {outcome?.earnedGems > 0 ? (
          <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-bold mb-6" style={{ background: 'var(--blue-soft)', color: 'var(--cyan)' }}>
            <Icon name="Gem" size={16} /> +{outcome.earnedGems} кристаллов
          </div>
        ) : (
          <p className="text-[12.5px] mb-6" style={{ color: 'var(--ink-faint)' }}>Побей свой рекорд, чтобы получить кристаллы</p>
        )}

        <div className="w-full text-left mb-6">
          <p className="font-bold text-[14px] mb-2.5">Сводка по заданиям</p>
          <div className="flex flex-col gap-2">
            {test.tasks.map((task, idx) => answers[idx] || { task, correct: false, skipped: true }).map((a) => {
              const i = test.tasks.findIndex((t) => t.id === a.task.id)
              const isExpanded = expandedIdx === i
              return (
                <div key={a.task.id + i} className="rounded-2xl overflow-hidden" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
                  <div className="relative">
                    <button
                      onClick={() => setExpandedIdx(isExpanded ? null : i)}
                      className="flex w-full min-w-0 items-center gap-3 p-3.5 text-left"
                    >
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                        style={{ background: a.correct ? 'var(--blue-soft)' : 'var(--gold-soft)' }}
                      >
                        <Icon name={a.correct ? 'Check' : 'X'} size={15} style={{ color: a.correct ? 'var(--mint)' : 'var(--coral)' }} />
                      </div>
                      <p className="flex-1 min-w-0 truncate pr-8 text-[13px] font-semibold">Задание {i + 1}{a.skipped ? ' · Пропущено' : ''}: {a.task.question}</p>
                      <Icon name={isExpanded ? 'ChevronLeft' : 'ChevronRight'} size={16} style={{ color: 'var(--ink-faint)', transform: isExpanded ? 'rotate(-90deg)' : 'rotate(90deg)' }} />
                    </button>
                    <div className="absolute right-8 top-1/2 -translate-y-1/2">
                      <ReportButton source="test" subjectId={subjectId} item={test} task={a.task} />
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="px-3.5 pb-3.5">
                      {a.task.solution && a.task.solution.length > 0 && (
                        <div className="rounded-xl p-3 mb-2.5" style={{ background: 'var(--lilac-soft)', border: '1px solid var(--lilac-soft)' }}>
                          <p className="font-bold text-[12px] mb-2 flex items-center gap-1.5" style={{ color: 'var(--secondary)' }}>
                            <Icon name="Lightbulb" size={14} /> Решение
                          </p>
                          <ol className="flex flex-col gap-1.5">
                            {a.task.solution.map((step, si) => (
                              <li key={si} className="flex gap-2 text-[12.5px]" style={{ color: 'var(--ink-soft)' }}>
                                <span className="font-bold shrink-0" style={{ color: 'var(--secondary)' }}>{si + 1}.</span>
                                {step}
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                      <div className="rounded-xl py-2 px-3 text-[12.5px] font-bold" style={{ background: 'var(--blue-soft)', color: 'var(--mint)' }}>
                        Правильный ответ: {a.task.type === 'choice' ? a.task.options[a.task.correct] : a.task.type === 'truefalse' ? (a.task.correct ? 'Верно' : 'Неверно') : a.task.correct}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <button onClick={onExit} className="w-full max-w-[300px] py-3.5 rounded-2xl font-bold text-white" style={{ background: 'var(--primary)' }}>
          К списку тестов
        </button>
      </div>
    )
  }

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, '0')
  const ss = String(timeLeft % 60).padStart(2, '0')

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)' }}>
      <ConfirmExitModal open={showConfirm} onConfirm={onExit} onCancel={() => setShowConfirm(false)} />
      <div className="px-4 pt-4 pb-2 flex items-center gap-3">
        <button onClick={requestExit} className="shrink-0">
          <Icon name="X" size={22} style={{ color: 'var(--ink-soft)' }} />
        </button>
        <div className="relative flex-1">
          <div className="h-2.5 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
            <motion.div className="h-full rounded-full" style={{ background: 'var(--primary)' }} animate={{ width: `${((idx + 1) / test.tasks.length) * 100}%` }} transition={{ duration: 0.3 }} />
          </div>
          {task && (
            <div className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-full" style={{ background: 'var(--bg)' }}>
              <ReportButton key={task.id} source="test" subjectId={subjectId} item={test} task={task} />
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 font-mono-num font-bold text-[12.5px] shrink-0" style={{ color: timeLeft <= 60 ? 'var(--coral)' : 'var(--ink-soft)' }}>
          <Icon name="Timer" size={14} /> {mm}:{ss}
        </div>
      </div>

      <div className="flex-1 px-5 py-5">
        <AnimatePresence mode="wait">
          {task && TaskComponent && (
            <motion.div
              key={task.id}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              <TaskComponent task={task} hintLevel={0} onAnswer={handleAnswer} hideFeedback />

              {pendingCorrect !== null && (
                <motion.button
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={handleContinue}
                  className="w-full mt-5 py-3.5 rounded-2xl font-bold text-white flex items-center justify-center gap-2"
                  style={{ background: 'var(--primary)' }}
                >
                  {answers.every((a, i) => i === idx ? true : Boolean(a)) ? 'Завершить тест' : 'Сохранить и далее'}
                  <Icon name="ChevronRight" size={18} />
                </motion.button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="sticky bottom-0 px-4 py-3 border-t" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
        <p className="text-[10.5px] mb-2 text-center" style={{ color: 'var(--ink-soft)' }}>Номера заданий · {answers.filter(Boolean).length} из {test.tasks.length} отвечено</p>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {test.tasks.map((t, i) => { const answered = Boolean(answers[i]) || (i === idx && pendingCorrect !== null); const current = i === idx; return <button key={t.id} onClick={() => { if (pendingCorrect !== null) { const next = [...answers]; next[idx] = { task, correct: pendingCorrect }; setAnswers(next); setPendingCorrect(null) } setIdx(i) }} className="shrink-0 w-9 h-9 rounded-xl text-xs font-bold" style={{ background: current ? 'var(--primary)' : answered ? 'var(--blue-soft)' : 'var(--surface-muted)', color: current ? '#fff' : answered ? 'var(--mint)' : 'var(--ink-soft)', border: current ? '2px solid var(--primary)' : '1px solid var(--border)' }}>{i + 1}</button> })}
        </div>
      </div>
    </div>
  )
}
