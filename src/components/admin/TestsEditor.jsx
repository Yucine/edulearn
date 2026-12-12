import Icon from '../Icon'
import { useEffect, useState } from 'react'
import { Field, TextInput, TextArea, NumberInput, Select, BoolSelect, EntityCard, AddButton } from './fields'
import { listOps, makeId } from './listEditing'
import { api } from '../../utils/api'

const TASK_TYPES = [
  { value: 'choice', label: 'Выбор варианта' },
  { value: 'input', label: 'Ввод ответа' },
  { value: 'truefalse', label: 'Верно / неверно' },
]

// {subject, tests: [{
//   id, title, description, timeLimitMin, legacy premiumOnly?, sectionIds: [string],
//   tasks: [{id, type, question, options?, correct, hint?, solution: [string]}]
// }]}
export default function TestsEditor({ data, onChange, subject, email, password }) {
  const tests = data.tests || []
  const ops = listOps(tests, (next) => onChange({ ...data, tests: next }))

  // Список разделов курса нужен только для удобного выбора sectionIds
  // (к какому разделу относится тест) — если курс ещё не загружался,
  // подтягиваем его отдельно только для этого списка
  const [courseSections, setCourseSections] = useState(null)
  useEffect(() => {
    let cancelled = false
    api.adminGetContent(email, password, subject, 'course')
      .then((res) => { if (!cancelled) setCourseSections(res.data?.sections || []) })
      .catch(() => { if (!cancelled) setCourseSections([]) })
    return () => { cancelled = true }
  }, [subject, email, password])

  return (
    <div className="flex flex-col gap-2.5">
      {tests.map((test, tIdx) => (
        <EntityCard
          key={test.id || tIdx}
          title={test.title || 'Без названия'}
          subtitle={`${(test.tasks || []).length} заданий · ${test.timeLimitMin || 0} мин`}
          accent={undefined}
          onDuplicate={() => ops.duplicate(tIdx, (t) => ({ ...t, id: makeId(tests, 'test-'), title: `${t.title} (копия)` }))}
          onDelete={() => ops.remove(tIdx)}
        >
          <Field label="Название теста">
            <TextInput value={test.title} onChange={(v) => ops.update(tIdx, (t) => ({ ...t, title: v }))} />
          </Field>
          <Field label="Описание" hint="Показывается ученику перед началом теста">
            <TextArea value={test.description} onChange={(v) => ops.update(tIdx, (t) => ({ ...t, description: v }))} rows={2} />
          </Field>
          <div className="flex gap-2">
            <div className="flex-1">
              <Field label="Лимит времени (мин)">
                <NumberInput value={test.timeLimitMin} min={1} onChange={(v) => ops.update(tIdx, (t) => ({ ...t, timeLimitMin: v }))} />
              </Field>
            </div>
          </div>

          <Field label="К какому разделу курса относится" hint="Используется для подсказки «пройди тест» после закрытия раздела">
            {courseSections === null ? (
              <p className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>Загружаю список разделов…</p>
            ) : courseSections.length === 0 ? (
              <p className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>Сначала сохраните уроки этого предмета — тогда появится список разделов</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {courseSections.map((sec) => {
                  const checked = (test.sectionIds || []).includes(sec.id)
                  return (
                    <button
                      key={sec.id}
                      onClick={() =>
                        ops.update(tIdx, (t) => {
                          const ids = t.sectionIds || []
                          return { ...t, sectionIds: checked ? ids.filter((id) => id !== sec.id) : [...ids, sec.id] }
                        })
                      }
                      className="flex items-center justify-between px-3 py-2 rounded-lg border text-[12.5px] font-semibold"
                      style={{ borderColor: checked ? 'var(--primary)' : 'var(--border)', background: checked ? 'var(--orange-soft)' : 'var(--surface)' }}
                    >
                      <Icon name={sec.icon || 'BookOpen'} size={14} /> {sec.title}
                      {checked && <Icon name="Check" size={14} style={{ color: 'var(--primary)' }} />}
                    </button>
                  )
                })}
              </div>
            )}
          </Field>

          <p className="text-[11.5px] font-bold mb-1.5 mt-4" style={{ color: 'var(--ink-soft)' }}>Задания</p>
          <TaskList test={test} onChange={(next) => ops.update(tIdx, (t) => ({ ...t, tasks: next }))} />
        </EntityCard>
      ))}

      <AddButton
        label="Добавить тест"
        onClick={() =>
          ops.add({ id: makeId(tests, 'test-'), title: 'Новый тест', description: '', timeLimitMin: 10, sectionIds: [], tasks: [] })
        }
      />
    </div>
  )
}

function TaskList({ test, onChange }) {
  const tasks = test.tasks || []
  const ops = listOps(tasks, onChange)

  return (
    <div className="flex flex-col gap-2">
      {tasks.map((task, ti) => (
        <EntityCard
          key={task.id || ti}
          title={task.question || 'Без вопроса'}
          subtitle={TASK_TYPES.find((t) => t.value === task.type)?.label}
          onDuplicate={() => ops.duplicate(ti, (t) => ({ ...t, id: makeId(tasks, 'q') }))}
          onDelete={() => ops.remove(ti)}
        >
          <TaskFields task={task} onChange={(updater) => ops.update(ti, updater)} />
        </EntityCard>
      ))}
      <AddButton
        label="Добавить задание"
        onClick={() => ops.add({ id: makeId(tasks, 'q'), type: 'choice', question: '', options: ['', ''], correct: 0, hint1: '', hint2: '', hint: '', solution: [''] })}
      />
    </div>
  )
}

// Общая часть полей (вопрос, тип, подсказка, разбор) + специфичные для
// каждого типа задания (варианты ответа / текстовый ответ / да-нет)
export function TaskFields({ task, onChange }) {
  const solutionOps = listOps(task.solution || [], (next) => onChange((t) => ({ ...t, solution: next })))

  return (
    <>
      <Field label="Тип задания">
        <Select
          value={task.type}
          options={TASK_TYPES}
          onChange={(v) =>
            onChange((t) => {
              if (v === 'choice') return { ...t, type: v, options: t.options?.length ? t.options : ['', ''], correct: 0 }
              if (v === 'truefalse') return { ...t, type: v, correct: Boolean(t.correct) }
              return { ...t, type: v, correct: typeof t.correct === 'string' ? t.correct : '' }
            })
          }
        />
      </Field>
      <Field label="Тема для разбора результата (необязательно)">
        <TextInput value={task.topicTitle ?? task.topic ?? ''} onChange={(value) => onChange((item) => ({ ...item, topicTitle: value }))}/>
      </Field>
      <Field label="Вопрос">
        <TextArea value={task.question} onChange={(v) => onChange((t) => ({ ...t, question: v }))} rows={2} />
      </Field>

      {task.type === 'choice' && (
        <Field label="Варианты ответа" hint="Отметьте правильный вариант кружком слева">
          <OptionsEditor task={task} onChange={onChange} />
        </Field>
      )}
      {task.type === 'input' && (
        <Field label="Правильный ответ" hint="Ученик вводит текст/число — сравнивается точно (без учёта пробелов)">
          <TextInput value={task.correct} onChange={(v) => onChange((t) => ({ ...t, correct: v }))} />
        </Field>
      )}
      {task.type === 'truefalse' && (
        <Field label="Правильный ответ">
          <BoolSelect value={Boolean(task.correct)} onChange={(v) => onChange((t) => ({ ...t, correct: v }))} />
        </Field>
      )}

      <Field label="Формула к заданию (LaTeX, необязательно)">
        <TextInput mono value={task.latex} onChange={(v) => onChange((t) => ({ ...t, latex: v }))} />
      </Field>
      <div className="grid md:grid-cols-2 gap-2">
        <Field label="Подсказка 1 (необязательно)" hint="Показывается после первой ошибки. Поддерживается LaTeX: $\\frac{a}{b}$ или \\(x^2\\).">
          <TextArea value={task.hint1 ?? task.hint ?? ''} onChange={(v) => onChange((t) => ({ ...t, hint1: v, hint: v }))} rows={3} />
        </Field>
        <Field label="Подсказка 2 (необязательно)" hint="Показывается после второй ошибки. Поддерживается LaTeX.">
          <TextArea value={task.hint2 || ''} onChange={(v) => onChange((t) => ({ ...t, hint2: v }))} rows={3} />
        </Field>
      </div>
      <Field label="Разбор решения (шаги, необязательно)">
        <div className="flex flex-col gap-1.5">
          {(task.solution || []).map((step, si) => (
            <div key={si} className="flex items-start gap-1.5">
              <div className="flex-1"><TextArea value={step} onChange={(v) => solutionOps.update(si, v)} rows={2} /></div>
              <button onClick={() => solutionOps.remove(si)} className="text-[11px] font-bold mt-2.5 shrink-0" style={{ color: 'var(--coral)' }}><Icon name="X" size={13} /></button>
            </div>
          ))}
          <button onClick={() => solutionOps.add('')} className="self-start text-[11.5px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить шаг разбора</button>
        </div>
      </Field>
    </>
  )
}

function OptionsEditor({ task, onChange }) {
  const options = task.options || []
  const ops = listOps(options, (next) => onChange((t) => ({ ...t, options: next })))

  // ВАЖНО: при удалении варианта ответа меняются сразу два поля — сам
  // список options И индекс correct (если удаляем вариант до или на месте
  // текущего правильного). Это должно быть ОДНИМ вызовом onChange, а не
  // двумя подряд — иначе второй вызов "не увидит" результат первого
  // (оба читают одно и то же исходное состояние из замыкания) и одно из
  // изменений потеряется
  const removeOption = (oi) => {
    onChange((t) => {
      const newOptions = (t.options || []).filter((_, idx) => idx !== oi)
      const newCorrect = t.correct > oi ? t.correct - 1 : t.correct === oi ? 0 : t.correct
      return { ...t, options: newOptions, correct: newCorrect }
    })
  }

  return (
    <div className="flex flex-col gap-1.5">
      {options.map((opt, oi) => (
        <div key={oi} className="flex items-center gap-1.5">
          <button
            onClick={() => onChange((t) => ({ ...t, correct: oi }))}
            className="w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0"
            style={{ borderColor: task.correct === oi ? 'var(--mint)' : 'var(--border)', background: task.correct === oi ? 'var(--mint)' : 'transparent' }}
            title="Отметить как правильный"
          >
            {task.correct === oi && <Icon name="Check" size={12} style={{ color: '#fff' }} />}
          </button>
          <div className="flex-1"><TextInput value={opt} onChange={(v) => ops.update(oi, v)} /></div>
          <button
            onClick={() => removeOption(oi)}
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'var(--surface-muted)', color: 'var(--coral)' }}
          >
            <Icon name="X" size={13} />
          </button>
        </div>
      ))}
      <button onClick={() => ops.add('')} className="self-start text-[11.5px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить вариант</button>
    </div>
  )
}
