import { motion } from 'framer-motion'
import { getAllAchievements } from '../utils/allAchievements'
import { useAppStore } from '../store/useAppStore'
import Icon from './Icon'

export default function AllAchievementsModal({ achievementsUnlocked, onClose }) {
  const catalog = useAppStore((state) => state.achievementCatalog)
  const all = getAllAchievements(catalog)
  const unlockedSet = new Set(achievementsUnlocked)

  // Порядок открытия достижений — из user.achievementsUnlocked (там они
  // добавляются по мере получения, значит порядок уже хронологический)
  const unlocked = achievementsUnlocked
    .map((id) => all.find((a) => a.id === id))
    .filter(Boolean)
    .reverse() // сначала самые свежие

  const locked = all.filter((a) => !unlockedSet.has(a.id))
  const lockedByCategory = locked.reduce((acc, a) => {
    ;(acc[a.category] ||= []).push(a)
    return acc
  }, {})

  return (
    <motion.div
      className="fixed inset-0 z-[50] flex flex-col"
      style={{ background: 'var(--bg)' }}
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.22 }}
    >
      <div className="flex items-center gap-3 px-4 pt-4 pb-2 shrink-0">
        <button onClick={onClose}>
          <Icon name="ChevronLeft" size={24} style={{ color: 'var(--ink-soft)' }} />
        </button>
        <p className="font-display text-[18px] font-bold">Все достижения</p>
        <span className="ml-auto text-[12.5px] font-bold" style={{ color: 'var(--ink-soft)' }}>
          {unlocked.length} / {all.length}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-8">
        {unlocked.length > 0 && (
          <div className="mb-5">
            <p className="font-bold text-[13.5px] mb-2.5" style={{ color: 'var(--mint)' }}>Получено</p>
            <div className="grid grid-cols-2 gap-2.5">
              {unlocked.map((ach) => (
                <div key={ach.id} className="rounded-2xl p-3 flex items-start gap-2" style={{ background: 'rgba(139,92,246,0.08)' }}>
                  <Icon name={ach.icon} size={18} style={{ color: 'var(--secondary)' }} />
                  <div>
                    <p className="text-[12px] font-bold leading-tight">{ach.name}</p>
                    <p className="text-[10.5px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>{ach.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {Object.entries(lockedByCategory).map(([category, items]) => (
          <div key={category} className="mb-5">
            <p className="font-bold text-[13.5px] mb-2.5" style={{ color: 'var(--ink-soft)' }}>{category}</p>
            <div className="grid grid-cols-2 gap-2.5">
              {items.map((ach) => (
                <div key={ach.id} className="rounded-2xl p-3 flex items-start gap-2" style={{ background: 'var(--surface-muted)', opacity: 0.6 }}>
                  <Icon name={ach.icon} size={18} style={{ color: 'var(--ink-faint)' }} />
                  <div>
                    <p className="text-[12px] font-bold leading-tight">{ach.name}</p>
                    <p className="text-[10.5px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>{ach.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  )
}
