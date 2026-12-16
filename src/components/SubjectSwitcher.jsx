import { useLayoutEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import Icon from './Icon'

// Показывает только УЖЕ активированные предметы (прошедшие свой короткий
// онбординг цели/плана) — остальные скрыты за кнопкой "+", чтобы не
// перегружать шапку предметами, которые пользователь ещё не выбирал
export default function SubjectSwitcher({ activeSubject, onSelect, onboardedSubjects = [], onAddNew }) {
  const subjects = useAppStore((s) => s.subjects)
  const activated = subjects.filter((s) => onboardedSubjects.includes(s.id))
    .sort((a, b) => Number(b.id === activeSubject) - Number(a.id === activeSubject))
  const hasMore = activated.length < subjects.length
  const strip = useRef(null)
  const reducedMotion = useReducedMotion()
  useLayoutEffect(() => {
    strip.current.scrollTo({ left: 0, behavior: reducedMotion ? 'instant' : 'smooth' })
  }, [activeSubject, reducedMotion])

  return (
    <motion.div ref={strip} layoutScroll className="flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar">
      {activated.map((s) => {
        const active = activeSubject === s.id
        return (
          <motion.button
            key={s.id}
            layout={reducedMotion ? false : 'position'}
            transition={{ layout: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } }}
            aria-pressed={active}
            onClick={() => onSelect(s.id)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full shrink-0 font-semibold text-[12.5px] border-2 transition-colors"
            style={{
              borderColor: active ? 'var(--primary)' : 'var(--border)',
              background: active ? 'var(--primary)' : 'var(--surface)',
              color: active ? '#fff' : 'var(--ink-soft)',
            }}
          >
            <Icon name={s.icon} size={15} />
            {s.name}
          </motion.button>
        )
      })}

      {hasMore && (
        <button
          onClick={onAddNew}
          className="flex items-center justify-center w-9 h-9 rounded-full shrink-0 border-2"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--ink-soft)' }}
          title="Добавить предмет"
        >
          <Icon name="Plus" size={17} />
        </button>
      )}
    </motion.div>
  )
}
