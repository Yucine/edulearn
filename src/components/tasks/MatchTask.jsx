import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import Icon from '../Icon'
import Formula from '../Formula'
import TaskImage from './TaskImage'
import RichText from '../RichText'

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5)
}

function buildManyModel(task) {
  if (Array.isArray(task.leftItems) && Array.isArray(task.rightItems) && Array.isArray(task.matches)) {
    return { leftItems: task.leftItems, rightItems: task.rightItems, matches: task.matches }
  }
  // Каждая исходная пара создаёт отдельную карточку справа, даже если текст
  // ответа совпадает. Это сохраняет визуальное количество карточек и позволяет
  // тускнеть именно найденной паре, а одинаковые ответы засчитываются по тексту.
  const leftItems = []
  const rightItems = []
  const matches = []
  ;(task.pairs || []).forEach((pair, i) => {
    const leftId = `l${i}`
    const rightId = `r${i}`
    leftItems.push({ id: leftId, text: pair.left, pairIdx: i })
    rightItems.push({ id: rightId, text: pair.right, pairIdx: i })
    matches.push({ leftId, rightId, rightText: String(pair.right ?? '').trim(), id: `m${i}` })
  })
  return { leftItems, rightItems, matches }
}

// Соотнесение поддерживает два режима:
// 1) обычные пары — один к одному;
// 2) matchMode = many — один вопрос может иметь несколько ответов, а один
//    ответ может использоваться для нескольких вопросов.
export default function MatchTask({ task, children, hintLevel, onAnswer }) {
  const leftIsFormula = task.leftIsFormula !== false
  const rightIsFormula = task.rightIsFormula === true
  const deferFormula = true
  const isMany = task.matchMode === 'many'

  const lefts = useMemo(() => {
    if (isMany) return shuffle(buildManyModel(task).leftItems)
    return shuffle((task.pairs || []).map((p, i) => ({ id: `l${i}`, text: p.left, pairIdx: i })))
  }, [task, isMany])

  const rights = useMemo(() => {
    if (isMany) return shuffle(buildManyModel(task).rightItems)
    return shuffle((task.pairs || []).map((p, i) => ({ id: `r${i}`, text: p.right, pairIdx: i })))
  }, [task, isMany])

  const [selectedLeft, setSelectedLeft] = useState(null)
  const [selectedRight, setSelectedRight] = useState(null)
  const [matched, setMatched] = useState([])
  const [matchedRightIds, setMatchedRightIds] = useState([])
  const [wrongFlash, setWrongFlash] = useState(null)
  const [mistakes, setMistakes] = useState(0)

  const manyModel = useMemo(() => (isMany ? buildManyModel(task) : null), [task, isMany])
  const finished = isMany ? matched.length === (manyModel?.matches?.length || 0) : matched.length === (task.pairs || []).length

  const isCorrectMany = (leftId, rightId) => {
    const left = manyModel?.leftItems?.find((item) => item.id === leftId)
    const right = manyModel?.rightItems?.find((item) => item.id === rightId)
    if (!left || !right) return false
    const expected = manyModel.matches.filter((m) => m.leftId === leftId).map((m) => m.rightText ?? manyModel.rightItems.find((r) => r.id === m.rightId)?.text)
    return expected.some((text) => String(text ?? '').trim() === String(right.text ?? '').trim())
  }

  const pairAlreadyMatched = (leftId, rightId) => matched.some((m) => m.leftId === leftId && m.rightId === rightId)

  const pickLeft = (l) => {
    if (finished || leftDone(l)) return
    if (selectedRight) connect(l, selectedRight)
    else { setSelectedLeft(l); setSelectedRight(null) }
  }

  const pickRight = (r) => {
    if (finished || rightDone(r)) return
    if (selectedLeft) connect(selectedLeft, r)
    else { setSelectedRight(r); setSelectedLeft(null) }
  }

  const connect = (left, r) => {
    if (!left || finished) return

    if (isMany) {
      if (pairAlreadyMatched(left.id, r.id)) {
        setSelectedLeft(null); setSelectedRight(null)
        return
      }
      if (isCorrectMany(left.id, r.id)) {
        const expectedMatch = manyModel.matches.find((m) => m.leftId === left.id && !matched.some((x) => x.leftId === m.leftId && x.rightText === (m.rightText ?? String(manyModel.rightItems.find((ri) => ri.id === m.rightId)?.text ?? '').trim())) && String(m.rightText ?? manyModel.rightItems.find((ri) => ri.id === m.rightId)?.text ?? '').trim() === String(r.text ?? '').trim())
        const nextMatched = [...matched, { leftId: left.id, rightId: r.id, rightText: String(r.text ?? '').trim(), matchId: expectedMatch?.id }]
        setMatched(nextMatched)
        setSelectedLeft(null); setSelectedRight(null)
        if (nextMatched.length === manyModel.matches.length) onAnswer(mistakes === 0)
      } else {
        setWrongFlash({ leftId: left.id, rightId: r.id })
        setMistakes((m) => m + 1)
        setTimeout(() => setWrongFlash(null), 400)
        setSelectedLeft(null); setSelectedRight(null)
      }
      return
    }

    if (matched.includes(left.pairIdx)) return
    const expected = String((task.pairs || [])[left.pairIdx]?.right ?? '').trim()
    const chosen = String(r.text ?? '').trim()
    if (expected === chosen) {
      const nextMatched = [...matched, left.pairIdx]
      setMatched(nextMatched)
      setMatchedRightIds((ids) => [...ids, r.id])
      setSelectedLeft(null); setSelectedRight(null)
      if (nextMatched.length === task.pairs.length) onAnswer(mistakes === 0)
    } else {
      setWrongFlash({ leftId: left.id, rightId: r.id })
      setMistakes((m) => m + 1)
      setTimeout(() => setWrongFlash(null), 400)
      setSelectedLeft(null); setSelectedRight(null)
    }
  }

  const leftDone = (l) => {
    if (!isMany) return matched.includes(l.pairIdx)
    const expected = manyModel.matches.filter((m) => m.leftId === l.id).map((m) => String(m.rightText ?? manyModel.rightItems.find((ri) => ri.id === m.rightId)?.text ?? '').trim())
    return expected.length > 0 && expected.every((text) => matched.some((x) => x.leftId === l.id && x.rightText === text))
  }

  const rightDone = (r) => isMany ? matched.some((x) => x.rightId === r.id) : matchedRightIds.includes(r.id)

  const renderItem = (item, formula) => formula ? (
    <Formula latex={item.text} fallback={item.text} size="sm" color="var(--secondary-dark)" />
  ) : (
    <span className="text-[13px] font-semibold"><RichText>{item.text}</RichText></span>
  )

  return (
    <div className="match-task mx-auto w-full max-w-4xl lg:max-w-5xl">
      <p className="font-display text-[19px] font-bold mb-1 leading-snug text-center" style={{ color: 'var(--ink)' }}>
        <RichText>{task.question}</RichText>
      </p>

      {children}
      <TaskImage task={task} />
      {(!deferFormula || hintLevel >= 2) && (task.latex || task.formula) && (
        <div className="mb-3 p-3 rounded-xl text-center" style={{ background: 'var(--surface-muted)' }}>
          <Formula latex={task.latex} fallback={task.formula} color="var(--primary)" />
        </div>
      )}
      <p className="text-[12.5px] mb-3 text-center" style={{ color: 'var(--ink-soft)' }}>
        {isMany ? 'Можно использовать один ответ несколько раз и связать вопрос с несколькими ответами.' : 'Сначала выбери элемент слева, затем подходящий справа'}
      </p>

      {hintLevel >= 1 && ((task.hint1 ?? task.hint) || (hintLevel >= 2 && task.hint2)) && (
        <div className="flex items-start gap-2 mb-2 p-3 rounded-xl" style={{ background: 'var(--gold-soft)' }}>
          <Icon name="Lightbulb" size={16} style={{ color: 'var(--amber)' }} className="mt-0.5 shrink-0" />
          <p className="text-[13px]" style={{ color: 'var(--ink-soft)' }}><RichText>{hintLevel >= 2 && task.hint2 ? task.hint2 : (task.hint1 ?? task.hint)}</RichText></p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:gap-5 mt-3 w-full max-w-3xl lg:max-w-4xl mx-auto justify-center">
        <div className="flex min-w-0 flex-col gap-2">
          {lefts.map((l) => {
            const isDone = leftDone(l)
            const isSelected = selectedLeft?.id === l.id
            const isWrong = wrongFlash?.leftId === l.id
            return (
              <motion.button
                key={l.id}
                onClick={() => pickLeft(l)}
                disabled={isDone}
                animate={isWrong ? { x: [0, -6, 6, -4, 4, 0] } : {}}
                className="w-full min-w-0 px-2 sm:px-3 py-3 rounded-xl text-left border-2 min-h-[52px] flex items-center justify-center break-words"
                style={{
                  borderColor: isDone ? 'var(--mint)' : isSelected ? 'var(--primary)' : 'var(--border)',
                  background: isDone ? 'var(--blue-soft)' : isSelected ? 'var(--orange-soft)' : 'var(--surface)',
                  opacity: isDone ? 0.38 : 1,
                }}
              >
                {renderItem(l, isMany ? leftIsFormula : leftIsFormula)}
              </motion.button>
            )
          })}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          {rights.map((r) => {
            const isDone = rightDone(r)
            const isWrong = wrongFlash?.rightId === r.id
            const isSelected = selectedRight?.id === r.id
            return (
              <motion.button
                key={r.id}
                onClick={() => pickRight(r)}
                disabled={isDone}
                animate={isWrong ? { x: [0, -6, 6, -4, 4, 0] } : {}}
                className="w-full min-w-0 px-2 sm:px-3 py-3 rounded-xl text-[13px] font-semibold text-left border-2 min-h-[52px] flex items-center break-words"
                style={{
                  borderColor: isDone ? 'var(--mint)' : isWrong ? 'var(--coral)' : isSelected ? 'var(--primary)' : 'var(--border)',
                  background: isDone ? 'var(--blue-soft)' : isWrong ? 'var(--gold-soft)' : isSelected ? 'var(--orange-soft)' : 'var(--surface)',
                  opacity: isDone ? 0.38 : 1,
                }}
              >
                {rightIsFormula ? <Formula latex={r.text} fallback={r.text} size="sm" color="var(--secondary-dark)" /> : <RichText>{r.text}</RichText>}
              </motion.button>
            )
          })}
        </div>
      </div>

      {finished && (
        <p className="mt-3 text-center text-[13px] font-bold" style={{ color: 'var(--mint)' }}>Все соответствия найдены!</p>
      )}
    </div>
  )
}
