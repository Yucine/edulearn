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

export default function RewardModal({ result, onContinue, elapsed, correct, total }) {
  if (!result) return null

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center px-6"
      style={{ background: 'rgba(21,25,34,0.55)' }}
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
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 12 }}
          className="w-24 h-24 rounded-3xl mx-auto flex items-center justify-center mb-3"
          style={{ background: 'var(--blue-soft)', boxShadow: 'var(--shadow-pop)' }}
        >
          <Mascot pose="excited" size={112}/>
        </motion.div>

        <h2 className="font-display text-[24px] font-bold mb-1">Урок пройден!</h2>
        <p className="text-[13px] mb-5" style={{ color: 'var(--ink-soft)' }}>{encouragement(result.accuracy)}</p>

        <div className="reward-summary"><p>Награда за урок</p><strong>+{result.earnedPoints} XP</strong><strong>+{result.earnedGems} ◈</strong></div>
        <dl className="reward-metrics">
          <div><dt>С первого раза</dt><dd>{correct}/{total}</dd></div>
          <div><dt>Время</dt><dd>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</dd></div>
          <div><dt>Точность</dt><dd>{result.accuracy}%</dd></div>
        </dl>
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
