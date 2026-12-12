import Icon from '../Icon'
import { Field, TextInput, TextArea, EntityCard, AddButton } from './fields'
import { listOps, makeId } from './listEditing'

// {subject, sections: [{id, title, icon, notes: [{
//   id, title, summary, legacy premiumOnly,
//   content: [{heading, text, latex?}],
//   example?: {condition, steps: [string], answer}
// }]}]}
export default function TheoryEditor({ data, onChange }) {
  const sections = data.sections || []
  const ops = listOps(sections, (next) => onChange({ ...data, sections: next }))

  return (
    <div className="flex flex-col gap-2.5">
      {sections.map((section, si) => (
        <EntityCard
          key={section.id || si}
          title={<span className="flex items-center gap-1.5"><Icon name={section.icon || 'BookOpen'} size={15} />{section.title || 'Без названия'}</span>}
          subtitle={`${(section.notes || []).length} конспектов`}
          onDuplicate={() => ops.duplicate(si, (s) => ({ ...s, id: makeId(sections, 'th-'), title: `${s.title} (копия)` }))}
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

          <p className="text-[11.5px] font-bold mb-1.5" style={{ color: 'var(--ink-soft)' }}>Конспекты</p>
          <NoteList section={section} onChange={(next) => ops.update(si, (s) => ({ ...s, notes: next }))} />
        </EntityCard>
      ))}

      <AddButton
        label="Добавить раздел"
        onClick={() => ops.add({ id: makeId(sections, 'th-'), title: 'Новый раздел', icon: 'BookOpen', notes: [] })}
      />
    </div>
  )
}

function NoteList({ section, onChange }) {
  const notes = section.notes || []
  const ops = listOps(notes, onChange)

  return (
    <div className="flex flex-col gap-2">
      {notes.map((note, ni) => (
        <EntityCard
          key={note.id || ni}
          title={note.title || 'Без названия'}
          subtitle="Доступно на тарифе «Фанат»"
          accent="var(--secondary)"
          onDuplicate={() => ops.duplicate(ni, (n) => ({ ...n, id: makeId(notes, 'note-'), title: `${n.title} (копия)` }))}
          onDelete={() => ops.remove(ni)}
        >
          <Field label="Заголовок">
            <TextInput value={note.title} onChange={(v) => ops.update(ni, (n) => ({ ...n, title: v }))} />
          </Field>
          <Field label="Краткое описание" hint="Показывается в списке конспектов, одна строка">
            <TextInput value={note.summary} onChange={(v) => ops.update(ni, (n) => ({ ...n, summary: v }))} />
          </Field>
          <Field label="Ссылка на видео YouTube (необязательно)" hint="Поддерживаются ссылки youtube.com/watch?v=… и youtu.be/…">
            <TextInput value={note.videoUrl || ''} onChange={(v) => ops.update(ni, (n) => ({ ...n, videoUrl: v }))} placeholder="https://www.youtube.com/watch?v=..." />
          </Field>

          <p className="text-[11.5px] font-bold mb-1.5 mt-4" style={{ color: 'var(--ink-soft)' }}>Блоки текста конспекта</p>
          <ContentBlockList note={note} onChange={(next) => ops.update(ni, (n) => ({ ...n, content: next }))} />

          <p className="text-[11.5px] font-bold mb-1.5 mt-4" style={{ color: 'var(--ink-soft)' }}>Разобранный пример (необязательно)</p>
          <ExampleEditor note={note} onChange={(next) => ops.update(ni, (n) => ({ ...n, example: next }))} />
        </EntityCard>
      ))}
      <AddButton
        label="Добавить конспект"
        onClick={() => ops.add({ id: makeId(notes, 'note-'), title: 'Новый конспект', summary: '', content: [] })}
      />
    </div>
  )
}

function ContentBlockList({ note, onChange }) {
  const blocks = note.content || []
  const ops = listOps(blocks, onChange)

  return (
    <div className="flex flex-col gap-2">
      {blocks.map((block, bi) => (
        <div key={bi} className="rounded-lg p-2.5" style={{ background: 'var(--bg)' }}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold" style={{ color: 'var(--ink-faint)' }}>Блок {bi + 1}</span>
            <button onClick={() => ops.remove(bi)} className="text-[11px] font-bold" style={{ color: 'var(--coral)' }}>Удалить</button>
          </div>
          <Field label="Подзаголовок блока">
            <TextInput value={block.heading} onChange={(v) => ops.update(bi, (b) => ({ ...b, heading: v }))} />
          </Field>
          <Field label="Текст">
            <TextArea value={block.text} onChange={(v) => ops.update(bi, (b) => ({ ...b, text: v }))} />
          </Field>
          <Field label="Картинка (URL, необязательно)" hint="Можно вставить прямую ссылку на изображение.">
            <TextInput value={block.image} onChange={(v) => ops.update(bi, (b) => ({ ...b, image: v }))} placeholder="https://.../image.jpg" />
          </Field>
          <Field label="Формула (LaTeX, необязательно)">
            <TextInput mono value={block.latex} onChange={(v) => ops.update(bi, (b) => ({ ...b, latex: v }))} />
          </Field>
        </div>
      ))}
      <AddButton label="Добавить блок" onClick={() => ops.add({ heading: '', text: '', latex: '', image: '' })} />
    </div>
  )
}

function ExampleEditor({ note, onChange }) {
  const example = note.example
  if (!example) {
    return (
      <AddButton
        label="Добавить разобранный пример"
        onClick={() => onChange({ condition: '', steps: [''], answer: '' })}
      />
    )
  }
  const stepOps = listOps(example.steps || [], (next) => onChange({ ...example, steps: next }))
  return (
    <div className="rounded-lg p-2.5" style={{ background: 'var(--bg)' }}>
      <div className="flex justify-end mb-1.5">
        <button onClick={() => onChange(null)} className="text-[11px] font-bold" style={{ color: 'var(--coral)' }}>Удалить пример</button>
      </div>
      <Field label="Условие задачи">
        <TextArea value={example.condition} onChange={(v) => onChange({ ...example, condition: v })} />
      </Field>
      <Field label="Шаги решения">
        <div className="flex flex-col gap-1.5">
          {(example.steps || []).map((step, si) => (
            <div key={si} className="flex items-start gap-1.5">
              <span className="text-[11px] font-bold mt-2.5 shrink-0" style={{ color: 'var(--ink-faint)' }}>{si + 1}.</span>
              <div className="flex-1"><TextArea value={step} onChange={(v) => stepOps.update(si, v)} rows={2} /></div>
              <button onClick={() => stepOps.remove(si)} className="text-[11px] font-bold mt-2.5 shrink-0" style={{ color: 'var(--coral)' }}><Icon name="X" size={13} /></button>
            </div>
          ))}
          <button onClick={() => stepOps.add('')} className="self-start text-[11.5px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить шаг</button>
        </div>
      </Field>
      <Field label="Итоговый ответ">
        <TextInput value={example.answer} onChange={(v) => onChange({ ...example, answer: v })} />
      </Field>
    </div>
  )
}
