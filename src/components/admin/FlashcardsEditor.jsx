import { Field, TextInput, EntityCard, AddButton } from './fields'
import { listOps, makeId } from './listEditing'

// {subject, topics: [{id, title, cards: [{id, name, latex, expr}]}]}
export default function FlashcardsEditor({ data, onChange }) {
  const topics = data.topics || []
  const topicOps = listOps(topics, (next) => onChange({ ...data, topics: next }))

  return (
    <div className="flex flex-col gap-2.5">
      {topics.map((topic, ti) => (
        <EntityCard
          key={topic.id || ti}
          title={topic.title || 'Без названия'}
          subtitle={`${(topic.cards || []).length} карточек`}
          onDuplicate={() => topicOps.duplicate(ti, (t) => ({ ...t, id: makeId(topics, 'fc-top-'), title: `${t.title} (копия)` }))}
          onDelete={() => topicOps.remove(ti)}
        >
          <Field label="Название темы">
            <TextInput value={topic.title} onChange={(v) => topicOps.update(ti, (t) => ({ ...t, title: v }))} />
          </Field>

          <p className="text-[11.5px] font-bold mb-1.5 mt-4" style={{ color: 'var(--ink-soft)' }}>Карточки</p>
          <CardList topic={topic} onChange={(next) => topicOps.update(ti, (t) => ({ ...t, cards: next }))} />
        </EntityCard>
      ))}

      <AddButton
        label="Добавить тему"
        onClick={() =>
          topicOps.add({ id: makeId(topics, 'fc-top-'), title: 'Новая тема', cards: [] })
        }
      />
    </div>
  )
}

function CardList({ topic, onChange }) {
  const cards = topic.cards || []
  const ops = listOps(cards, onChange)

  return (
    <div className="flex flex-col gap-2">
      {cards.map((card, ci) => (
        <EntityCard
          key={card.id || ci}
          title={card.name || 'Без названия'}
          onDuplicate={() => ops.duplicate(ci, (c) => ({ ...c, id: makeId(cards, 'fc'), name: `${c.name} (копия)` }))}
          onDelete={() => ops.remove(ci)}
        >
          <Field label="Название формулы/понятия" hint="То, что ученик видит на лицевой стороне карточки">
            <TextInput value={card.name} onChange={(v) => ops.update(ci, (c) => ({ ...c, name: v }))} />
          </Field>
          <Field label="Формула для отображения (LaTeX)" hint="Показывается на обороте карточки, например: v = \dfrac{s}{t}">
            <TextInput mono value={card.latex} onChange={(v) => ops.update(ci, (c) => ({ ...c, latex: v }))} />
          </Field>
          <Field label="Выражение для сопоставления (LaTeX)" hint="Используется в режиме «Соотнесение» — обычно правая часть формулы без «v =»">
            <TextInput mono value={card.expr} onChange={(v) => ops.update(ci, (c) => ({ ...c, expr: v }))} />
          </Field>
        </EntityCard>
      ))}
      <AddButton
        label="Добавить карточку"
        onClick={() => ops.add({ id: makeId(cards, 'fc'), name: 'Новая карточка', latex: '', expr: '' })}
      />
    </div>
  )
}
