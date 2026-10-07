import { motion } from 'framer-motion'
import Mascot from './Mascot'

const ENCOURAGEMENTS_HIGH = ['Блестяще! Ты почти не ошибался', 'Идеальный урок!', 'Так держать, ты в отличной форме']
const ENCOURAGEMENTS_MID = ['Хорошая работа!', 'Отличный прогресс', 'Ты справляешься всё лучше']
const ENCOURAGEMENTS_LOW = ['Урок пройден — это главное', 'Ошибки — часть обучения, продолжай!', 'В следующий раз получится ещё лучше']

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function encouragement(accuracy) {
  if (accuracy >= 85) return pick(ENCOURAGEMENTS_HIGH)
  if (accuracy >= 50) return pick(ENCOURAGEMENTS_MID)
  return pick(ENCOURAGEMENTS_LOW)
}

export default function RewardModal({ result, onContinue }) {
  if (!result) return null

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center px-6"
      style={{ background: 'rgba(20,20,50,0.55)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <motion.div
        initial={{ scale: 0.7, opacity: 0, y: 30 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="w-full max-w-[360px] rounded-[28px] p-7 text-center relative overflow-hidden"
        style={{ background: 'var(--surface)' }}
      >
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 12 }}
          className="w-24 h-24 rounded-3xl mx-auto flex items-end justify-center mb-3 overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #E8FFF2, #F2F0FF)', boxShadow: 'var(--shadow-pop)' }}
        >
          <Mascot pose={result.accuracy >= 85 ? 'happy' : 'confident'} size={104} animate />
        </motion.div>

        <h2 className="font-display text-[24px] font-bold mb-1">Урок пройден!</h2>
        <p className="text-[13px] mb-5" style={{ color: 'var(--ink-soft)' }}>{encouragement(result.accuracy)}</p>

        <div className="flex justify-center gap-2 mb-3">
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.28 }}
            className="flex-1 rounded-2xl py-2.5"
            style={{ background: 'var(--surface-muted)' }}
          >
            <p className="font-mono-num font-bold text-[18px]" style={{ color: 'var(--ink)' }}>{result.accuracy}%</p>
            <p className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-soft)' }}>точность</p>
          </motion.div>
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.36 }}
            className="flex-1 rounded-2xl py-2.5"
            style={{ background: 'rgba(79,93,255,0.1)' }}
          >
            <p className="font-mono-num font-bold text-[18px]" style={{ color: 'var(--primary)' }}>+{result.earnedPoints}</p>
            <p className="text-[10.5px] font-semibold" style={{ color: 'var(--primary)' }}>очков</p>
          </motion.div>
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.44 }}
            className="flex-1 rounded-2xl py-2.5"
            style={{ background: 'rgba(23,184,196,0.1)' }}
          >
            <p className="font-mono-num font-bold text-[18px]" style={{ color: 'var(--cyan)' }}>+{result.earnedGems}</p>
            <p className="text-[10.5px] font-semibold" style={{ color: 'var(--cyan)' }}>кристаллов</p>
          </motion.div>
        </div>

        <button
          onClick={onContinue}
          className="w-full mt-3 py-3.5 rounded-2xl font-bold text-white"
          style={{ background: 'var(--primary)' }}
        >
          Продолжить
        </button>
      </motion.div>
    </motion.div>
  )
}
