import { useCallback, useEffect, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import CardsSection from './CardsSection'
import TheorySection from './TheorySection'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import Mascot from '../components/Mascot'

const MODES = [
  { id: 'cards', label: 'Карточки' },
  { id: 'theory', label: 'Теория' },
]

export default function Materials() {
  const user = useAppStore((s) => s.user)
  const subject = useAppStore((s) => s.subjects.find((item) => item.id === s.user.subject))
  const materialsResetSignal = useAppStore((s) => s.materialsResetSignal)
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState('cards')
  const [isDeep, setIsDeep] = useState(false) // открыта конкретная тема/конспект — на весь экран

  const handleDepthChange = useCallback((deep) => setIsDeep(deep), [])

  // Повторный клик по вкладке "Материалы" (см. useNavClickGuard) — сбрасываем
  // на стартовый экран. key={materialsResetSignal} ниже пересоздаёт дочерние
  // разделы заново, сбрасывая и их внутреннее состояние (выбранную тему и т.п.)
  useEffect(() => {
    if (materialsResetSignal > 0) {
      setQuery('')
      setMode('cards')
      setIsDeep(false)
    }
  }, [materialsResetSignal])

  return (
    <div className={`section-page ${isDeep ? 'library-detail' : 'library-page'}`}>
      {!isDeep && (
        <div className="px-4 md:pr-0">
          <h1>Знания</h1><p className="subtitle">Библиотека тем и материалов</p>
          <label className="search-field"><Icon name="Search" size={18}/><input aria-label="Поиск материалов" placeholder="Найти тему или формулу…" type="search" value={query} onChange={(e) => setQuery(e.target.value)}/></label>
        </div>
      )}

      {!isDeep && (
        <div className="library-tabs px-4 mb-4 flex gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              aria-pressed={mode === m.id} onClick={() => setMode(m.id)}
              className="flex-1 py-2.5 rounded-xl font-bold text-[13px]"
              style={{
                background: mode === m.id ? 'var(--hero)' : 'var(--surface-muted)',
                color: mode === m.id ? '#fff' : 'var(--ink-soft)',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      <div className="px-4 md:pr-0">
        {!isDeep && subject && <h2 className="font-display text-lg font-bold mb-3">{subject.name}</h2>}
        {mode === 'cards' && <CardsSection key={materialsResetSignal} query={query} subjectId={user.subject} onDepthChange={handleDepthChange} />}
        {mode === 'theory' && <TheorySection key={materialsResetSignal} query={query} subjectId={user.subject} onDepthChange={handleDepthChange} />}
      </div>
      {!isDeep && <aside className="library-aside panel"><Mascot pose="confident" size={84}/><h2>Продолжить обучение</h2><p>{user.lessonsDoneToday || 0} из {user.lessonsPerDay || 1} уроков сегодня</p><Link className="action" to="/dashboard">К дороге уроков</Link></aside>}
    </div>
  )
}
