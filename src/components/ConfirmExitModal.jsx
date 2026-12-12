import { motion, AnimatePresence } from 'framer-motion'
import Icon from './Icon'

export default function ConfirmExitModal({ open, onConfirm, onCancel }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center px-6"
          style={{ background: 'rgba(20,20,50,0.5)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="w-full max-w-[320px] rounded-3xl p-6 text-center"
            style={{ background: 'var(--surface)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-4"
              style={{ background: 'rgba(255,90,110,0.12)' }}
            >
              <Icon name="X" size={26} style={{ color: 'var(--coral)' }} />
            </div>
            <h3 className="font-display text-[18px] font-bold mb-2">Прервать прохождение?</h3>
            <p className="text-[13.5px] mb-6" style={{ color: 'var(--ink-soft)' }}>
              Текущий прогресс не сохранится, если ты сейчас выйдешь.
            </p>
            <div className="flex gap-2.5">
              <button
                onClick={onCancel}
                className="flex-1 py-3 rounded-2xl font-bold text-[13.5px]"
                style={{ background: 'var(--surface-muted)', color: 'var(--ink)' }}
              >
                Остаться
              </button>
              <button
                onClick={onConfirm}
                className="flex-1 py-3 rounded-2xl font-bold text-[13.5px] text-white"
                style={{ background: 'var(--coral)' }}
              >
                Выйти
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
