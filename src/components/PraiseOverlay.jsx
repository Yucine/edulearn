import { motion, AnimatePresence } from 'framer-motion'
import Icon from './Icon'

const COLORS = ['#4A2B70', '#6A4A8A', '#1FBE72', '#FFB020']

// Быстрая похвала на весь экран (как в Duolingo) — вспыхивает и сама гаснет,
// не перехватывает клики, чтобы не мешать нажатию на "Далее"
export default function PraiseOverlay({ text }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.div
          className="fixed inset-0 z-[58] flex items-center justify-center pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            className="absolute inset-0"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
            style={{ background: 'var(--orange-soft)' }}
=======
            style={{ background: 'radial-gradient(circle at center, rgba(79,93,255,0.16), transparent 65%)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
            style={{ background: 'radial-gradient(circle at center, rgba(79,93,255,0.16), transparent 65%)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
            style={{ background: 'radial-gradient(circle at center, rgba(79,93,255,0.16), transparent 65%)' }}
>>>>>>> parent of 8775d9b (редизайн)
          />

          {Array.from({ length: 8 }).map((_, i) => (
            <motion.div
              key={i}
              className="absolute rounded-full"
              style={{ width: 8, height: 8, background: COLORS[i % COLORS.length], top: '50%', left: '50%' }}
              initial={{ opacity: 1, x: 0, y: 0, scale: 0 }}
              animate={{
                opacity: 0,
                scale: 1,
                x: Math.cos((i / 8) * Math.PI * 2) * 130,
                y: Math.sin((i / 8) * Math.PI * 2) * 130,
              }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
          ))}

          <motion.div
            initial={{ scale: 0.4, rotate: -8 }}
            animate={{ scale: [0.4, 1.15, 1], rotate: 0 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="flex flex-col items-center gap-2"
          >
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
              style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
=======
              style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))', boxShadow: 'var(--shadow-pop)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
              style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))', boxShadow: 'var(--shadow-pop)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
              style={{ background: 'linear-gradient(135deg, var(--primary), var(--secondary))', boxShadow: 'var(--shadow-pop)' }}
>>>>>>> parent of 8775d9b (редизайн)
            >
              <Icon name="Sparkles" size={30} style={{ color: '#fff' }} />
            </div>
            <p className="font-display font-bold text-[26px]" style={{ color: 'var(--primary)' }}>
              {text}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
