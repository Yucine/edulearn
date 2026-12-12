import { preloadSubject } from '../utils/courseCache'
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import { calcWeeklyPlan, calcGradeGoalPlan, calcExamGoalPlan } from '../utils/dates'
import Icon from './Icon'
import Mascot from './Mascot'

const GOALS = [
  { id: 'gaps', title: 'Закрыть пробелы', desc: 'Разобраться в темах, которые вызывают трудности', icon: 'Target' },
  { id: 'grades', title: 'Повысить отметку в школе', desc: 'Подтянуть текущую успеваемость', icon: 'TrendingUp' },
  { id: 'exam', title: 'Подготовиться к ЦТ/ЦЭ', desc: 'Системная подготовка к главному испытанию', icon: 'Trophy' },
]

function MascotBubble({ children }) {
  return (
    <div className="flex items-start gap-3 mb-6">
      <div
        className="w-14 h-14 flex items-center justify-center shrink-0"
      >
        <Mascot pose="thinking" size={64} />
      </div>
      <div className="rounded-2xl rounded-tl-sm px-4 py-3 flex-1" style={{ background: 'var(--surface-muted)' }}>
        <p className="text-[13.5px] leading-snug" style={{ color: 'var(--ink)' }}>{children}</p>
      </div>
    </div>
  )
}

// Короткая версия онбординга для НОВОГО предмета — та же логика цели/плана,
// что и при первом запуске приложения, но без приветствия и выбора имени
export default function SubjectOnboardingModal({ subjectId, onClose }) {
  useEffect(() => { void preloadSubject(subjectId) }, [subjectId])
  const completeSubjectOnboarding = useAppStore((s) => s.completeSubjectOnboarding)
  const subject = useAppStore((s) => s.subjects.find(({ id }) => id === subjectId))

  const [phase, setPhase] = useState('goal') // 'goal' | 'detail' | 'plan'
  const [goal, setGoal] = useState(null)
  const [minutes, setMinutes] = useState(15)
  const [currentGrade, setCurrentGrade] = useState(5)
  const [desiredGrade, setDesiredGrade] = useState(8)
  const [hasTakenRt, setHasTakenRt] = useState(null)
  const [rtScore, setRtScore] = useState(40)
  const [expectedScore, setExpectedScore] = useState(70)

  const startingScore = hasTakenRt ? rtScore : 40
  const plan =
    goal === 'grades'
      ? calcGradeGoalPlan(currentGrade, desiredGrade)
      : goal === 'exam'
      ? calcExamGoalPlan(startingScore, expectedScore)
      : calcWeeklyPlan(minutes)

  const finish = () => {
    completeSubjectOnboarding(subjectId, {
      goal,
      minutesPerDay: goal === 'gaps' ? minutes : undefined,
      currentGrade: goal === 'grades' ? currentGrade : undefined,
      desiredGrade: goal === 'grades' ? desiredGrade : undefined,
      expectedScore: goal === 'exam' ? expectedScore : undefined,
      startingScore: goal === 'exam' ? startingScore : undefined,
      lessonsPerWeek: plan.lessonsPerWeek,
      lessonsPerDay: plan.lessonsPerDay,
    })
    onClose()
  }

  return (
    <motion.div
      className="fixed inset-0 z-[55] flex flex-col px-6 py-8"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
      style={{ background: 'var(--bg)' }}
=======
      style={{ background: 'linear-gradient(180deg, #F0EAF6, var(--bg) 40%)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: 'linear-gradient(180deg, #F0EAF6, var(--bg) 40%)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: 'linear-gradient(180deg, #F0EAF6, var(--bg) 40%)' }}
>>>>>>> parent of 8775d9b (редизайн)
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
    >
      <div className="flex items-center gap-2 mb-6">
        <Icon name={subject?.icon} size={20} style={{ color: subject?.color }} />
        <p className="font-display font-bold text-[16px]">Новый предмет: {subject?.name}</p>
      </div>

      <AnimatePresence mode="wait">
        {phase === 'goal' && (
          <motion.div key="goal" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>Какая цель у тебя по предмету «{subject?.name}»? У каждого предмета план может быть свой.</MascotBubble>
            <div className="flex flex-col gap-3">
              {GOALS.map((g) => (
                <button
                  key={g.id}
                  onClick={() => { setGoal(g.id); setPhase('detail') }}
                  className="rounded-2xl p-4 flex items-center gap-3 border-2 text-left"
                  style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                >
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--surface-muted)' }}>
                    <Icon name={g.icon} size={20} style={{ color: 'var(--primary)' }} />
                  </div>
                  <div>
                    <p className="font-bold text-[14.5px]">{g.title}</p>
                    <p className="text-[12.5px]" style={{ color: 'var(--ink-soft)' }}>{g.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {phase === 'detail' && goal === 'gaps' && (
          <motion.div key="d-gaps" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>Сколько времени в день готов уделять этому предмету?</MascotBubble>
            <div className="flex-1 flex flex-col items-center justify-center">
              <p className="font-mono-num font-bold text-[48px] mb-6" style={{ color: 'var(--primary)' }}>
                {minutes} <span className="text-[18px]" style={{ color: 'var(--ink-soft)' }}>мин</span>
              </p>
              <input type="range" min={5} max={30} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="w-full" style={{ accentColor: 'var(--primary)' }} />
            </div>
            <button onClick={() => setPhase('plan')} className="w-full py-4 rounded-2xl font-bold text-white text-[15px]" style={{ background: 'var(--primary)' }}>Дальше</button>
          </motion.div>
        )}

        {phase === 'detail' && goal === 'grades' && (
          <motion.div key="d-grades" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>Текущая и желаемая отметка по 10-балльной системе?</MascotBubble>
            <div className="flex-1 flex flex-col gap-6 justify-center">
              <NumberPicker label="Текущая отметка" value={currentGrade} onChange={setCurrentGrade} color="var(--ink-soft)" min={1} max={10} />
              <NumberPicker label="Желаемая отметка" value={desiredGrade} onChange={setDesiredGrade} color="var(--primary)" min={currentGrade} max={10} />
            </div>
            <button
              onClick={() => setPhase('plan')}
              disabled={desiredGrade <= currentGrade}
              className="w-full py-4 rounded-2xl font-bold text-white text-[15px] disabled:opacity-40"
              style={{ background: 'var(--primary)' }}
            >
              Дальше
            </button>
          </motion.div>
        )}

        {phase === 'detail' && goal === 'exam' && (
          <motion.div key="d-exam" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            {hasTakenRt === null ? (
              <>
                <MascotBubble>Уже сдавал репетиционное тестирование (РТ) по этому предмету?</MascotBubble>
                <div className="flex gap-3">
                  <button onClick={() => setHasTakenRt(true)} className="flex-1 py-4 rounded-2xl font-bold border-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>Да, сдавал</button>
                  <button onClick={() => setHasTakenRt(false)} className="flex-1 py-4 rounded-2xl font-bold border-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>Ещё нет</button>
                </div>
              </>
            ) : (
              <>
                <MascotBubble>{hasTakenRt ? 'Твой балл на РТ и желаемый балл на ЦТ/ЦЭ?' : 'Стартовый балл возьмём 40. Какой балл хочешь получить?'}</MascotBubble>
                <div className="flex-1 flex flex-col gap-6 justify-center">
                  {hasTakenRt && <NumberPicker label="Балл на РТ" value={rtScore} onChange={setRtScore} color="var(--ink-soft)" min={0} max={100} step={5} />}
                  <NumberPicker label="Желаемый балл" value={expectedScore} onChange={setExpectedScore} color="var(--primary)" min={hasTakenRt ? rtScore : 40} max={100} step={5} />
                </div>
                <button onClick={() => setPhase('plan')} className="w-full py-4 rounded-2xl font-bold text-white text-[15px]" style={{ background: 'var(--primary)' }}>Дальше</button>
              </>
            )}
          </motion.div>
        )}

        {phase === 'plan' && (
          <motion.div key="plan" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>Готово! Вот план по предмету «{subject?.name}».</MascotBubble>
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="rounded-3xl px-8 py-6" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
                <p className="font-mono-num font-bold text-[36px]" style={{ color: 'var(--primary)' }}>{plan.lessonsPerDay}</p>
                <p className="text-[13px] font-semibold" style={{ color: 'var(--ink-soft)' }}>{plan.lessonsPerDay === 1 ? 'урок' : 'урока'} в день (~{plan.lessonsPerWeek} в неделю)</p>
              </div>
            </div>
            <button onClick={finish} className="w-full py-4 rounded-2xl font-bold text-white text-[15px]" style={{ background: 'var(--primary)' }}>
              Начать учить {subject?.name.toLowerCase()}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function NumberPicker({ label, value, onChange, color, min, max, step = 1 }) {
  return (
    <div>
      <p className="text-[12.5px] font-semibold mb-2" style={{ color: 'var(--ink-soft)' }}>{label}</p>
      <div className="flex items-center gap-3">
        <button onClick={() => onChange(Math.max(min, value - step))} className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-[20px]" style={{ background: 'var(--surface-muted)' }}>−</button>
        <div className="flex-1 text-center font-mono-num font-bold text-[32px]" style={{ color }}>{value}</div>
        <button onClick={() => onChange(Math.min(max, value + step))} className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-[20px]" style={{ background: 'var(--surface-muted)' }}>+</button>
      </div>
    </div>
  )
}
