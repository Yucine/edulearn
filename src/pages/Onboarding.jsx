import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'
import { calcWeeklyPlan, calcGradeGoalPlan, calcExamGoalPlan } from '../utils/dates'
import { getTelegramUser } from '../utils/telegram'
import { getDevTelegramId, api } from '../utils/api'
import subjects from '../data/subjects.json'
import Icon from '../components/Icon'
import Mascot from '../components/Mascot'

const GOALS = [
  { id: 'gaps', title: 'Закрыть пробелы', desc: 'Разобраться в темах, которые вызывают трудности', icon: 'Target' },
  { id: 'grades', title: 'Повысить отметку в школе', desc: 'Подтянуть текущую успеваемость', icon: 'TrendingUp' },
  { id: 'exam', title: 'Подготовиться к ЦТ/ЦЭ', desc: 'Системная подготовка к главному испытанию', icon: 'Trophy' },
]

const STEP_WELCOME = 0
const STEP_INTRO = 1
const STEP_SUBJECTS = 2
const STEP_GOAL = 3
const STEP_DETAIL = 4
const STEP_PLAN = 5
const STEP_NAME = 6
const STEP_REMINDER = 7

// Маскот-гид сопровождает весь онбординг репликами — тот же кот, что ведёт
// пользователя по приложению после регистрации (см. TourGuide)
function MascotBubble({ children }) {
  return (
    <div className="flex items-start gap-3 mb-7">
      <div
        className="w-14 h-14 flex items-center justify-center shrink-0"
      >
        <Mascot pose="thinking" size={64} />
      </div>
      <div
        className="rounded-2xl rounded-tl-sm px-4 py-3 flex-1"
        style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}
      >
        <p className="text-[14px] leading-snug" style={{ color: 'var(--ink)' }}>{children}</p>
      </div>
    </div>
  )
}

export default function Onboarding() {
  const navigate = useNavigate()
  const completeOnboarding = useAppStore((s) => s.completeOnboarding)
  // В реальном Telegram-клиенте данные пользователя приходят сразу.
  // Единственное исключение — локальная разработка через
  // ?devTelegramId=... (см. src/utils/api.js): тогда синтезируем
  // минимальный объект, чтобы шаг с ручным вводом имени не показывался
  // и там, где ждём настоящий Telegram-клиент
  const [telegramUser] = useState(() => getTelegramUser() || (getDevTelegramId() ? { id: getDevTelegramId(), first_name: 'Dev', username: 'dev_user' } : null))

  const [step, setStep] = useState(STEP_WELCOME)
  const [selectedSubject, setSelectedSubject] = useState(null)
  const [goal, setGoal] = useState(null)
  const [minutes, setMinutes] = useState(15)
  const [currentGrade, setCurrentGrade] = useState(5)
  const [desiredGrade, setDesiredGrade] = useState(8)
  const [hasTakenRt, setHasTakenRt] = useState(null) // true | false | null
  const [rtScore, setRtScore] = useState(40)
  const [expectedScore, setExpectedScore] = useState(70)
  const [name, setName] = useState(() =>
    telegramUser ? `${telegramUser.first_name || ''} ${telegramUser.last_name || ''}`.trim() : ''
  )

  const next = () => setStep((s) => s + 1)

  const startingScore = hasTakenRt ? rtScore : 40

  const calculatedPlan =
    goal === 'grades'
      ? calcGradeGoalPlan(currentGrade, desiredGrade)
      : goal === 'exam'
      ? calcExamGoalPlan(startingScore, expectedScore)
      : calcWeeklyPlan(minutes)
  const plan = { ...calculatedPlan, lessonsPerDay: Math.max(5, Math.min(20, calculatedPlan.lessonsPerDay)), lessonsPerWeek: Math.max(5, Math.min(20, calculatedPlan.lessonsPerDay)) * 7 }

  const finish = (finalName) => {
    completeOnboarding({
      name: (finalName ?? name).trim() || 'Ученик',
      subjects: [selectedSubject],
      goal,
      minutesPerDay: goal === 'gaps' ? minutes : undefined,
      currentGrade: goal === 'grades' ? currentGrade : undefined,
      desiredGrade: goal === 'grades' ? desiredGrade : undefined,
      expectedScore: goal === 'exam' ? expectedScore : undefined,
      startingScore: goal === 'exam' ? startingScore : undefined,
      telegramId: telegramUser?.id ?? null,
      telegramUsername: telegramUser?.username ?? null,
    })
    navigate('/dashboard')
  }

  return (
    <div className="min-h-screen flex flex-col px-6 py-8 md:px-10 md:py-10 md:max-w-[1000px] md:mx-auto md:w-full" style={{ background: 'linear-gradient(180deg, #F0EAF6, var(--bg) 40%)' }}>
      {step > STEP_WELCOME && (
        <div className="flex gap-1.5 mb-6">
          {(telegramUser
            ? [STEP_INTRO, STEP_SUBJECTS, STEP_GOAL, STEP_DETAIL, STEP_PLAN, STEP_REMINDER]
            : [STEP_INTRO, STEP_SUBJECTS, STEP_GOAL, STEP_DETAIL, STEP_PLAN, STEP_NAME]
          ).map((s) => (
            <div key={s} className="flex-1 h-1.5 rounded-full" style={{ background: step >= s ? 'var(--primary)' : 'var(--border)' }} />
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        {step === STEP_WELCOME && (
          <motion.div key="welcome" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} className="flex-1 flex flex-col">
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <motion.div
                initial={{ scale: 0.6, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 200, damping: 12 }}
                className="w-28 h-28 flex items-center justify-center mb-5"
              >
                <Mascot pose="confident" size={118} animate />
              </motion.div>
              <h1 className="font-display text-[26px] font-bold mb-3">Привет, меня зовут Квант!</h1>
              <p className="text-[15px] leading-relaxed max-w-[320px]" style={{ color: 'var(--ink-soft)' }}>
                Я твой путеводитель в мир науки и знаний. Прежде чем начнём учиться, нам нужно познакомиться.
              </p>
            </div>
            <button onClick={next} className="w-full py-4 rounded-2xl font-bold text-white text-[15px]" style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}>
              Начать
            </button>
          </motion.div>
        )}

        {step === STEP_INTRO && (
          <motion.div key="intro" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} className="flex-1 flex flex-col">
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <motion.div
                initial={{ scale: 0.6, rotate: 10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 200, damping: 12 }}
                className="w-28 h-28 flex items-center justify-center mb-5"
              >
                <Mascot pose="excited" size={118} animate />
              </motion.div>
              <h1 className="font-display text-[24px] font-bold mb-3">Добро пожаловать в Гамму</h1>
              <p className="text-[15px] leading-relaxed mb-2 max-w-[320px]" style={{ color: 'var(--ink-soft)' }}>
                Короткие уроки, карточки с формулами, пробные тесты и лига с друзьями — всё в одном приложении, в игровом формате.
              </p>
              <p className="text-[15px] leading-relaxed max-w-[320px]" style={{ color: 'var(--ink-soft)' }}>
                Задам пару вопросов, чтобы составить план именно под тебя — и начнём!
              </p>
            </div>
            <button onClick={next} className="w-full py-4 rounded-2xl font-bold text-white text-[15px]" style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}>
              Дальше
            </button>
          </motion.div>
        )}

        {step === STEP_SUBJECTS && (
          <motion.div key="subjects" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>С какого предмета начнём? Остальные предметы можно будет добавить позже прямо на странице уроков.</MascotBubble>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
              {subjects.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setSelectedSubject(s.id); next() }}
                  className="rounded-2xl p-4 flex flex-col items-center gap-2 border-2"
                  style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                >
                  <Icon name={s.icon} size={28} style={{ color: s.color }} />
                  <span className="font-semibold text-[13.5px] text-center">{s.name}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {step === STEP_GOAL && (
          <motion.div key="goal" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>Отлично! А какая у тебя главная цель? От этого зависит, как я построю твой план занятий.</MascotBubble>
            <div className="flex flex-col gap-3">
              {GOALS.map((g) => (
                <button
                  key={g.id}
                  onClick={() => { setGoal(g.id); next() }}
                  className="rounded-2xl p-4 flex items-center gap-3 border-2 text-left"
                  style={{ borderColor: goal === g.id ? 'var(--primary)' : 'var(--border)', background: 'var(--surface)' }}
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

        {step === STEP_DETAIL && goal === 'gaps' && (
          <motion.div key="detail-gaps" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>Сколько времени в день ты готов уделять занятиям? Даже 5 минут в день приближают к цели, если заниматься регулярно.</MascotBubble>
            <div className="flex-1 flex flex-col items-center justify-center">
              <motion.p key={minutes} initial={{ scale: 1.2 }} animate={{ scale: 1 }} className="font-mono-num font-bold text-[52px] mb-6" style={{ color: 'var(--primary)' }}>
                {minutes} <span className="text-[20px]" style={{ color: 'var(--ink-soft)' }}>мин</span>
              </motion.p>
              <input type="range" min={5} max={30} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="w-full" style={{ accentColor: 'var(--primary)' }} />
              <div className="flex justify-between w-full text-[11px] mt-1" style={{ color: 'var(--ink-faint)' }}>
                <span>5 мин</span>
                <span>30 мин</span>
              </div>
            </div>
            <button onClick={next} className="w-full py-4 rounded-2xl font-bold text-white text-[15px]" style={{ background: 'var(--primary)' }}>Дальше</button>
          </motion.div>
        )}

        {step === STEP_DETAIL && goal === 'grades' && (
          <motion.div key="detail-grades" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>Какая у тебя текущая отметка в школе и какую хочешь получить? Считаем по 10-балльной системе.</MascotBubble>
            <div className="flex-1 flex flex-col gap-6 justify-center">
              <GradePicker label="Текущая отметка" value={currentGrade} onChange={setCurrentGrade} color="var(--ink-soft)" />
              <GradePicker label="Желаемая отметка" value={desiredGrade} onChange={setDesiredGrade} color="var(--primary)" min={currentGrade} />
            </div>
            <button
              onClick={next}
              disabled={desiredGrade <= currentGrade}
              className="w-full py-4 rounded-2xl font-bold text-white text-[15px] disabled:opacity-40"
              style={{ background: 'var(--primary)' }}
            >
              Дальше
            </button>
          </motion.div>
        )}

        {step === STEP_DETAIL && goal === 'exam' && (
          <motion.div key="detail-exam" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            {hasTakenRt === null ? (
              <>
                <MascotBubble>Готовимся к ЦТ/ЦЭ — серьёзно! Ты уже сдавал репетиционное тестирование (РТ)?</MascotBubble>
                <div className="flex gap-3">
                  <button onClick={() => setHasTakenRt(true)} className="flex-1 py-4 rounded-2xl font-bold border-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>Да, сдавал</button>
                  <button onClick={() => setHasTakenRt(false)} className="flex-1 py-4 rounded-2xl font-bold border-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>Ещё нет</button>
                </div>
              </>
            ) : (
              <>
                <MascotBubble>
                  {hasTakenRt
                    ? 'Какой балл ты получил на РТ? А какой балл хочешь получить на самом ЦТ/ЦЭ?'
                    : 'Раз ты ещё не сдавал РТ, возьмём стартовый балл 40 — это средний уровень. Какой балл ты хочешь получить на ЦТ/ЦЭ?'}
                </MascotBubble>
                <div className="flex-1 flex flex-col gap-6 justify-center">
                  {hasTakenRt && <ScorePicker label="Твой балл на РТ" value={rtScore} onChange={setRtScore} color="var(--ink-soft)" />}
                  <ScorePicker label="Желаемый балл на ЦТ/ЦЭ" value={expectedScore} onChange={setExpectedScore} color="var(--primary)" min={hasTakenRt ? rtScore : 40} />
                </div>
                <button onClick={next} className="w-full py-4 rounded-2xl font-bold text-white text-[15px]" style={{ background: 'var(--primary)' }}>Дальше</button>
              </>
            )}
          </motion.div>
        )}

        {step === STEP_PLAN && (
          <motion.div key="plan" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>
              {telegramUser
                ? `Готово, ${name || 'друг'}! Вот план, который я составил — двигайся по нему, и результат не заставит себя ждать. А теперь перейдём к учёбе!`
                : 'Готово! Вот план, который я для тебя составил — двигайся по нему, и результат не заставит себя ждать. А теперь перейдём к учёбе!'}
            </MascotBubble>
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="rounded-3xl px-8 py-6 mb-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
                <p className="font-mono-num font-bold text-[40px]" style={{ color: 'var(--primary)' }}>{plan.lessonsPerDay}</p>
                <p className="text-[13px] font-semibold" style={{ color: 'var(--ink-soft)' }}>уроков в день (~{plan.lessonsPerWeek} в неделю)</p>
              </div>
              <p className="text-[12.5px] max-w-[280px]" style={{ color: 'var(--ink-faint)' }}>
                План подстроится по ходу занятий — если будешь заниматься больше или меньше запланированного
              </p>
            </div>
            <button
              onClick={() => (telegramUser ? next() : finish())}
              className="w-full py-4 rounded-2xl font-bold text-white text-[15px]"
              style={{ background: 'var(--primary)' }}
            >
              {telegramUser ? 'Дальше' : 'Погнали учиться!'}
            </button>
          </motion.div>
        )}

        {step === STEP_REMINDER && telegramUser && (
          <motion.div key="reminder" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>Давай не будем забывать об учёбе! Я могу каждый день присылать тебе напоминание в 18:00 по московскому времени.</MascotBubble>
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="w-24 h-24 rounded-3xl flex items-center justify-center mb-5" style={{ background: 'var(--surface)' }}>
                <Icon name="Bell" size={42} style={{ color: 'var(--primary)' }} />
              </div>
              <p className="font-display font-bold text-[30px] mb-2">18:00</p>
              <p className="text-[13px] max-w-[280px]" style={{ color: 'var(--ink-soft)' }}>
                Если не хочешь выбирать отдельное время, напоминание всё равно будет приходить в 18:00. Позже его можно отключить в профиле.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <button
                onClick={async () => { await api.setReminderEnabled(true); finish() }}
                className="w-full py-4 rounded-2xl font-bold text-white text-[15px]"
                style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
              >
                Да, напоминай каждый день
              </button>
              <button
                onClick={() => finish()}
                className="w-full py-3 rounded-2xl font-semibold text-[13px]"
                style={{ background: 'var(--surface-muted)', color: 'var(--ink-soft)' }}
              >
                Не выбирать время — оставить 18:00
              </button>
            </div>
          </motion.div>
        )}

        {step === STEP_NAME && (
          <motion.div key="name" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex-1 flex flex-col">
            <MascotBubble>Последний вопрос — как тебя зовут? Это имя увидят в личном кабинете и таблице лидеров.</MascotBubble>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Введи имя"
              className="w-full px-4 py-3.5 rounded-2xl border-2 text-[16px] font-semibold outline-none mb-8"
              style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
            />
            <div className="flex-1" />
            <button
              onClick={() => finish()}
              disabled={!name.trim()}
              className="w-full py-4 rounded-2xl font-bold text-white text-[15px] disabled:opacity-40"
              style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
            >
              Погнали учиться!
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function GradePicker({ label, value, onChange, color, min = 1 }) {
  return (
    <div>
      <p className="text-[12.5px] font-semibold mb-2" style={{ color: 'var(--ink-soft)' }}>{label}</p>
      <div className="flex items-center gap-3">
        <button
          onClick={() => onChange(Math.max(min, value - 1))}
          className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-[20px]"
          style={{ background: 'var(--surface-muted)' }}
        >
          −
        </button>
        <div className="flex-1 text-center font-mono-num font-bold text-[32px]" style={{ color }}>{value}</div>
        <button
          onClick={() => onChange(Math.min(10, value + 1))}
          className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-[20px]"
          style={{ background: 'var(--surface-muted)' }}
        >
          +
        </button>
      </div>
    </div>
  )
}

function ScorePicker({ label, value, onChange, color, min = 0 }) {
  return (
    <div>
      <p className="text-[12.5px] font-semibold mb-2" style={{ color: 'var(--ink-soft)' }}>{label}</p>
      <div className="flex items-center gap-3">
        <button
          onClick={() => onChange(Math.max(min, value - 5))}
          className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-[20px]"
          style={{ background: 'var(--surface-muted)' }}
        >
          −
        </button>
        <div className="flex-1 text-center font-mono-num font-bold text-[32px]" style={{ color }}>{value}</div>
        <button
          onClick={() => onChange(Math.min(100, value + 5))}
          className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-[20px]"
          style={{ background: 'var(--surface-muted)' }}
        >
          +
        </button>
      </div>
    </div>
  )
}
