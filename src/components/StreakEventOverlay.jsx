import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import Icon from './Icon'
import Mascot from './Mascot'

export default function StreakEventOverlay({ event, onDone }) {
  const frozen = event.kind === 'frozen'
  const reducedMotion = useReducedMotion()
  const color = frozen ? '#3F678B' : '#96451F'
  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="streak-event-title"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 text-center text-white"
      style={{ background: frozen ? 'linear-gradient(160deg, #3F678B, #243442)' : 'linear-gradient(160deg, #96451F, #3B2B23)' }}
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="relative mb-4">
        <Mascot pose={frozen ? 'happy' : 'sad'} size={150} alt="" animate={!reducedMotion} />
        <motion.span
          aria-hidden="true"
          className="absolute -right-4 top-1 flex h-12 w-12 items-center justify-center rounded-full bg-white/20"
          initial={reducedMotion ? false : { scale: 0, rotate: -35, opacity: 0 }}
          animate={frozen ? { scale: 1, rotate: 0, opacity: 1 } : { scale: 1, rotate: 12, opacity: 0.65 }}
          transition={{ type: reducedMotion ? 'tween' : 'spring', delay: reducedMotion ? 0 : 0.2 }}
        >
          <Icon name={frozen ? 'Snowflake' : 'Flame'} size={30} />
        </motion.span>
      </div>
      <h2 id="streak-event-title" className="font-display text-[25px] font-bold">
        {frozen ? 'Стрик заморожен' : 'Стрик прервался'}
      </h2>
      <motion.p
        className="mt-2 font-mono-num text-[40px] font-bold leading-none"
        initial={reducedMotion ? false : { y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
      >
        {frozen ? event.streak : <><span className="text-white/60 line-through">{event.streak}</span> → 0</>}
      </motion.p>
      <p className="mt-3 max-w-[280px] text-sm text-white/85">
        {frozen ? 'Заморозка сохранила твою серию. День добавится после следующего занятия.' : 'Можно начать новую серию с одного короткого занятия.'}
      </p>
      <button type="button" autoFocus onClick={onDone} className="mt-7 rounded-2xl bg-white px-8 py-3.5 text-sm font-bold" style={{ color }}>
        Продолжить
      </button>
    </motion.div>,
    document.body,
  )
}
