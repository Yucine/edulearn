import { useState } from 'react'
import { motion } from 'framer-motion'
import Icon from '../Icon'
import Formula from '../Formula'
import TaskImage from './TaskImage'
import RichText from '../RichText'

export default function TrueFalseTask({ task, children, hintLevel, onAnswer, hideFeedback = false, deferFormula = false }) {
  const [picked, setPicked] = useState(null)

  const submit = (val) => {
    if (picked !== null) return
    setPicked(val)
    onAnswer(val === task.correct)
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

      <div className="flex gap-3 mt-5">
        {[
          { val: true, label: 'Верно' },
          { val: false, label: 'Неверно' },
        ].map((opt) => {
          const isPicked = picked === opt.val
          const showCorrectPick = !hideFeedback && isPicked && opt.val === task.correct
          const showWrong = !hideFeedback && isPicked && opt.val !== task.correct
          const showNeutralPick = hideFeedback && isPicked
          return (
            <motion.button
              key={opt.label}
              onClick={() => submit(opt.val)}
              disabled={picked !== null}
              animate={showWrong ? { x: [0, -8, 8, -6, 6, 0] } : {}}
              transition={{ duration: 0.4 }}
              className="flex-1 py-4 rounded-2xl font-bold text-[15px] border-2"
              style={{
                borderColor: showCorrectPick ? 'var(--mint)' : showWrong ? 'var(--coral)' : showNeutralPick ? 'var(--primary)' : 'var(--border)',
                background: showCorrectPick ? 'var(--blue-soft)' : showWrong ? 'var(--gold-soft)' : showNeutralPick ? 'var(--orange-soft)' : 'var(--surface)',
              }}
            >
              {opt.label}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
