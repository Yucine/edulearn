import { useState } from 'react'
import Icon from '../Icon'

// -----------------------------------------------------------------------
// Общие "кирпичики" для предметных редакторов контента (уроки/карточки/
// теория/тесты) — в отличие от JsonTreeEditor (общий редактор произвольного
// JSON по ключам), здесь у каждого поля есть понятная преподавателю русская
// подпись и подходящий тип ввода (текст, число, выпадающий список,
// переключатель) — редактор "знает" схему конкретного типа контента.
// -----------------------------------------------------------------------

export function Field({ label, hint, children }) {
  return (
    <div className="mb-3">
      {label && <p className="text-[11.5px] font-bold mb-1.5" style={{ color: 'var(--ink-soft)' }}>{label}</p>}
      {children}
      {hint && <p className="text-[11px] mt-1" style={{ color: 'var(--ink-faint)' }}>{hint}</p>}
    </div>
  )
}

export function TextInput({ value, onChange, placeholder, mono }) {
  return (
    <input
      type="text"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-full px-3 py-2 rounded-lg border text-[13px] outline-none ${mono ? 'font-mono' : ''}`}
      style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
    />
  )
}

export function TextArea({ value, onChange, placeholder, rows }) {
  return (
    <textarea
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows || 3}
      className="w-full px-3 py-2 rounded-lg border text-[13px] outline-none leading-snug"
      style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
    />
  )
}

export function NumberInput({ value, onChange, min }) {
  return (
    <input
      type="number"
      value={value ?? 0}
      min={min}
      onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
      className="w-full px-3 py-2 rounded-lg border text-[13px] outline-none"
      style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
    />
  )
}

export function Select({ value, onChange, options, centered = false }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full px-3 py-2 rounded-lg border text-[13px] font-semibold outline-none ${centered ? 'text-center [text-align-last:center]' : ''}`}
      style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  )
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2 px-3 py-2 rounded-lg border text-[13px] font-semibold w-full"
      style={{ borderColor: checked ? 'var(--primary)' : 'var(--border)', background: checked ? 'var(--orange-soft)' : 'var(--surface)' }}
    >
      <div
        className="w-9 h-5 rounded-full relative shrink-0 transition-colors"
        style={{ background: checked ? 'var(--primary)' : 'var(--border)' }}
      >
        <div
          className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
          style={{ left: checked ? 18 : 2 }}
        />
      </div>
      {label}
    </button>
  )
}

// Переключатель "да/нет" для полей типа boolean (например, правильный
// ответ true/false в задании truefalse)
export function BoolSelect({ value, onChange, trueLabel = 'Да', falseLabel = 'Нет' }) {
  return (
    <div className="flex gap-2">
      {[true, false].map((v) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => onChange(v)}
          className="flex-1 py-2 rounded-lg font-bold text-[13px]"
          style={{ background: value === v ? 'var(--primary)' : 'var(--surface-muted)', color: value === v ? '#fff' : 'var(--ink-soft)' }}
        >
          {v ? trueLabel : falseLabel}
        </button>
      ))}
    </div>
  )
}

// Карточка-контейнер для одной сущности (тема, урок, карточка, заметка,
// тест...) — сворачивается по клику на заголовок, с кнопками действий
// (дублировать/удалить) справа
export function EntityCard({ title, subtitle, defaultOpen, onDuplicate, onDelete, children, accent }) {
  const [open, setOpen] = useState(Boolean(defaultOpen))
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ borderColor: accent || 'var(--border)', background: 'var(--surface)' }}>
      <div className="flex items-center gap-1 px-3 py-2.5" style={{ background: 'var(--surface-muted)' }}>
        <button aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex-1 flex items-center gap-2 text-left min-w-0">
          <Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={14} style={{ color: 'var(--ink-faint)' }} className="shrink-0" />
          <span className="min-w-0">
            <span className="block text-[13px] font-bold truncate">{title}</span>
            {subtitle && <span className="block text-[11px] truncate" style={{ color: 'var(--ink-faint)' }}>{subtitle}</span>}
          </span>
        </button>
        {onDuplicate && (
          <button onClick={onDuplicate} title="Дублировать" className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--surface)' }}>
            <Icon name="Copy" size={13} />
          </button>
        )}
        {onDelete && (
          <button onClick={onDelete} title="Удалить" className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--surface)', color: 'var(--coral)' }}>
            <Icon name="Trash2" size={13} />
          </button>
        )}
      </div>
      {open && <div className="p-3">{children}</div>}
    </div>
  )
}

export function AddButton({ onClick, label }) {
  return (
    <button
      onClick={onClick}
      className="w-full py-2.5 rounded-xl font-bold text-[12.5px] flex items-center justify-center gap-1.5"
      style={{ background: 'var(--surface-muted)', color: 'var(--primary)', border: '1.5px dashed var(--primary)' }}
    >
      <Icon name="Plus" size={14} /> {label}
    </button>
  )
}
