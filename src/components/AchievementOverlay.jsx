import { useEffect } from 'react'
import { motion } from 'framer-motion'
import Icon from './Icon'
import Mascot from './Mascot'

const ACHIEVEMENT_POSES = ['excited', 'happy', 'idea', 'confident', 'chasing']

export default function AchievementOverlay({ achievement, onDone }) {
  // Автоматически закрывается через 10 секунд, даже если не нажать кнопку
  useEffect(() => {
    if (!achievement) return
    const t = setTimeout(onDone, 10000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [achievement])

  if (!achievement) return null
  const poseIndex = [...String(achievement.id || achievement.name || 'achievement')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % ACHIEVEMENT_POSES.length
  const mascotPose = ACHIEVEMENT_POSES[poseIndex]

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center px-6"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
      style={{ background: 'var(--hero)' }}
=======
      style={{ background: 'linear-gradient(180deg, #6A4A8A, #4A2B70)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: 'linear-gradient(180deg, #6A4A8A, #4A2B70)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: 'linear-gradient(180deg, #6A4A8A, #4A2B70)' }}
>>>>>>> parent of 8775d9b (редизайн)
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {Array.from({ length: 10 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full"
          style={{ width: 6, height: 6, background: '#fff', top: '42%', left: '50%' }}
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
        animate={{ scale: [0.3, 1.12, 1], rotate: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-36 h-36 flex items-center justify-center"
      >
        <Mascot pose={mascotPose} size={140} />
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
        className="text-white/80 font-bold text-[13px] uppercase tracking-wide mt-6"
      >
        Достижение открыто
      </motion.p>
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55 }}
        className="font-display font-bold text-white text-[24px] mt-1 text-center"
      >
        {achievement.name}
      </motion.p>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="text-white/85 text-[14px] mt-2 text-center max-w-[280px]"
      >
        {achievement.description}
      </motion.p>

      {(achievement.earnedGems || achievement.earnedPoints) && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="flex gap-2.5 mt-5"
        >
          {achievement.earnedPoints > 0 && (
            <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-full font-bold text-[13.5px]" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}>
              <Icon name="Star" size={15} /> +{achievement.earnedPoints}
            </div>
          )}
          {achievement.earnedGems > 0 && (
            <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-full font-bold text-[13.5px]" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}>
              <Icon name="Gem" size={15} /> +{achievement.earnedGems}
            </div>
          )}
        </motion.div>
      )}

      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1 }}
        onClick={onDone}
        className="mt-8 px-8 py-3.5 rounded-2xl font-bold text-[15px]"
        style={{ background: '#fff', color: 'var(--secondary)' }}
      >
        Круто!
      </motion.button>
    </motion.div>
  )
}
