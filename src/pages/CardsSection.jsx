import MaterialLoadState from '../components/MaterialLoadState'
import { useMaterialContent } from '../utils/useMaterialContent'
import RichText from '../components/RichText'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import { getFlashcards } from '../data/flashcards'
import { syncTelegramBackButton } from '../utils/telegram'
import Formula from '../components/Formula'
import Icon from '../components/Icon'
import ConfirmExitModal from '../components/ConfirmExitModal'
import PreviewSheet from '../components/PreviewSheet'
import ReportButton from '../components/ReportButton'
import MaterialListItem from '../components/MaterialListItem'

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5)
}

// Помечает в сторе, что прямо сейчас идёт "живая" сессия карточек — нужно
// для предупреждения при попытке выйти (клик по вкладке "Материалы" и т.п.)
// Плюс — общая логика подтверждения выхода с несохранённым прогрессом.
// То же самое всплывающее окно и та же логика, что и на экране урока
function useGameSession(done, onExit) {
  const setActiveGameSession = useAppStore((s) => s.setActiveGameSession)
  const clearActiveGameSession = useAppStore((s) => s.clearActiveGameSession)
  const [showConfirm, setShowConfirm] = useState(false)

  useEffect(() => {
    if (done) {
      clearActiveGameSession()
      return
    }
    setActiveGameSession('cards')
    return () => clearActiveGameSession()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  const requestExit = () => {
    if (done) {
      onExit()
    } else {
      setShowConfirm(true)
    }
  }

  // Внутри Telegram Mini App системная кнопка "Назад" ведёт себя так же,
  // как крестик/стрелка назад на экране — с тем же предупреждением
  useEffect(() => {
    return syncTelegramBackButton(true, requestExit)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  return { showConfirm, setShowConfirm, requestExit }
}

const SESSION_SIZE = 20
const MATCH_DURATION = 60

// Раздел "Карточки" внутри объединённой страницы "Материалы" — предмет
// выбирается снаружи (общий переключатель на всю страницу материалов)
export default function CardsSection({ subjectId, onDepthChange }) {
  const [topicId, setTopicId] = useState(null)
  const [session, setSession] = useState(null)
  const mode = session?.mode // null | 'flip' | 'match'
  useMaterialContent(subjectId, 'flashcards')

  const subjectData = getFlashcards(subjectId)
  const topic = session?.topic || subjectData.topics.find((t) => t.id === topicId) || null

  // При смене предмета снаружи сбрасываем выбор темы/режима
  useEffect(() => {
    setTopicId(null)
    setSession(null)
  }, [subjectId])

  // Сообщаем наружу, когда открыта конкретная тема — родитель прячет
  // заголовок "Материалы" и переключатель, показывая только этот экран
  useEffect(() => {
    onDepthChange?.(Boolean(topic))
  }, [topic, onDepthChange])

  return (
    <div>
      {!topic && !subjectData.topics.length && <MaterialLoadState subject={subjectId} kind="flashcards" empty="Карточек пока нет." />}
      {!topic && <TopicSelect subjectData={subjectData} onSelect={setTopicId} />}
      {topic && !mode && <ModeSelect topic={topic} onSelect={(mode) => setSession({ mode, topic })} onBack={() => setTopicId(null)} />}
      {topic && mode === 'flip' && <FlipMode topic={topic} subjectId={subjectId} onExit={() => setSession(null)} />}
      {topic && mode === 'match' && <MatchMode topic={topic} subjectId={subjectId} onExit={() => setSession(null)} />}
    </div>
  )
}

function TopicSelect({ subjectData, onSelect }) {
  return (
    <div className="flex flex-col gap-2.5">
      {subjectData.topics.map((t) => (
        <MaterialListItem key={t.id} title={t.title} subtitle={`Карточки · ${t.cards.length}`} onClick={() => onSelect(t.id)} />
      ))}
    </div>
  )
}

function ModeSelect({ topic, onSelect, onBack }) {
  const bestFlip = useAppStore((s) => s.user.bestFlashcardFlipByTopic[topic.id])
  const bestMatch = useAppStore((s) => s.user.bestFlashcardMatchByTopic[topic.id])
  const [previewMode, setPreviewMode] = useState(null) // 'flip' | 'match' | null

  const sessionCardCount = Math.min(SESSION_SIZE, topic.cards.length)

  return (
    <div className="flex flex-col gap-3">
      <button onClick={onBack} className="flex items-center gap-1 text-[13px] font-semibold mb-1" style={{ color: 'var(--ink-soft)' }}>
        <Icon name="ChevronLeft" size={16} /> <RichText>{topic.title}</RichText>
      </button>

      <button
        onClick={() => setPreviewMode('flip')}
        className="rounded-2xl p-5 text-left"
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
        <Icon name="LayoutGrid" size={26} style={{ color: '#fff' }} />
        <p className="font-display font-bold text-[17px] text-white mt-2">Флеш-карточки</p>
        <p className="text-[12.5px] text-white/80 mt-0.5">Переворачивай и отмечай, знал ли ты формулу</p>
        {bestFlip && (
          <p className="text-[11.5px] text-white/70 mt-2">Лучший результат: {bestFlip.known}/{bestFlip.total}</p>
        )}
      </button>

      <button
        onClick={() => setPreviewMode('match')}
        data-tour-target="match-mode-button"
        className="rounded-2xl p-5 text-left border-2"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <Icon name="Timer" size={26} style={{ color: 'var(--secondary)' }} />
        <p className="font-display font-bold text-[17px] mt-2">Соотнесение на время</p>
        <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>4 формулы слева, 4 определения справа — за 60 секунд</p>
        {bestMatch && (
          <p className="text-[11.5px] mt-2" style={{ color: 'var(--ink-faint)' }}>
            Лучший результат: {bestMatch.correct} пар, {bestMatch.errors} ошибок
          </p>
        )}
      </button>

      {previewMode === 'flip' && (
        <PreviewSheet
          badge="Карточки"
          subtitle={topic.title}
          title="Флеш-карточки"
          description="Переворачивай карточку и отмечай, знал ли ты формулу"
          stats={[
            { icon: 'LayoutGrid', label: `${sessionCardCount} карточек` },
            { icon: 'Gem', label: '+3 кристалла', color: 'var(--cyan)' },
          ]}
          startLabel="Начать"
          onClose={() => setPreviewMode(null)}
          onStart={() => {
            onSelect('flip')
            setPreviewMode(null)
          }}
        />
      )}

      {previewMode === 'match' && (
        <PreviewSheet
          badge="Карточки"
          subtitle={topic.title}
          title="Соотнесение на время"
          description="4 формулы слева, 4 определения справа — успей за 60 секунд"
          stats={[
            { icon: 'Timer', label: '60 секунд' },
            { icon: 'Gem', label: '+5 кристаллов', color: 'var(--cyan)' },
          ]}
          startLabel="Начать"
          onClose={() => setPreviewMode(null)}
          onStart={() => {
            onSelect('match')
            setPreviewMode(null)
          }}
        />
      )}
    </div>
  )
}

// ------------------------- FLIP MODE -------------------------
function FlipMode({ topic, subjectId, onExit }) {
  const submitResult = useAppStore((s) => s.submitFlashcardFlipResult)
  const session = useMemo(() => shuffle(topic.cards).slice(0, Math.min(SESSION_SIZE, topic.cards.length)), [topic])
  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState(0)
  const [done, setDone] = useState(false)
  const [outcome, setOutcome] = useState(null)
  const [transitioning, setTransitioning] = useState(false)
  const { showConfirm, setShowConfirm, requestExit } = useGameSession(done, onExit)

  const card = session[idx]

  // Сначала переворачиваем карточку обратно (лицом), и только когда анимация
  // переворота завершится — подставляем следующую карточку. Иначе на долю
  // секунды успевает мелькнуть ответ следующей карточки во время переворота.
  const mark = (didKnow) => {
    if (transitioning) return
    const finalKnown = didKnow ? known + 1 : known
    if (didKnow) setKnown(finalKnown)
    setTransitioning(true)
    setFlipped(false)
    setTimeout(() => {
      if (idx + 1 >= session.length) {
        setDone(true)
        setOutcome(submitResult(topic.id, { known: finalKnown, total: session.length }))
      } else {
        setIdx((i) => i + 1)
      }
      setTransitioning(false)
    }, 160)
  }

  if (done) {
    return (
      <ResultCard
        title="Раунд завершён!"
        stats={[{ label: 'Знал(а)', value: `${known}/${session.length}` }]}
        gems={outcome?.earnedGems ?? 0}
        isImprovement={outcome?.isImprovement}
        isPerfect={outcome?.isPerfect}
        onExit={onExit}
      />
    )
  }

  return (
    <div>
      <ConfirmExitModal open={showConfirm} onConfirm={onExit} onCancel={() => setShowConfirm(false)} />
      <div className="relative flex items-center justify-between mb-4">
        <button onClick={requestExit}><Icon name="ChevronLeft" /></button>
        <span className="text-[12px] font-bold" style={{ color: 'var(--ink-soft)' }}>{idx + 1} / {session.length}</span>
        <div className="absolute right-12 top-1/2 -translate-y-1/2">
          <ReportButton key={card.id} source="flashcard" subjectId={subjectId} item={topic} task={card} />
        </div>
      </div>

      <div className="[perspective:1200px] mb-6" style={{ height: 220 }}>
        <motion.div
          onClick={() => !transitioning && setFlipped((f) => !f)}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.18 }}
          className="relative w-full h-full cursor-pointer"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div
            className="absolute inset-0 rounded-3xl flex flex-col items-center justify-center p-6 text-center"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
            style={{ background: 'var(--primary)', backfaceVisibility: 'hidden', boxShadow: 'var(--shadow-pop)' }}
=======
            style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))', backfaceVisibility: 'hidden', boxShadow: 'var(--shadow-pop)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
            style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))', backfaceVisibility: 'hidden', boxShadow: 'var(--shadow-pop)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
            style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))', backfaceVisibility: 'hidden', boxShadow: 'var(--shadow-pop)' }}
>>>>>>> parent of 8775d9b (редизайн)
          >
            <p className="text-white/70 text-[11px] font-bold uppercase tracking-wide mb-2"><RichText>{topic.title}</RichText></p>
            <AnimatePresence mode="wait">
              <motion.p
                key={card.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.08 }}
                className="font-display font-bold text-[19px] text-white"
              >
                <RichText>{card.name}</RichText>
              </motion.p>
            </AnimatePresence>
            <p className="text-white/60 text-[11.5px] mt-4">Нажми, чтобы перевернуть</p>
          </div>
          <div
            className="absolute inset-0 rounded-3xl flex flex-col items-center justify-center p-6"
            style={{ background: 'var(--surface)', border: '2px solid var(--border)', backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={card.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.08 }}
              >
                <Formula latex={card.latex} fallback={card.formula} size="lg" color="var(--primary)" />
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>

      {flipped ? (
        <div className="flex gap-3">
          <button onClick={() => mark(false)} className="flex-1 py-3.5 rounded-2xl font-bold" style={{ background: 'rgba(255,90,110,0.1)', color: 'var(--coral)' }}>
            Не знал
          </button>
          <button onClick={() => mark(true)} className="flex-1 py-3.5 rounded-2xl font-bold" style={{ background: 'rgba(31,190,114,0.1)', color: 'var(--mint)' }}>
            Знал
          </button>
        </div>
      ) : (
        <p className="text-center text-[12.5px]" style={{ color: 'var(--ink-faint)' }}>Переверни карточку, чтобы увидеть формулу</p>
      )}
    </div>
  )
}

// ------------------------- MATCH MODE -------------------------
// Строго: слева карточки-формулы, справа — карточки-определения, никакого
// перемешивания в одну колонку. Размер партии = min(4, карточек в теме)
function MatchMode({ topic, subjectId, onExit }) {
  const submitResult = useAppStore((s) => s.submitFlashcardMatchResult)
  const markTourVisited = useAppStore((s) => s.markTourVisited)
  const batchSize = Math.min(4, topic.cards.length)
  const pool = useRef(shuffle(topic.cards))
  const poolIdx = useRef(0)

  const [leftCards, setLeftCards] = useState([]) // формулы
  const [rightCards, setRightCards] = useState([]) // определения
  const [selectedLeft, setSelectedLeft] = useState(null)
  const [selectedRight, setSelectedRight] = useState(null)
  const [matchedIds, setMatchedIds] = useState([])
  const [matchedLeftIds, setMatchedLeftIds] = useState([])
  const [matchedRightIds, setMatchedRightIds] = useState([])
  const [correctCount, setCorrectCount] = useState(0)
  const [errors, setErrors] = useState(0)
  const [wrongFlash, setWrongFlash] = useState([])
  const [timeLeft, setTimeLeft] = useState(MATCH_DURATION)
  const [done, setDone] = useState(false)
  const [outcome, setOutcome] = useState(null)
  const startedAt = useRef(Date.now())
  const { showConfirm, setShowConfirm, requestExit } = useGameSession(done, onExit)

  const loadNextBatch = () => {
    const picked = []
    for (let i = 0; i < batchSize; i++) {
      if (poolIdx.current >= pool.current.length) {
        pool.current = shuffle(topic.cards)
        poolIdx.current = 0
      }
      picked.push(pool.current[poolIdx.current])
      poolIdx.current += 1
    }
    setLeftCards(shuffle(picked))
    setRightCards(shuffle(picked))
    setMatchedIds([])
    setMatchedLeftIds([])
    setMatchedRightIds([])
  }

  useEffect(() => {
    loadNextBatch()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic])

  // Отмечаем "ученик открыл режим соотнесения" сразу при входе — так
  // подсказка гида не будет всплывать заново, даже если раунд не доигран
  // до конца (полное прохождение отдельно отмечается в finish() ниже и
  // по-настоящему продвигает тур дальше)
  useEffect(() => {
    markTourVisited('pick-match')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (done) return
    if (timeLeft <= 0) {
      finish()
      return
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, done])

  useEffect(() => {
    if (!done && leftCards.length > 0 && matchedIds.length === leftCards.length) {
      loadNextBatch()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedIds])

  const finish = () => {
    if (done) return
    setDone(true)
    setOutcome(submitResult(topic.id, { correct: correctCount, errors, timeMs: Date.now() - startedAt.current }))
    markTourVisited('materials')
  }

  const answerKey = (value) => String(value ?? '').trim().toLocaleLowerCase('ru').replace(/ё/g, 'е')
  const answerValue = (item) => answerKey(item.matchGroup ?? item.answer ?? item.formula ?? item.latex ?? item.expr)

  const connectCards = (left, right) => {
    if (!left || !right || done || matchedLeftIds.includes(left.id) || matchedRightIds.includes(right.id)) return
    if (answerValue(left) === answerValue(right)) {
      setCorrectCount((c) => c + 1)
      setMatchedIds((m) => [...m, right.id])
      setMatchedLeftIds((m) => [...m, left.id])
      setMatchedRightIds((m) => [...m, right.id])
    } else {
      setErrors((e) => e + 1)
      setWrongFlash([left.id, right.id])
      setTimeout(() => setWrongFlash([]), 350)
    }
    setSelectedLeft(null)
    setSelectedRight(null)
  }

  const pickLeft = (card) => {
    if (done || matchedLeftIds.includes(card.id)) return
    if (selectedRight) connectCards(card, selectedRight)
    else { setSelectedLeft(card); setSelectedRight(null) }
  }

  const pickRight = (card) => {
    if (done || matchedRightIds.includes(card.id)) return
    if (selectedLeft) connectCards(selectedLeft, card)
    else { setSelectedRight(card); setSelectedLeft(null) }
  }

  if (done) {
    return (
      <ResultCard
        title="Время вышло!"
        stats={[
          { label: 'Верных пар', value: correctCount },
          { label: 'Ошибок', value: errors },
        ]}
        gems={outcome?.earnedGems ?? 0}
        isImprovement={outcome?.isImprovement}
        isPerfect={outcome?.isPerfect}
        onExit={onExit}
      />
    )
  }

  return (
    <div>
      <ConfirmExitModal open={showConfirm} onConfirm={onExit} onCancel={() => setShowConfirm(false)} />
      <div className="flex items-center justify-between mb-4">
        <button onClick={requestExit}><Icon name="ChevronLeft" /></button>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono-num font-bold text-[13px]" style={{ background: timeLeft <= 10 ? 'rgba(255,90,110,0.12)' : 'var(--surface-muted)', color: timeLeft <= 10 ? 'var(--coral)' : 'var(--ink)' }}>
          <Icon name="Timer" size={15} /> {timeLeft}с
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Левая колонка — строго формулы */}
        <div className="flex flex-col gap-2.5">
          <AnimatePresence>
            {leftCards.map((card) => {
              const isDone = matchedLeftIds.includes(card.id)
              const isSelected = selectedLeft?.id === card.id
              const isWrong = wrongFlash.includes(card.id) && wrongFlash[0] === card.id
              return (
                <motion.div
                  key={card.id}
                  layout
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: isDone ? 0.35 : 1, scale: 1, x: isWrong ? [0, -6, 6, -4, 4, 0] : 0 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  className="relative"
                >
                  <button
                    onClick={() => pickLeft(card)}
                    disabled={isDone}
                    className="flex min-h-[76px] w-full items-center justify-center rounded-2xl border-2 p-3.5 text-center"
                    style={{
                      borderColor: isDone ? 'var(--mint)' : isSelected ? 'var(--primary)' : 'var(--border)',
                      background: isDone ? 'rgba(31,190,114,0.08)' : isSelected ? 'rgba(79,93,255,0.08)' : 'var(--surface)',
                    }}
                  >
                    <Formula latex={card.expr || card.latex} fallback={card.formula} size="sm" color="var(--secondary-dark)" />
                  </button>
                  <div className="absolute right-0 top-0">
                    <ReportButton source="flashcard" subjectId={subjectId} item={topic} task={card} />
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>

        {/* Правая колонка — строго определения */}
        <div className="flex flex-col gap-2.5">
          <AnimatePresence>
            {rightCards.map((card) => {
              const isDone = matchedRightIds.includes(card.id) // блокируем только выбранную карточку; дубликаты ответа остаются доступны
              const isSelected = selectedRight?.id === card.id
              const isWrong = wrongFlash.includes(card.id) && wrongFlash[1] === card.id
              return (
                <motion.button
                  key={card.id}
                  layout
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: isDone ? 0.35 : 1, scale: 1, x: isWrong ? [0, -6, 6, -4, 4, 0] : 0 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  onClick={() => pickRight(card)}
                  disabled={isDone}
                  className="rounded-2xl p-3.5 min-h-[76px] flex items-center justify-center text-center border-2"
                  style={{
                    borderColor: isDone ? 'var(--mint)' : isSelected ? 'var(--primary)' : 'var(--border)',
                    background: isDone ? 'rgba(31,190,114,0.08)' : isSelected ? 'rgba(79,93,255,0.08)' : 'var(--surface)',
                  }}
                >
                  <span className="text-[12.5px] font-semibold"><RichText>{card.name}</RichText></span>
                </motion.button>
              )
            })}
          </AnimatePresence>
        </div>
      </div>

      <div className="flex justify-center gap-4 mt-5 text-[12.5px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
        <span>Пар найдено: {correctCount}</span>
        <span>Ошибок: {errors}</span>
      </div>
    </div>
  )
}

function ResultCard({ title, stats, gems, isImprovement, isPerfect, onExit }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl p-7 text-center"
      style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}
    >
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
      <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center mb-4" style={{ background: 'var(--mint)' }}>
=======
      <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center mb-4" style={{ background: 'linear-gradient(135deg, var(--mint), #17A862)' }}>
>>>>>>> parent of 8775d9b (редизайн)
=======
      <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center mb-4" style={{ background: 'linear-gradient(135deg, var(--mint), #17A862)' }}>
>>>>>>> parent of 8775d9b (редизайн)
=======
      <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center mb-4" style={{ background: 'linear-gradient(135deg, var(--mint), #17A862)' }}>
>>>>>>> parent of 8775d9b (редизайн)
        <Icon name="Sparkles" size={28} style={{ color: '#fff' }} />
      </div>
      <h2 className="font-display text-[20px] font-bold mb-1">{title}</h2>
      <p className="text-[12.5px] mb-4" style={{ color: 'var(--ink-soft)' }}>
        {isPerfect ? 'Идеально — все верно!' : isImprovement ? 'Новый личный рекорд!' : 'Хорошая попытка, пробуй ещё!'}
      </p>
      <div className="flex justify-center gap-4 mb-5">
        {stats.map((s) => (
          <div key={s.label}>
            <p className="font-mono-num font-bold text-[24px]" style={{ color: 'var(--primary)' }}>{s.value}</p>
            <p className="text-[11.5px]" style={{ color: 'var(--ink-soft)' }}>{s.label}</p>
          </div>
        ))}
      </div>

      {gems > 0 ? (
        <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-bold mb-6" style={{ background: 'rgba(23,184,196,0.1)', color: 'var(--cyan)' }}>
          <Icon name="Gem" size={16} /> +{gems} кристаллов
        </div>
      ) : !isPerfect ? (
        <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-bold mb-6" style={{ background: 'var(--surface-muted)', color: 'var(--ink-faint)' }}>
          Побей рекорд, чтобы получить кристаллы
        </div>
      ) : (
        <div className="mb-6" />
      )}

      <button onClick={onExit} className="w-full py-3.5 rounded-2xl font-bold text-white" style={{ background: 'var(--primary)' }}>
        Готово
      </button>
    </motion.div>
  )
}
