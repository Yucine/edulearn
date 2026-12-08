import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import Icon from './Icon'

export default function AddSubjectPicker({ onboardedSubjects, onPick, onClose }) {
  const subjects = useAppStore((s) => s.subjects)
  const remaining = subjects.filter((s) => !onboardedSubjects.includes(s.id))

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-end justify-center"
        style={{ background: 'rgba(20,20,50,0.42)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="w-full max-w-[430px] rounded-t-[28px] p-6 pb-8"
          style={{ background: 'var(--surface)' }}
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-10 h-1.5 rounded-full mx-auto mb-5" style={{ background: 'var(--border)' }} />
          <p className="font-display text-[18px] font-bold mb-4">Добавить предмет</p>
          <div className="grid grid-cols-2 gap-3">
            {remaining.map((s) => (
              <button
                key={s.id}
                onClick={() => onPick(s.id)}
                className="rounded-2xl p-4 flex flex-col items-center gap-2 border-2"
                style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
              >
                <Icon name={s.icon} size={26} style={{ color: s.color }} />
                <span className="font-semibold text-[13px] text-center">{s.name}</span>
              </button>
            ))}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
