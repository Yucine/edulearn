import { motion } from 'framer-motion'
import Icon from './Icon'

const TYPE_META = {
  new: { icon: 'Sparkles', color: 'var(--primary)' },
  reinforce: { icon: 'Target', color: 'var(--secondary)' },
  final: { icon: 'Crown', color: 'var(--amber)' },
}

// Цвет пройденного урока — по проценту правильных ответов, а не просто
// "готово/не готово": сразу видно, где стоит вернуться и повторить
function accuracyGradient(accuracy) {
  if (accuracy >= 90) return 'linear-gradient(135deg, var(--mint), #17A862)'
  if (accuracy >= 80) return 'linear-gradient(135deg, #8BC34A, var(--mint))'
  if (accuracy >= 60) return 'linear-gradient(135deg, var(--amber), #FF7A45)'
  return 'linear-gradient(135deg, var(--coral), #E23B52)'
}

export default function LessonNode({ lesson, status, offsetX, onClick, accuracy = 100, reason }) {
  // status: 'locked' | 'current' | 'done'
  const meta = TYPE_META[lesson.type] || TYPE_META.new
  const isFinal = lesson.type === 'final'
  const titleSize = lesson.title?.length > 46 ? 9.5 : lesson.title?.length > 26 ? 10.5 : 12
  const size = isFinal ? 74 : 64

  return (
    <motion.button
      onClick={() => onClick(lesson, status, reason)}
      data-tour-target={status === 'current' ? 'lesson-current' : undefined}
      whileTap={status !== 'locked' ? { scale: 0.92 } : {}}
      title={lesson.title}
      className="absolute flex w-[min(132px,40%)] flex-col items-center"
      style={{
        left: `calc(50% + ${offsetX}px)`,
        x: '-50%',
        top: 0,
      }}
    >
      <div
        className="rounded-full flex items-center justify-center relative"
        style={{
          width: size,
          height: size,
          background:
            status === 'locked'
              ? 'var(--surface-muted)'
              : status === 'done'
              ? accuracyGradient(accuracy)
              : `linear-gradient(135deg, ${meta.color}, var(--secondary))`,
          boxShadow: status === 'locked' ? 'none' : 'var(--shadow-pop)',
          border: status === 'locked' ? '2px dashed var(--border)' : 'none',
        }}
      >
        <Icon
          name={status === 'locked' ? 'Lock' : status === 'done' ? 'Check' : meta.icon}
          size={isFinal ? 30 : 24}
          style={{ color: status === 'locked' ? 'var(--ink-faint)' : '#fff' }}
          strokeWidth={2.6}
        />
        {status === 'current' && (
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{ border: `3px solid ${meta.color}` }}
            animate={{ scale: [1, 1.28, 1], opacity: [0.7, 0, 0.7] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
        )}
      </div>
      <span
        className="font-bold mt-1 text-center w-full line-clamp-3 leading-[1.12] [overflow-wrap:anywhere] rounded-md bg-[var(--bg)]"
        style={{ fontSize: titleSize, color: status === 'locked' ? 'var(--ink-faint)' : 'var(--ink)' }}
      >
        {lesson.title}
      </span>
    </motion.button>
  )
}
