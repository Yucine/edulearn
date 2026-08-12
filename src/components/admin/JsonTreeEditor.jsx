import { useState } from 'react'
import Icon from '../Icon'

// -----------------------------------------------------------------------
// Универсальный редактор вложенного JSON-контента (уроки/карточки/теория/
// тесты — у всех структура "объект -> массивы объектов -> ... -> текст").
// Вместо одного большого текстового поля с целым файлом, менеджер видит
// дерево и может точечно добавить/скопировать/удалить конкретный урок,
// карточку, тему или заметку кнопками — без риска сломать JSON во всём
// остальном документе опечаткой в скобке.
//
// Правила:
// - Массивы объектов (уроки внутри темы, карточки внутри раздела и т.д.) —
//   разворачиваются в список с кнопками "Добавить", "Копировать", "Удалить"
//   для каждого элемента.
// - Массивы строк (варианты ответа и т.п.) — список текстовых полей.
// - Объекты — просто разворачивают свои поля (добавлять/удалять сами ПОЛЯ
//   объекта нельзя — так нельзя случайно сломать структуру, которую
//   ожидает код приложения; можно только менять их значения и управлять
//   массивами внутри).
// - Примитивы — обычный инпут подходящего типа.
// -----------------------------------------------------------------------

const LABEL_KEYS = ['title', 'name', 'heading', 'question', 'id']

function guessLabel(item, fallback) {
  if (item && typeof item === 'object' && !Array.isArray(item)) {
    for (const key of LABEL_KEYS) {
      if (typeof item[key] === 'string' && item[key].trim()) return item[key]
    }
  }
  if (typeof item === 'string') return item
  return fallback
}

function emptyLike(sample) {
  if (Array.isArray(sample)) return []
  if (sample && typeof sample === 'object') {
    const out = {}
    for (const key of Object.keys(sample)) out[key] = emptyLike(sample[key])
    return out
  }
  if (typeof sample === 'number') return 0
  if (typeof sample === 'boolean') return false
  return ''
}

// Генерирует новый уникальный id в стиле существующих (префикс + счётчик),
// чтобы у добавленного урока/карточки не совпал id с существующими
function makeId(existingItems) {
  const ids = existingItems.map((it) => (it && typeof it === 'object' ? it.id : null)).filter(Boolean)
  const prefix = ids.length && typeof ids[0] === 'string' ? ids[0].replace(/[0-9]+$/, '') : 'item-'
  let n = ids.length + 1
  let candidate = `${prefix}${n}`
  const idSet = new Set(ids)
  while (idSet.has(candidate)) {
    n += 1
    candidate = `${prefix}${n}`
  }
  return candidate
}

function TextField({ value, onChange }) {
  const isLong = typeof value === 'string' && (value.length > 60 || value.includes('\n'))
  if (isLong) {
    return (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={Math.min(8, Math.max(2, Math.ceil(value.length / 50)))}
        className="w-full px-2.5 py-2 rounded-lg border text-[12.5px] outline-none font-mono"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      />
    )
  }
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-2.5 py-1.5 rounded-lg border text-[12.5px] outline-none"
      style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
    />
  )
}

function PrimitiveField({ value, onChange }) {
  if (typeof value === 'boolean') {
    return (
      <label className="flex items-center gap-2 text-[12.5px] font-semibold">
        <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
        {value ? 'да' : 'нет'}
      </label>
    )
  }
  if (typeof value === 'number') {
    return (
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
        className="w-full px-2.5 py-1.5 rounded-lg border text-[12.5px] outline-none"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      />
    )
  }
  if (value === null) {
    return (
      <button
        onClick={() => onChange('')}
        className="text-[12px] font-semibold px-2 py-1 rounded-lg"
        style={{ color: 'var(--ink-faint)', background: 'var(--surface-muted)' }}
      >
        пусто (нажмите, чтобы задать текст)
      </button>
    )
  }
  return <TextField value={String(value)} onChange={onChange} />
}

// Список строк (например options: ["А", "Б", "В"])
function StringArrayField({ items, onChange }) {
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <input
            type="text"
            value={it}
            onChange={(e) => {
              const next = [...items]
              next[i] = e.target.value
              onChange(next)
            }}
            className="flex-1 px-2.5 py-1.5 rounded-lg border text-[12.5px] outline-none"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          />
          <button
            onClick={() => onChange(items.filter((_, idx) => idx !== i))}
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'var(--surface-muted)', color: 'var(--coral)' }}
            title="Удалить"
          >
            <Icon name="X" size={14} />
          </button>
        </div>
      ))}
      <button
        onClick={() => onChange([...items, ''])}
        className="self-start text-[11.5px] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1"
        style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
      >
        <Icon name="Plus" size={12} /> Добавить вариант
      </button>
    </div>
  )
}

function Field({ label, value, onChange, depth }) {
  if (Array.isArray(value)) {
    const allPrimitiveStrings = value.every((v) => typeof v === 'string')
    if (allPrimitiveStrings && value.length > 0) {
      return (
        <div className="mb-3">
          <p className="text-[11.5px] font-bold mb-1.5" style={{ color: 'var(--ink-soft)' }}>{label}</p>
          <StringArrayField items={value} onChange={onChange} />
        </div>
      )
    }
    return (
      <div className="mb-3">
        <ArrayEditor label={label} items={value} onChange={onChange} depth={depth} />
      </div>
    )
  }
  if (value && typeof value === 'object') {
    return (
      <div className="mb-3">
        <ObjectEditor label={label} obj={value} onChange={onChange} depth={depth} />
      </div>
    )
  }
  return (
    <div className="mb-2.5">
      <p className="text-[11px] font-bold mb-1" style={{ color: 'var(--ink-faint)' }}>{label}</p>
      <PrimitiveField value={value} onChange={onChange} />
    </div>
  )
}

function ObjectEditor({ label, obj, onChange, depth }) {
  const [open, setOpen] = useState(depth < 2)
  const keys = Object.keys(obj)
  return (
    <div
      className="rounded-xl border"
      style={{ borderColor: 'var(--border)', background: depth % 2 === 0 ? 'var(--surface)' : 'var(--bg)' }}
    >
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-2 text-left"
      >
        <span className="text-[12.5px] font-bold">{label}</span>
        <Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={14} style={{ color: 'var(--ink-faint)' }} />
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1">
          {keys.map((key) => (
            <Field
              key={key}
              label={key}
              value={obj[key]}
              depth={depth + 1}
              onChange={(newVal) => onChange({ ...obj, [key]: newVal })}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function ArrayEditor({ label, items, onChange, depth }) {
  const [open, setOpen] = useState(depth < 2)
  const [openItem, setOpenItem] = useState(items.length <= 1 ? 0 : -1)

  const updateItem = (idx, newVal) => {
    const next = [...items]
    next[idx] = newVal
    onChange(next)
  }

  const removeItem = (idx) => {
    if (!window.confirm('Удалить этот элемент? Действие можно отменить только кнопкой "Отменить изменения" до сохранения.')) return
    onChange(items.filter((_, i) => i !== idx))
  }

  const duplicateItem = (idx) => {
    const copy = JSON.parse(JSON.stringify(items[idx]))
    if (copy && typeof copy === 'object' && 'id' in copy) copy.id = makeId(items)
    if (copy && typeof copy === 'object') {
      if ('title' in copy) copy.title = `${copy.title} (копия)`
      if ('name' in copy) copy.name = `${copy.name} (копия)`
    }
    const next = [...items]
    next.splice(idx + 1, 0, copy)
    onChange(next)
    setOpenItem(idx + 1)
  }

  const addItem = () => {
    const template = items.length > 0 ? emptyLike(items[items.length - 1]) : {}
    if (template && typeof template === 'object' && 'id' in template) template.id = makeId(items)
    onChange([...items, template])
    setOpenItem(items.length)
  }

  return (
    <div className="rounded-xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface-muted)' }}>
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between px-3 py-2 text-left">
        <span className="text-[12.5px] font-bold">{label} <span style={{ color: 'var(--ink-faint)', fontWeight: 600 }}>({items.length})</span></span>
        <Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={14} style={{ color: 'var(--ink-faint)' }} />
      </button>
      {open && (
        <div className="px-2.5 pb-2.5 flex flex-col gap-2">
          {items.map((item, idx) => (
            <div key={idx} className="rounded-lg" style={{ background: 'var(--surface)' }}>
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button
                  onClick={() => setOpenItem(openItem === idx ? -1 : idx)}
                  className="flex-1 flex items-center gap-1.5 text-left min-w-0"
                >
                  <Icon name={openItem === idx ? 'ChevronUp' : 'ChevronDown'} size={13} style={{ color: 'var(--ink-faint)' }} />
                  <span className="text-[12px] font-semibold truncate">{idx + 1}. {guessLabel(item, `Элемент ${idx + 1}`)}</span>
                </button>
                <button onClick={() => duplicateItem(idx)} title="Дублировать" className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--surface-muted)' }}>
                  <Icon name="Copy" size={13} />
                </button>
                <button onClick={() => removeItem(idx)} title="Удалить" className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--surface-muted)', color: 'var(--coral)' }}>
                  <Icon name="Trash2" size={13} />
                </button>
              </div>
              {openItem === idx && (
                <div className="px-2 pb-2.5">
                  {item && typeof item === 'object' && !Array.isArray(item) ? (
                    Object.keys(item).map((key) => (
                      <Field
                        key={key}
                        label={key}
                        value={item[key]}
                        depth={depth + 2}
                        onChange={(newVal) => updateItem(idx, { ...item, [key]: newVal })}
                      />
                    ))
                  ) : (
                    <PrimitiveField value={item} onChange={(v) => updateItem(idx, v)} />
                  )}
                </div>
              )}
            </div>
          ))}
          <button
            onClick={addItem}
            className="self-start text-[12px] font-bold px-3 py-2 rounded-lg flex items-center gap-1.5"
            style={{ background: 'var(--primary)', color: '#fff' }}
          >
            <Icon name="Plus" size={13} /> Добавить
          </button>
        </div>
      )}
    </div>
  )
}

// Корневой компонент — принимает документ целиком (объект с ключами вроде
// sections/topics/tests) и рендерит поля верхнего уровня
export default function JsonTreeEditor({ value, onChange }) {
  if (!value || typeof value !== 'object') return null
  return (
    <div className="flex flex-col gap-3">
      {Object.keys(value).map((key) => (
        <Field
          key={key}
          label={key}
          value={value[key]}
          depth={0}
          onChange={(newVal) => onChange({ ...value, [key]: newVal })}
        />
      ))}
    </div>
  )
}
