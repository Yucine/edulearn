import Button from '../Button'
import { useState } from 'react'
import { motion } from 'framer-motion'
import Icon from '../Icon'
import Formula from '../Formula'
import TaskImage from './TaskImage'
import RichText from '../RichText'

// hintLevel: 0 — обычная попытка, 1 — показать подсказку (после 1-й ошибки),
// 2 — показать формулу и разрешить последнюю попытку (после 2-й ошибки)
// hideFeedback: true в режиме теста — выбор просто фиксируется, без
// раскраски "верно/неверно" сразу (разбор — только в конце теста)
export default function ChoiceTask({ task, children, hintLevel, onAnswer, hideFeedback = false, deferFormula = false }) {
  const [picked, setPicked] = useState(null)

  const [selected, setSelected] = useState(null)
  const submit = (idx) => {
    if (picked !== null) return
    setPicked(idx)
    // Переход дальше делает сам ученик кнопкой "Далее" — здесь только
    // фиксируем результат попытки
    onAnswer(idx === task.correct)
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

      <div className="flex flex-col gap-2.5 mt-4">
        {task.options.map((opt, idx) => {
          const isPicked = picked === idx
          const showCorrectPick = !hideFeedback && isPicked && idx === task.correct
          const showWrong = !hideFeedback && isPicked && idx !== task.correct
          const showNeutralPick = (hideFeedback && isPicked) || (picked === null && selected === idx)
          return (
            <motion.button
              key={idx}
              aria-pressed={showNeutralPick || isPicked}
              onClick={() => hideFeedback ? submit(idx) : setSelected(idx)}
              disabled={picked !== null}
              animate={showWrong ? { x: [0, -8, 8, -6, 6, 0] } : {}}
              transition={{ duration: 0.4 }}
              className="choice-option w-full text-left px-4 py-3.5 rounded-2xl font-semibold text-[14.5px] border-2 transition-colors"
              style={{
                borderColor: showCorrectPick ? 'var(--mint)' : showWrong ? 'var(--coral)' : showNeutralPick ? 'var(--primary)' : 'var(--border)',
                background: showCorrectPick ? 'var(--blue-soft)' : showWrong ? 'var(--gold-soft)' : showNeutralPick ? 'var(--orange-soft)' : 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              <span className="option-letter">{String.fromCharCode(65 + idx)}</span><RichText>{opt}</RichText>
              {isPicked && !hideFeedback && <Icon name={showWrong ? 'X' : 'Check'} size={18}/>}
            </motion.button>
          )
        })}
      </div>
      {!hideFeedback && picked === null && <Button className="w-full mt-4" disabled={selected === null} onClick={() => submit(selected)}>Проверить ответ</Button>}
    </div>
  )
}
