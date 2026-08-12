import { motion, AnimatePresence } from 'framer-motion'
import Icon from './Icon'

// Тот же визуальный паттерн, что и превью урока перед стартом (LessonPreviewSheet) —
// используется для тестов и режимов карточек, чтобы вход везде выглядел одинаково
export default function PreviewSheet({ badge, subtitle, title, description, stats, onClose, onStart, startLabel = 'Начать' }) {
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

          {(badge || subtitle) && (
            <div className="flex items-center gap-2 mb-1">
              {badge && (
                <span
                  className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
                >
                  {badge}
                </span>
              )}
              {subtitle && (
                <span className="text-[12px]" style={{ color: 'var(--ink-soft)' }}>
                  {subtitle}
                </span>
              )}
            </div>
          )}

          <h2 className="font-display text-[22px] font-bold mb-1" style={{ color: 'var(--ink)' }}>
            {title}
          </h2>
          {description && (
            <p className="text-[13px] mb-3" style={{ color: 'var(--ink-soft)' }}>{description}</p>
          )}

          <div className="flex gap-3 mb-6 mt-3">
            {stats.map((s) => (
              <div key={s.label} className="flex-1 rounded-2xl p-3 flex flex-col items-center gap-1" style={{ background: 'var(--surface-muted)' }}>
                <Icon name={s.icon} size={18} style={{ color: s.color || 'var(--ink-soft)' }} />
                <span className="text-[13px] font-bold text-center">{s.label}</span>
              </div>
            ))}
          </div>

          <button
            onClick={onStart}
            className="w-full rounded-2xl py-3.5 text-center font-bold text-white"
            style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
          >
            {startLabel}
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
