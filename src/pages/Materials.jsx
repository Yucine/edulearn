import { useCallback, useEffect, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import CardsSection from './CardsSection'
import TheorySection from './TheorySection'
import Mascot from '../components/Mascot'

const MODES = [
  { id: 'cards', label: 'Карточки' },
  { id: 'theory', label: 'Теория' },
]

export default function Materials() {
  const user = useAppStore((s) => s.user)
  const materialsResetSignal = useAppStore((s) => s.materialsResetSignal)
  const [mode, setMode] = useState('cards')
  const [isDeep, setIsDeep] = useState(false) // открыта конкретная тема/конспект — на весь экран

  const handleDepthChange = useCallback((deep) => setIsDeep(deep), [])

  // Повторный клик по вкладке "Материалы" (см. useNavClickGuard) — сбрасываем
  // на стартовый экран. key={materialsResetSignal} ниже пересоздаёт дочерние
  // разделы заново, сбрасывая и их внутреннее состояние (выбранную тему и т.п.)
  useEffect(() => {
    if (materialsResetSignal > 0) {
      setMode('cards')
      setIsDeep(false)
    }
  }, [materialsResetSignal])

  return (
    <div className="pt-4 pb-4">
      {!isDeep && (
        <div className="px-4">
          <div className="flex items-end gap-2 mb-2">
            <div className="w-12 h-12 rounded-2xl flex items-end justify-center overflow-hidden shrink-0" style={{ background: '#EEF0FF' }}>
              <Mascot pose="idea" size={56} />
            </div>
            <div>
              <h1 className="font-display text-[22px] font-bold mb-1">Знания</h1>
              <p className="text-[13px]" style={{ color: 'var(--ink-soft)' }}>
                Карточки для тренировки формул и конспекты с разборами задач
              </p>
            </div>
          </div>
        </div>
      )}

      {!isDeep && (
        <div className="px-4 mb-4 flex gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
              style={{
                background: mode === m.id ? 'var(--primary)' : 'var(--surface-muted)',
                color: mode === m.id ? '#fff' : 'var(--ink-soft)',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      <div className="px-4">
        {mode === 'cards' && <CardsSection key={materialsResetSignal} subjectId={user.subject} onDepthChange={handleDepthChange} />}
        {mode === 'theory' && <TheorySection key={materialsResetSignal} subjectId={user.subject} onDepthChange={handleDepthChange} />}
      </div>
    </div>
  )
}
