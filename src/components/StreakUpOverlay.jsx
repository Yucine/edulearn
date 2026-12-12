import { useEffect } from 'react'
import { motion } from 'framer-motion'
import Mascot from './Mascot'

export default function StreakUpOverlay({ streak, onDone }) {
  // Автоматически закрывается через 10 секунд, даже если не нажать кнопку
  useEffect(() => {
    const t = setTimeout(onDone, 10000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center px-6"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
      style={{ background: 'var(--gold)' }}
=======
      style={{ background: 'linear-gradient(180deg, #FFB020, #FF7A45)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: 'linear-gradient(180deg, #FFB020, #FF7A45)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: 'linear-gradient(180deg, #FFB020, #FF7A45)' }}
>>>>>>> parent of 8775d9b (редизайн)
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Разлетающиеся искры вокруг огня */}
      {Array.from({ length: 10 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full"
          style={{ width: 6, height: 6, background: '#fff', top: '45%', left: '50%' }}
          initial={{ opacity: 1, x: 0, y: 0 }}
          animate={{
            opacity: 0,
            x: Math.cos((i / 10) * Math.PI * 2) * 160,
            y: Math.sin((i / 10) * Math.PI * 2) * 160,
          }}
          transition={{ duration: 1.1, delay: 0.25, ease: 'easeOut' }}
        />
      ))}

      <motion.div
        initial={{ scale: 0.3, rotate: -10 }}
        animate={{ scale: [0.3, 1.15, 1], rotate: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="w-36 h-36 flex items-end justify-center"
      >
        <Mascot pose="excited" size={148} />
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="font-mono-num font-bold text-white mt-3"
        style={{ fontSize: 56 }}
      >
        {streak}
      </motion.p>

      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.65 }}
        className="font-display font-bold text-white text-[22px] mt-1 text-center"
      >
        Стрик увеличен!
      </motion.p>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
        className="text-white/85 text-[14px] mt-1 text-center max-w-[280px]"
      >
        {streak} {streak === 1 ? 'день' : streak < 5 ? 'дня' : 'дней'} подряд — не дай серии прерваться!
      </motion.p>

      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1 }}
        onClick={onDone}
        className="mt-9 px-8 py-3.5 rounded-2xl font-bold text-[15px]"
        style={{ background: '#fff', color: '#FF7A45' }}
      >
        Продолжить
      </motion.button>
    </motion.div>
  )
}
