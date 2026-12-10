import BottomSheet from './BottomSheet'
import { useAppStore } from '../store/useAppStore'
import Icon from './Icon'

export default function AddSubjectPicker({ onboardedSubjects, onPick, onClose }) {
  const subjects = useAppStore((s) => s.subjects)
  const remaining = subjects.filter((s) => !onboardedSubjects.includes(s.id))

  return (
    <BottomSheet label="Добавить предмет" onClose={onClose}>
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
    </BottomSheet>
  )
}
