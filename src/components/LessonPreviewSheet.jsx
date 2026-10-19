import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Icon from './Icon'

const TYPE_LABELS = {
  new: 'Новая тема',
  reinforce: 'Закрепление',
  final: 'Итоговое занятие',
}

export default function LessonPreviewSheet({ lesson, status, reason, accuracy, onClose }) {
  const navigate = useNavigate()
  if (!lesson) return null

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

          <div className="flex items-center gap-2 mb-1">
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
            >
              {TYPE_LABELS[lesson.type]}
            </span>
            <span className="text-[12px]" style={{ color: 'var(--ink-soft)' }}>
              {lesson.topicTitle}
            </span>
          </div>

          <h2 className="font-display text-[22px] font-bold mb-4" style={{ color: 'var(--ink)' }}>
            {lesson.title}
          </h2>

          <div className="flex gap-3 mb-6">
            <div className="flex-1 rounded-2xl p-3 flex flex-col items-center gap-1" style={{ background: 'var(--surface-muted)' }}>
              <Icon name="Timer" size={18} style={{ color: 'var(--ink-soft)' }} />
              <span className="text-[13px] font-bold">{lesson.duration} мин</span>
            </div>
            <div className="flex-1 rounded-2xl p-3 flex flex-col items-center gap-1" style={{ background: 'var(--surface-muted)' }}>
              <Icon name="Star" size={18} style={{ color: 'var(--primary)' }} />
              <span className="text-[13px] font-bold">+{lesson.points} очков</span>
            </div>
          </div>

          {status === 'locked' && (
            <div
              className="w-full rounded-2xl py-3.5 px-4 text-center font-bold flex items-center justify-center gap-2"
              style={{ background: 'var(--surface-muted)', color: 'var(--ink-faint)' }}
            >
              <Icon name="Lock" size={18} className="shrink-0" />
              {reason === 'accuracy'
                ? 'Пройди каждый урок раздела с точностью от 80%'
                : 'Заверши предыдущий урок'}
            </div>
          )}

          {status === 'subscription-locked' && (
            <>
              <div
                className="w-full rounded-2xl p-3.5 mb-3 flex items-center gap-2.5"
                style={{ background: 'rgba(255,176,32,0.12)' }}
              >
                <Icon name="Crown" size={20} style={{ color: '#FF7A45' }} />
                <p className="text-[12.5px]" style={{ color: 'var(--ink)' }}>
                  Этот урок доступен на тарифе «Продвинутый» или «Профи»
                </p>
              </div>
              <button
                onClick={() => navigate('/profile', { state: { openSubscription: true } })}
                className="w-full rounded-2xl py-3.5 text-center font-bold text-white"
                style={{ background: 'linear-gradient(135deg, #FFB020, #FF7A45)', boxShadow: 'var(--shadow-pop)' }}
              >
                Посмотреть тарифы
              </button>
            </>
          )}

          {(status === 'current' || status === 'available') && (
            <button
              onClick={() => navigate(`/lesson/${lesson.id}`)}
              className="w-full rounded-2xl py-3.5 text-center font-bold text-white"
              style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
            >
              Начать урок
            </button>
          )}

          {status === 'done' && (
            <>
              {typeof accuracy === 'number' && (
                <div
                  className="w-full rounded-2xl py-3 px-4 mb-3 flex items-center justify-between"
                  style={{ background: accuracy >= 80 ? 'rgba(31,190,114,0.08)' : 'var(--surface-muted)' }}
                >
                  <div className="flex items-center gap-2">
                    <Icon name={accuracy >= 80 ? 'Check' : 'Info'} size={16} style={{ color: accuracy >= 80 ? 'var(--mint)' : 'var(--ink-soft)' }} />
                    <span className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>Точность прохождения</span>
                  </div>
                  <span className="font-mono-num font-bold text-[16px]" style={{ color: accuracy >= 80 ? 'var(--mint)' : 'var(--ink-soft)' }}>
                    {accuracy}%
                  </span>
                </div>
              )}
              <button
                onClick={() => navigate(`/lesson/${lesson.id}`)}
                className="w-full rounded-2xl py-3.5 text-center font-bold text-white"
                style={{ background: 'var(--mint)', boxShadow: 'var(--shadow-pop)' }}
              >
                Пройти ещё раз
              </button>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
