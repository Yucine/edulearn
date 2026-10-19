import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import Icon from '../Icon'
import Formula from '../Formula'

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5)
}

// Задание "соотнесение" внутри урока: строго 2 колонки — слева формулы
// (или обозначения), справа их определения. Никакого перемешивания в одну
// колонку — порядок внутри каждой колонки перемешан независимо
export default function MatchTask({ task, hintLevel, onAnswer }) {
  const leftIsFormula = task.leftIsFormula !== false

  const lefts = useMemo(() => shuffle(task.pairs.map((p, i) => ({ id: `l${i}`, text: p.left, pairIdx: i }))), [task])
  const rights = useMemo(() => shuffle(task.pairs.map((p, i) => ({ id: `r${i}`, text: p.right, pairIdx: i }))), [task])

  const [selectedLeft, setSelectedLeft] = useState(null)
  const [matched, setMatched] = useState([]) // pairIdx[]
  const [wrongFlash, setWrongFlash] = useState(null) // { leftId, rightId }
  const [mistakes, setMistakes] = useState(0)

  const finished = matched.length === task.pairs.length

  const pickLeft = (l) => {
    if (matched.includes(l.pairIdx) || finished) return
    setSelectedLeft(l)
  }

  const pickRight = (r) => {
    if (!selectedLeft || matched.includes(r.pairIdx)) return
    if (selectedLeft.pairIdx === r.pairIdx) {
      const nextMatched = [...matched, r.pairIdx]
      setMatched(nextMatched)
      setSelectedLeft(null)
      if (nextMatched.length === task.pairs.length) {
        onAnswer(mistakes === 0)
      }
    } else {
      setWrongFlash({ leftId: selectedLeft.id, rightId: r.id })
      setMistakes((m) => m + 1)
      setTimeout(() => setWrongFlash(null), 400)
      setSelectedLeft(null)
    }
  }

  return (
    <div>
      <p className="font-display text-[19px] font-bold mb-1 leading-snug" style={{ color: 'var(--ink)' }}>
        {task.question}
      </p>
      <p className="text-[12.5px] mb-3" style={{ color: 'var(--ink-soft)' }}>Сначала выбери элемент слева, затем подходящий справа</p>

      {hintLevel >= 1 && (
        <div className="flex items-start gap-2 mb-2 p-3 rounded-xl" style={{ background: 'rgba(255,176,32,0.12)' }}>
          <Icon name="Lightbulb" size={16} style={{ color: 'var(--amber)' }} className="mt-0.5 shrink-0" />
          <p className="text-[13px]" style={{ color: 'var(--ink-soft)' }}>{task.hint}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 mt-3">
        <div className="flex flex-col gap-2">
          {lefts.map((l) => {
            const isDone = matched.includes(l.pairIdx)
            const isSelected = selectedLeft?.id === l.id
            const isWrong = wrongFlash?.leftId === l.id
            return (
              <motion.button
                key={l.id}
                onClick={() => pickLeft(l)}
                disabled={isDone}
                animate={isWrong ? { x: [0, -6, 6, -4, 4, 0] } : {}}
                className="px-3 py-3 rounded-xl text-left border-2 min-h-[52px] flex items-center justify-center"
                style={{
                  borderColor: isDone ? 'var(--mint)' : isSelected ? 'var(--primary)' : 'var(--border)',
                  background: isDone ? 'rgba(31,190,114,0.1)' : isSelected ? 'rgba(79,93,255,0.08)' : 'var(--surface)',
                  opacity: isDone ? 0.55 : 1,
                }}
              >
                {leftIsFormula ? (
                  <Formula latex={l.text} fallback={l.text} size="sm" color="var(--secondary-dark)" />
                ) : (
                  <span className="text-[13px] font-semibold">{l.text}</span>
                )}
              </motion.button>
            )
          })}
        </div>
        <div className="flex flex-col gap-2">
          {rights.map((r) => {
            const isDone = matched.includes(r.pairIdx)
            const isWrong = wrongFlash?.rightId === r.id
            return (
              <motion.button
                key={r.id}
                onClick={() => pickRight(r)}
                disabled={isDone}
                animate={isWrong ? { x: [0, -6, 6, -4, 4, 0] } : {}}
                className="px-3 py-3 rounded-xl text-[13px] font-semibold text-left border-2 min-h-[52px] flex items-center"
                style={{
                  borderColor: isDone ? 'var(--mint)' : isWrong ? 'var(--coral)' : 'var(--border)',
                  background: isDone ? 'rgba(31,190,114,0.1)' : isWrong ? 'rgba(255,90,110,0.1)' : 'var(--surface)',
                  opacity: isDone ? 0.55 : 1,
                }}
              >
                {r.text}
              </motion.button>
            )
          })}
        </div>
      </div>

      {finished && (
        <p className="mt-3 text-center text-[13px] font-bold" style={{ color: 'var(--mint)' }}>Все пары найдены!</p>
      )}
    </div>
  )
}
