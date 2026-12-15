import { motion } from 'framer-motion'
import Icon from './Icon'

const TYPE_META = {
  new: { icon: 'Sparkles', color: 'var(--primary)' },
  reinforce: { icon: 'Target', color: 'var(--secondary)' },
  final: { icon: 'Crown', color: 'var(--amber)' },
}

export default function LessonNode({ lesson, status, offsetX, onClick, accuracy = 100, reason }) {
  // status: 'locked' | 'current' | 'done'
  const meta = TYPE_META[lesson.type] || TYPE_META.new
  const isFinal = lesson.type === 'final'
  const titleSize = lesson.title?.length > 46 ? 9.5 : lesson.title?.length > 26 ? 10.5 : 12
  const size = isFinal ? 74 : 64

  return (
    <motion.button
      aria-haspopup="dialog"
      onClick={(event) => onClick(lesson, status, reason, event.currentTarget)}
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
              ? 'var(--blue-soft)'
              : status === 'available' ? 'var(--blue)' : 'var(--primary)',
          boxShadow: status === 'locked' ? 'none' : 'var(--shadow-pop)',
          border: status === 'locked' ? '1px solid var(--border)' : 'none',
        }}
      >
        <Icon
          name={status === 'locked' ? 'Lock' : status === 'done' ? 'Check' : meta.icon}
          size={isFinal ? 30 : 24}
          style={{ color: status === 'locked' ? 'var(--ink-faint)' : status === 'done' ? 'var(--mint)' : '#fff' }}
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
        className="lesson-path-label font-bold mt-1 px-1 text-center max-w-full leading-[1.12] [overflow-wrap:anywhere] rounded-md"
        style={{ fontSize: titleSize, color: status === 'locked' ? 'var(--ink-faint)' : 'var(--ink)' }}
      >
        <span className="line-clamp-3">{lesson.title}</span>
        {(status === 'done' || status === 'current') && (
          <small className="block mt-1">{status === 'done' ? accuracy + '%' : 'Текущий урок'}</small>
        )}
      </span>
    </motion.button>
  )
}
