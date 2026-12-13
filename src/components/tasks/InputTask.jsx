import { useState } from 'react'
import { motion } from 'framer-motion'
import Icon from '../Icon'
import Formula from '../Formula'
import TaskImage from './TaskImage'
import RichText from '../RichText'

function normalize(v) {
  return String(v).trim().replace(',', '.').toLowerCase()
}

// Числовая клавиатура нужна только когда ожидается число — иначе (например,
// в заданиях по русскому языку, где нужно вписать букву) на телефоне
// показывалась бы клавиатура без букв, и ответ невозможно было бы набрать
function isNumericAnswer(correct) {
  return /^-?\d+([.,]\d+)?$/.test(String(correct).trim())
}

export default function InputTask({ task, children, hintLevel, onAnswer, hideFeedback = false, deferFormula = false }) {
  const [value, setValue] = useState('')
  const [status, setStatus] = useState(null) // null | 'correct' | 'wrong' | 'answered' (answered = скрытая обратная связь)
  const numeric = isNumericAnswer(task.correct)

  const submit = () => {
    if (!value.trim() || status) return
    const correct = normalize(value) === normalize(task.correct)
    setStatus(hideFeedback ? 'answered' : correct ? 'correct' : 'wrong')
    onAnswer(correct)
  }

  return (
    <div>
      <p className="font-display text-[19px] font-bold mb-1 leading-snug" style={{ color: 'var(--ink)' }}>
        <RichText>{task.question}</RichText>
      </p>

      {children}
      <TaskImage task={task} />

      {hintLevel >= 1 && ((task.hint1 ?? task.hint) || (hintLevel >= 2 && task.hint2)) && (
        <div className="flex items-start gap-2 mt-3 mb-2 p-3 rounded-xl" style={{ background: 'var(--gold-soft)' }}>
          <Icon name="Lightbulb" size={16} style={{ color: 'var(--amber)' }} className="mt-0.5 shrink-0" />
          <p className="text-[13px]" style={{ color: 'var(--ink-soft)' }}><RichText>{hintLevel >= 2 && task.hint2 ? task.hint2 : (task.hint1 ?? task.hint)}</RichText></p>
        </div>
      )}
      {(!deferFormula || hintLevel >= 2) && (task.latex || task.formula) && (
        <div className="mb-3 p-3 rounded-xl text-center" style={{ background: 'var(--surface-muted)' }}>
          <Formula latex={task.latex} fallback={task.formula} color="var(--primary)" />
        </div>
      )}

      <motion.input
        animate={status === 'wrong' ? { x: [0, -8, 8, -6, 6, 0] } : {}}
        transition={{ duration: 0.4 }}
        type="text"
        inputMode={numeric ? 'decimal' : 'text'}
        autoCapitalize={numeric ? 'off' : 'none'}
        autoCorrect="off"
        spellCheck={false}
        value={value}
        disabled={!!status}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submit() } }}
        placeholder="Введи ответ"
        className="w-full mt-4 px-4 py-3.5 rounded-2xl border-2 font-mono-num text-[16px] font-bold outline-none"
        style={{
          borderColor: status === 'correct' ? 'var(--mint)' : status === 'wrong' ? 'var(--coral)' : status === 'answered' ? 'var(--primary)' : 'var(--border)',
          background: status === 'correct' ? 'var(--blue-soft)' : status === 'wrong' ? 'var(--gold-soft)' : status === 'answered' ? 'var(--orange-soft)' : 'var(--surface)',
        }}
      />

      {!status && (
        <button
          onClick={submit}
          disabled={!value.trim()}
          className="w-full mt-4 py-3.5 rounded-2xl font-bold text-white disabled:opacity-40"
          style={{ background: 'var(--primary)' }}
        >
          Проверить
        </button>
      )}
      {status === 'wrong' && (
        <p className="mt-2 text-[13px] font-semibold" style={{ color: 'var(--coral)' }}>Неверно, попробуем ещё раз</p>
      )}
    </div>
  )
}
