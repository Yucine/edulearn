import Icon from '../Icon'
import { Field, TextInput, TextArea, NumberInput, Select, BoolSelect, Toggle, EntityCard, AddButton, listOps, makeId } from './fields'

const LESSON_TYPES = [
  { value: 'new', label: 'Новая тема' },
  { value: 'reinforce', label: 'Закрепление' },
  { value: 'final', label: 'Итоговое занятие темы' },
]

const TASK_TYPES = [
  { value: 'choice', label: 'Выбор варианта' },
  { value: 'input', label: 'Ввод ответа' },
  { value: 'truefalse', label: 'Верно / неверно' },
  { value: 'match', label: 'Соотнесение пар' },
]

// {subject, sections: [{id, title, icon, order, topics: [{id, title, icon, order, lessons: [{
//   id, type, title, duration, points,
//   theory: [{heading, text, formula, latex}],
//   tasks: [{id, type, question, options?, pairs?, correct, hint?, latex?}]
// }]}]}]}
export default function CourseEditor({ data, onChange }) {
  const sections = data.sections || []
  const ops = listOps(sections, (next) => onChange({ ...data, sections: next }))

  return (
    <div className="flex flex-col gap-2.5">
      {sections.map((section, si) => (
        <EntityCard
          key={section.id || si}
          title={<span className="flex items-center gap-1.5"><Icon name={section.icon || 'BookOpen'} size={15} />{section.title || 'Без названия'}</span>}
          subtitle={`${(section.topics || []).length} тем`}
          onDuplicate={() => ops.duplicate(si, (s) => ({ ...s, id: makeId(sections, 'sec-'), title: `${s.title} (копия)` }))}
          onDelete={() => ops.remove(si)}
        >
          <div className="flex gap-2 mb-3">
            <div className="flex-1">
              <Field label="Название раздела">
                <TextInput value={section.title} onChange={(v) => ops.update(si, (s) => ({ ...s, title: v }))} />
              </Field>
            </div>
            <div className="w-16">
              <Field label="Иконка (Lucide)">
                <TextInput value={section.icon} onChange={(v) => ops.update(si, (s) => ({ ...s, icon: v }))} />
              </Field>
            </div>
          </div>

          <p className="text-[11.5px] font-bold mb-1.5" style={{ color: 'var(--ink-soft)' }}>Темы раздела</p>
          <TopicList section={section} onChange={(next) => ops.update(si, (s) => ({ ...s, topics: next }))} />
        </EntityCard>
      ))}

      <AddButton
        label="Добавить раздел"
        onClick={() => ops.add({ id: makeId(sections, 'sec-'), title: 'Новый раздел', icon: 'BookOpen', order: sections.length + 1, topics: [] })}
      />
    </div>
  )
}

function TopicList({ section, onChange }) {
  const topics = section.topics || []
  const ops = listOps(topics, onChange)

  return (
    <div className="flex flex-col gap-2">
      {topics.map((topic, ti) => (
        <EntityCard
          key={topic.id || ti}
          title={<span className="flex items-center gap-1.5"><Icon name={topic.icon || 'BookOpen'} size={15} />{topic.title || 'Без названия'}</span>}
          subtitle={`${(topic.lessons || []).length} уроков`}
          onDuplicate={() => ops.duplicate(ti, (t) => ({ ...t, id: makeId(topics, 'top-'), title: `${t.title} (копия)` }))}
          onDelete={() => ops.remove(ti)}
        >
          <div className="flex gap-2 mb-3">
            <div className="flex-1">
              <Field label="Название темы">
                <TextInput value={topic.title} onChange={(v) => ops.update(ti, (t) => ({ ...t, title: v }))} />
              </Field>
            </div>
            <div className="w-16">
              <Field label="Иконка (Lucide)">
                <TextInput value={topic.icon} onChange={(v) => ops.update(ti, (t) => ({ ...t, icon: v }))} />
              </Field>
            </div>
          </div>

          <p className="text-[11.5px] font-bold mb-1.5" style={{ color: 'var(--ink-soft)' }}>Уроки темы</p>
          <p className="text-[11px] mb-2" style={{ color: 'var(--ink-faint)' }}>
            Порядок уроков в списке — это и есть порядок прохождения на дороге уроков. Урок с типом «Итоговое
            занятие темы» открывается только когда точность по всем остальным урокам этой темы не ниже 80%.
          </p>
          <LessonList topic={topic} onChange={(next) => ops.update(ti, (t) => ({ ...t, lessons: next }))} />
        </EntityCard>
      ))}

      <AddButton
        label="Добавить тему"
        onClick={() => ops.add({ id: makeId(topics, 'top-'), title: 'Новая тема', icon: 'BookOpen', order: topics.length + 1, lessons: [] })}
      />
    </div>
  )
}

function LessonList({ topic, onChange }) {
  const lessons = topic.lessons || []
  const ops = listOps(lessons, onChange)

  return (
    <div className="flex flex-col gap-2">
      {lessons.map((lesson, li) => (
        <EntityCard
          key={lesson.id || li}
          title={lesson.title || 'Без названия'}
          subtitle={`${LESSON_TYPES.find((t) => t.value === lesson.type)?.label || lesson.type} · ${(lesson.tasks || []).length} заданий`}
          onDuplicate={() => ops.duplicate(li, (l) => ({ ...l, id: makeId(lessons, 'les-'), title: `${l.title} (копия)` }))}
          onDelete={() => ops.remove(li)}
        >
          <Field label="Название урока">
            <TextInput value={lesson.title} onChange={(v) => ops.update(li, (l) => ({ ...l, title: v }))} />
          </Field>
          <div className="flex gap-2">
            <div className="flex-1">
              <Field label="Тип урока">
                <Select value={lesson.type} options={LESSON_TYPES} onChange={(v) => ops.update(li, (l) => ({ ...l, type: v }))} />
              </Field>
            </div>
            <div className="w-24">
              <Field label="Мин.">
                <NumberInput value={lesson.duration} min={1} onChange={(v) => ops.update(li, (l) => ({ ...l, duration: v }))} />
              </Field>
            </div>
            <div className="w-24">
              <Field label="Очки">
                <NumberInput value={lesson.points} min={0} onChange={(v) => ops.update(li, (l) => ({ ...l, points: v }))} />
              </Field>
            </div>
          </div>

          <p className="text-[11.5px] font-bold mb-1.5 mt-3" style={{ color: 'var(--ink-soft)' }}>Теория урока (страницы перед заданиями)</p>
          <TheoryBlockList lesson={lesson} onChange={(next) => ops.update(li, (l) => ({ ...l, theory: next }))} />

          <p className="text-[11.5px] font-bold mb-1.5 mt-4" style={{ color: 'var(--ink-soft)' }}>Задания урока</p>
          <TaskList lesson={lesson} onChange={(next) => ops.update(li, (l) => ({ ...l, tasks: next }))} />
        </EntityCard>
      ))}

      <AddButton
        label="Добавить урок"
        onClick={() => ops.add({ id: makeId(lessons, 'les-'), type: 'new', title: 'Новый урок', duration: 4, points: 10, theory: [], tasks: [] })}
      />
    </div>
  )
}

function TheoryBlockList({ lesson, onChange }) {
  const blocks = lesson.theory || []
  const ops = listOps(blocks, onChange)

  return (
    <div className="flex flex-col gap-2">
      {blocks.map((block, bi) => (
        <div key={bi} className="rounded-lg p-2.5" style={{ background: 'var(--bg)' }}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold" style={{ color: 'var(--ink-faint)' }}>Страница {bi + 1}</span>
            <button onClick={() => ops.remove(bi)} className="text-[11px] font-bold" style={{ color: 'var(--coral)' }}>Удалить</button>
          </div>
          <Field label="Заголовок">
            <TextInput value={block.heading} onChange={(v) => ops.update(bi, (b) => ({ ...b, heading: v }))} />
          </Field>
          <Field label="Текст">
            <TextArea value={block.text} onChange={(v) => ops.update(bi, (b) => ({ ...b, text: v }))} />
          </Field>
          <Field label="Картинка (URL, необязательно)" hint="Можно вставить прямую ссылку на изображение.">
            <TextInput value={block.image} onChange={(v) => ops.update(bi, (b) => ({ ...b, image: v }))} placeholder="https://.../image.jpg" />
          </Field>
          <div className="flex gap-2">
            <div className="flex-1">
              <Field label="Формула (обычный текст)">
                <TextInput value={block.formula} onChange={(v) => ops.update(bi, (b) => ({ ...b, formula: v }))} />
              </Field>
            </div>
            <div className="flex-1">
              <Field label="Формула (LaTeX)">
                <TextInput mono value={block.latex} onChange={(v) => ops.update(bi, (b) => ({ ...b, latex: v }))} />
              </Field>
            </div>
          </div>
        </div>
      ))}
      <AddButton label="Добавить страницу теории" onClick={() => ops.add({ heading: '', text: '', formula: '', latex: '', image: '' })} />
    </div>
  )
}

function TaskList({ lesson, onChange }) {
  const tasks = lesson.tasks || []
  const ops = listOps(tasks, onChange)

  return (
    <div className="flex flex-col gap-2">
      {tasks.map((task, ti) => (
        <EntityCard
          key={task.id || ti}
          title={task.question || 'Без вопроса'}
          subtitle={TASK_TYPES.find((t) => t.value === task.type)?.label}
          onDuplicate={() => ops.duplicate(ti, (t) => ({ ...t, id: makeId(tasks, 't') }))}
          onDelete={() => ops.remove(ti)}
        >
          <TaskFields task={task} onChange={(updater) => ops.update(ti, updater)} />
        </EntityCard>
      ))}
      <AddButton
        label="Добавить задание"
        onClick={() => ops.add({ id: makeId(tasks, 't'), type: 'choice', question: '', options: ['', ''], correct: 0, hint: '', image: '', imageAlt: '' })}
      />
    </div>
  )
}

function TaskFields({ task, onChange }) {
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
              if (v === 'match') return { ...t, type: v, pairs: t.pairs?.length ? t.pairs : [{ left: '', right: '' }] }
              return { ...t, type: v, correct: typeof t.correct === 'string' ? t.correct : '' }
            })
          }
        />
      </Field>
      <Field label="Вопрос / формулировка">
        <TextArea value={task.question} onChange={(v) => onChange((t) => ({ ...t, question: v }))} rows={2} />
      </Field>
      <Field label="Картинка к заданию (URL, необязательно)" hint="Отображается перед вариантами/полем ответа.">
        <TextInput value={task.image} onChange={(v) => onChange((t) => ({ ...t, image: v }))} placeholder="https://.../image.jpg" />
      </Field>
      <Field label="Alt-текст картинки">
        <TextInput value={task.imageAlt} onChange={(v) => onChange((t) => ({ ...t, imageAlt: v }))} placeholder="Краткое описание изображения" />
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
      {task.type === 'match' && (
        <>
          <Field label="Режим соотнесения" hint="В режиме «много к многим» один вопрос может иметь несколько ответов, а один ответ — использоваться несколько раз.">
            <Toggle
              checked={task.matchMode === 'many'}
              onChange={(v) => onChange((t) => v
                ? { ...t, matchMode: 'many', leftItems: t.leftItems || [], rightItems: t.rightItems || [], matches: t.matches || [] }
                : { ...t, matchMode: 'one' }
              )}
              label={task.matchMode === 'many' ? 'Много к многим' : 'Один к одному'}
            />
          </Field>
          {task.matchMode === 'many' ? (
            <ManyMatchEditor task={task} onChange={onChange} />
          ) : (
            <Field label="Пары для соотнесения" hint="Слева — формула/понятие, справа — то, чему оно соответствует">
              <PairsEditor task={task} onChange={onChange} />
            </Field>
          )}
        </>
      )}

      <Field label="Формула к заданию (LaTeX, необязательно)">
        <TextInput mono value={task.latex} onChange={(v) => onChange((t) => ({ ...t, latex: v }))} />
      </Field>
      <Field label="Подсказка (необязательно)">
        <TextInput value={task.hint} onChange={(v) => onChange((t) => ({ ...t, hint: v }))} />
      </Field>
    </>
  )
}

function OptionsEditor({ task, onChange }) {
  const options = task.options || []
  const ops = listOps(options, (next) => onChange((t) => ({ ...t, options: next })))

  // Один вызов onChange на удаление — сразу меняет и список вариантов, и
  // индекс правильного ответа, если он сдвигается (см. аналогичный
  // комментарий в TestsEditor.jsx: два отдельных onChange подряд теряют
  // одно из изменений из-за замыкания на устаревшем состоянии)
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

function ManyMatchEditor({ task, onChange }) {
  const leftItems = task.leftItems || []
  const rightItems = task.rightItems || []
  const matches = task.matches || []
  const leftOps = listOps(leftItems, (next) => onChange((t) => ({ ...t, leftItems: next })))
  const rightOps = listOps(rightItems, (next) => onChange((t) => ({ ...t, rightItems: next })))

  const toggleMatch = (leftId, rightId) => {
    onChange((t) => {
      const exists = (t.matches || []).some((m) => m.leftId === leftId && m.rightId === rightId)
      return {
        ...t,
        matches: exists
          ? (t.matches || []).filter((m) => !(m.leftId === leftId && m.rightId === rightId))
          : [...(t.matches || []), { leftId, rightId, id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` }],
      }
    })
  }

  return (
    <div className="flex flex-col gap-3 mb-3">
      <div className="rounded-lg p-2.5" style={{ background: 'var(--bg)' }}>
        <p className="text-[11px] font-bold mb-2" style={{ color: 'var(--ink-soft)' }}>Вопросы / элементы слева</p>
        <div className="flex flex-col gap-1.5">
          {leftItems.map((item, i) => (
            <div key={item.id || i} className="flex gap-1.5">
              <div className="flex-1"><TextInput value={item.text} onChange={(v) => leftOps.update(i, (x) => ({ ...x, text: v }))} /></div>
              <button onClick={() => { const id = item.id; onChange((t) => ({ ...t, leftItems: (t.leftItems || []).filter((_, idx) => idx !== i), matches: (t.matches || []).filter((m) => m.leftId !== id) })) }} className="w-7 h-7 rounded-lg shrink-0" style={{ background: 'var(--surface-muted)', color: 'var(--coral)' }}><Icon name="X" size={13} /></button>
            </div>
          ))}
          <button onClick={() => leftOps.add({ id: `l-${Date.now()}`, text: '' })} className="self-start text-[11.5px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить вопрос</button>
        </div>
      </div>

      <div className="rounded-lg p-2.5" style={{ background: 'var(--bg)' }}>
        <p className="text-[11px] font-bold mb-2" style={{ color: 'var(--ink-soft)' }}>Варианты справа</p>
        <div className="flex flex-col gap-1.5">
          {rightItems.map((item, i) => (
            <div key={item.id || i} className="flex gap-1.5">
              <div className="flex-1"><TextInput value={item.text} onChange={(v) => rightOps.update(i, (x) => ({ ...x, text: v }))} /></div>
              <button onClick={() => { const id = item.id; onChange((t) => ({ ...t, rightItems: (t.rightItems || []).filter((_, idx) => idx !== i), matches: (t.matches || []).filter((m) => m.rightId !== id) })) }} className="w-7 h-7 rounded-lg shrink-0" style={{ background: 'var(--surface-muted)', color: 'var(--coral)' }}><Icon name="X" size={13} /></button>
            </div>
          ))}
          <button onClick={() => rightOps.add({ id: `r-${Date.now()}`, text: '' })} className="self-start text-[11.5px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить ответ</button>
        </div>
      </div>

      <div className="rounded-lg p-2.5" style={{ background: 'var(--bg)' }}>
        <p className="text-[11px] font-bold mb-1" style={{ color: 'var(--ink-soft)' }}>Правильные соответствия</p>
        <p className="text-[10.5px] mb-2" style={{ color: 'var(--ink-faint)' }}>Нажимай на клетки. Можно отметить несколько ответов для одного вопроса и использовать один ответ для нескольких вопросов.</p>
        {leftItems.length === 0 || rightItems.length === 0 ? (
          <p className="text-[11.5px]" style={{ color: 'var(--ink-faint)' }}>Сначала добавьте вопросы и ответы.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr>
                  <th className="text-left p-1"></th>
                  {rightItems.map((r) => <th key={r.id} className="p-1 font-bold" style={{ color: 'var(--ink-soft)' }}>{r.text || '—'}</th>)}
                </tr>
              </thead>
              <tbody>
                {leftItems.map((l) => (
                  <tr key={l.id}>
                    <td className="p-1 font-semibold" style={{ color: 'var(--ink-soft)' }}>{l.text || '—'}</td>
                    {rightItems.map((r) => {
                      const active = matches.some((m) => m.leftId === l.id && m.rightId === r.id)
                      return (
                        <td key={r.id} className="p-1 text-center">
                          <button
                            onClick={() => toggleMatch(l.id, r.id)}
                            className="w-7 h-7 rounded-lg font-bold"
                            style={{ background: active ? 'var(--primary)' : 'var(--surface-muted)', color: active ? '#fff' : 'var(--ink-faint)' }}
                          >
                            {active ? <Icon name="Check" size={14} /> : <span className="text-[10px]">•</span>}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function PairsEditor({ task, onChange }) {
  const pairs = task.pairs || []
  const ops = listOps(pairs, (next) => onChange((t) => ({ ...t, pairs: next })))

  return (
    <div className="flex flex-col gap-1.5">
      {pairs.map((pair, pi) => (
        <div key={pi} className="flex items-center gap-1.5">
          <div className="flex-1"><TextInput mono placeholder="Слева (LaTeX)" value={pair.left} onChange={(v) => ops.update(pi, (p) => ({ ...p, left: v }))} /></div>
          <div className="flex-1"><TextInput placeholder="Справа" value={pair.right} onChange={(v) => ops.update(pi, (p) => ({ ...p, right: v }))} /></div>
          <button onClick={() => ops.remove(pi)} className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'var(--surface-muted)', color: 'var(--coral)' }}><Icon name="X" size={13} /></button>
        </div>
      ))}
      <button onClick={() => ops.add({ left: '', right: '' })} className="self-start text-[11.5px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить пару</button>
    </div>
  )
}
