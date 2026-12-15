import { useMemo, useState } from 'react'
import Icon from '../Icon'
import RichText from '../RichText'
import Formula from '../Formula'
import { Field, TextInput, TextArea, NumberInput, Select, BoolSelect, Toggle, EntityCard, AddButton } from './fields'
import { listOps, makeId } from './listEditing'

const LESSON_TYPES = [
  { value: 'new', label: 'Новая тема' },
  { value: 'reinforce', label: 'Закрепление' },
  { value: 'final', label: 'Итоговое занятие' },
]

const TASK_TYPES = [
  { value: 'choice', label: 'Выбор варианта' },
  { value: 'input', label: 'Ввод ответа' },
  { value: 'truefalse', label: 'Верно / неверно' },
  { value: 'match', label: 'Соотнесение' },
]

const LESSON_STEPS = [
  { id: 'overview', label: 'Обзор', icon: 'PenLine' },
  { id: 'theory', label: 'Теория', icon: 'BookOpen' },
  { id: 'tasks', label: 'Задания', icon: 'Target' },
  { id: 'preview', label: 'Проверка', icon: 'Eye' },
]

const clone = (value) => JSON.parse(JSON.stringify(value))
const newTask = (id) => ({ id, type: 'choice', question: '', options: ['', ''], correct: 0, hint1: '', hint2: '', hint: '', latex: '', image: '', imageAlt: '', solution: [] })

export default function CourseEditor({ data, onChange }) {
  const sections = useMemo(() => data.sections || [], [data.sections])
  const [selectedSectionId, setSelectedSectionId] = useState(sections[0]?.id || null)
  const [selectedTopicId, setSelectedTopicId] = useState(sections[0]?.topics?.[0]?.id || null)
  const [editingLesson, setEditingLesson] = useState(null)
  const [query, setQuery] = useState('')

  const selectedSection = sections.find((s) => s.id === selectedSectionId) || sections[0]
  const topics = selectedSection?.topics || []
  const selectedTopic = topics.find((t) => t.id === selectedTopicId) || topics[0]

  const setSections = (next) => onChange({ ...data, sections: next })

  const selectSection = (section) => {
    setSelectedSectionId(section.id)
    setSelectedTopicId(section.topics?.[0]?.id || null)
  }

  const addSection = () => {
    const section = { id: makeId(sections, 'sec-'), title: 'Новый раздел', icon: 'BookOpen', order: sections.length + 1, topics: [] }
    setSections([...sections, section])
    selectSection(section)
  }

  const duplicateSection = () => {
    if (!selectedSection) return
    const copy = clone(selectedSection)
    copy.id = makeId(sections, 'sec-')
    copy.title = `${copy.title || 'Раздел'} (копия)`
    copy.order = sections.length + 1
    setSections([...sections, copy])
    selectSection(copy)
  }

  const deleteSection = () => {
    if (!selectedSection || !window.confirm(`Удалить раздел «${selectedSection.title || 'Без названия'}» вместе со всеми темами?`)) return
    const next = sections.filter((s) => s.id !== selectedSection.id)
    setSections(next)
    const nextSection = next[0]
    setSelectedSectionId(nextSection?.id || null)
    setSelectedTopicId(nextSection?.topics?.[0]?.id || null)
  }

  const updateSection = (updater) => setSections(sections.map((s) => s.id === selectedSection?.id ? updater(s) : s))

  const addTopic = () => {
    if (!selectedSection) return
    const topic = { id: makeId(selectedSection.topics || [], 'top-'), title: 'Новая тема', icon: 'BookOpen', order: (selectedSection.topics || []).length + 1, lessons: [] }
    updateSection((s) => ({ ...s, topics: [...(s.topics || []), topic] }))
    setSelectedTopicId(topic.id)
  }

  const updateTopic = (updater) => updateSection((s) => ({ ...s, topics: (s.topics || []).map((t) => t.id === selectedTopic?.id ? updater(t) : t) }))

  const duplicateTopic = () => {
    if (!selectedTopic) return
    const topics = selectedSection?.topics || []
    const copy = clone(selectedTopic)
    copy.id = makeId(topics, 'top-')
    copy.title = `${copy.title || 'Тема'} (копия)`
    updateSection((s) => ({ ...s, topics: [...(s.topics || []), copy] }))
    setSelectedTopicId(copy.id)
  }

  const deleteTopic = () => {
    if (!selectedTopic || !window.confirm(`Удалить тему «${selectedTopic.title || 'Без названия'}» вместе со всеми уроками?`)) return
    const next = (selectedSection?.topics || []).filter((t) => t.id !== selectedTopic.id)
    updateSection((s) => ({ ...s, topics: next }))
    setSelectedTopicId(next[0]?.id || null)
  }

  const moveSection = (index, direction) => {
    const next = [...sections]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setSections(next.map((s, i) => ({ ...s, order: i + 1 })))
  }

  const moveTopic = (index, direction) => {
    if (!selectedSection) return
    const list = [...(selectedSection.topics || [])]
    const target = index + direction
    if (target < 0 || target >= list.length) return
    ;[list[index], list[target]] = [list[target], list[index]]
    updateSection((s) => ({ ...s, topics: list.map((t, i) => ({ ...t, order: i + 1 })) }))
  }

  const openLesson = (lesson) => setEditingLesson({ sectionId: selectedSection.id, topicId: selectedTopic.id, lessonId: lesson.id })

  const currentLesson = editingLesson
    ? selectedTopic?.lessons?.find((l) => l.id === editingLesson.lessonId)
    : null

  const updateLesson = (updater) => {
    if (!selectedTopic || !currentLesson) return
    const nextLesson = updater(clone(currentLesson))
    updateTopic((t) => ({ ...t, lessons: (t.lessons || []).map((l) => l.id === currentLesson.id ? nextLesson : l) }))
  }

  const addLesson = () => {
    if (!selectedTopic) return
    const lessons = selectedTopic.lessons || []
    const lesson = { id: makeId(lessons, 'les-'), type: 'new', title: 'Новый урок', duration: 5, points: 10, theory: [], tasks: [] }
    updateTopic((t) => ({ ...t, lessons: [...(t.lessons || []), lesson] }))
    setEditingLesson({ sectionId: selectedSection.id, topicId: selectedTopic.id, lessonId: lesson.id })
  }

  const duplicateLesson = (lesson) => {
    const lessons = selectedTopic?.lessons || []
    const copy = clone(lesson)
    copy.id = makeId(lessons, 'les-')
    copy.title = `${copy.title || 'Урок'} (копия)`
    updateTopic((t) => ({ ...t, lessons: [...(t.lessons || []), copy] }))
    setEditingLesson({ sectionId: selectedSection.id, topicId: selectedTopic.id, lessonId: copy.id })
  }

  const deleteLesson = (lessonId) => {
    if (!selectedTopic) return
    updateTopic((t) => ({ ...t, lessons: (t.lessons || []).filter((l) => l.id !== lessonId) }))
    if (editingLesson?.lessonId === lessonId) setEditingLesson(null)
  }

  const moveLesson = (index, direction) => {
    const lessons = [...(selectedTopic?.lessons || [])]
    const target = index + direction
    if (target < 0 || target >= lessons.length) return
    ;[lessons[index], lessons[target]] = [lessons[target], lessons[index]]
    updateTopic((t) => ({ ...t, lessons }))
  }

  const search = query.trim().toLowerCase()
  const matches = useMemo(() => search ? sections.flatMap(section =>
    (section.topics || []).flatMap(topic => (topic.lessons || [])
      .filter(lesson => [lesson.id, lesson.title, topic.title, section.title].join(' ').toLowerCase().includes(search))
      .map(lesson => ({ section, topic, lesson })))) : [], [sections, search])
  const filteredLessons = selectedTopic?.lessons || []

  if (editingLesson && currentLesson) {
    return (
      <LessonEditor
        lesson={currentLesson}
        topic={selectedTopic}
        onChange={updateLesson}
        onBack={() => setEditingLesson(null)}
        onDuplicate={() => duplicateLesson(currentLesson)}
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl p-3.5" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <p className="font-display text-[16px] font-bold">Структура курса</p>
            <p className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>Слева — разделы и темы, справа — уроки. Нажмите на урок, чтобы открыть полноценный редактор.</p>
          </div>
          <button onClick={addSection} className="shrink-0 px-3 py-2 rounded-xl text-[12px] font-bold text-white flex items-center gap-1.5" style={{ background: 'var(--primary)' }}><Icon name="Plus" size={14} /> Раздел</button>
        </div>

        <input type="search" aria-label="Поиск по всему курсу" placeholder="Найти урок по названию, теме или ID" value={query} onChange={event => setQuery(event.target.value)} className="mb-3 w-full rounded-xl border p-3 text-sm" />
        {search && <div className="mb-3 grid gap-1">
          <p role="status" className="text-sm">Найдено уроков: {matches.length}</p>
          {matches.map(({ section, topic, lesson }) => <button key={JSON.stringify([section.id, topic.id, lesson.id])} className="rounded-xl bg-[var(--surface-muted)] p-2 text-left" onClick={() => {
            setSelectedSectionId(section.id)
            setSelectedTopicId(topic.id)
            setEditingLesson({ sectionId: section.id, topicId: topic.id, lessonId: lesson.id })
          }}>
            <strong>{lesson.title || lesson.id}</strong><small className="block">{section.title} / {topic.title}</small>
          </button>)}
        </div>}
        <div className={search ? 'hidden' : 'grid xl:grid-cols-[minmax(120px,1fr)_minmax(120px,1fr)_minmax(240px,2fr)] gap-2.5'}>
          <div className="rounded-xl p-2" style={{ background: 'var(--bg)' }}>
            <p className="text-[10.5px] font-bold uppercase tracking-wide px-1.5 mb-1.5" style={{ color: 'var(--ink-faint)' }}>Разделы</p>
            <div className="flex md:flex-col gap-1.5 overflow-x-auto">
              {sections.map((section, i) => (
                <div key={section.id} className="min-w-[145px] md:min-w-0 rounded-xl px-2.5 py-2 flex items-center gap-2" style={{ background: selectedSection?.id === section.id ? 'var(--surface)' : 'transparent', color: 'var(--ink)', boxShadow: selectedSection?.id === section.id ? 'var(--shadow-card)' : 'none' }}>
                  <button onClick={() => selectSection(section)} className="min-w-0 flex-1 flex items-center gap-2 text-left">
                    <Icon name={section.icon || 'BookOpen'} size={15} style={{ color: selectedSection?.id === section.id ? 'var(--primary)' : 'var(--ink-faint)' }} />
                    <span className="min-w-0 flex-1"><span className="block text-[12px] font-bold truncate">{section.title || 'Без названия'}</span><span className="block text-[10px]" style={{ color: 'var(--ink-faint)' }}>{section.topics?.length || 0} тем</span></span>
                  </button>
                  <span className="hidden md:flex flex-col"><button onClick={() => moveSection(i, -1)} disabled={i === 0} className="p-0.5 disabled:opacity-20"><Icon name="ChevronUp" size={11} /></button><button onClick={() => moveSection(i, 1)} disabled={i === sections.length - 1} className="p-0.5 disabled:opacity-20"><Icon name="ChevronDown" size={11} /></button></span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl p-2" style={{ background: 'var(--bg)' }}>
            <div className="flex items-center justify-between px-1.5 mb-1.5"><p className="text-[10.5px] font-bold uppercase tracking-wide" style={{ color: 'var(--ink-faint)' }}>Темы</p><button onClick={addTopic} disabled={!selectedSection} className="p-1 rounded-lg disabled:opacity-30" style={{ color: 'var(--primary)' }}><Icon name="Plus" size={14} /></button></div>
            {selectedSection ? (selectedSection.topics || []).map((topic, i) => (
              <div key={topic.id} className="w-full rounded-xl px-2.5 py-2 mb-1 flex items-center gap-2" style={{ background: selectedTopic?.id === topic.id ? 'var(--surface)' : 'transparent', boxShadow: selectedTopic?.id === topic.id ? 'var(--shadow-card)' : 'none' }}>
                <button onClick={() => setSelectedTopicId(topic.id)} className="min-w-0 flex-1 flex items-center gap-2 text-left">
                  <Icon name={topic.icon || 'BookOpen'} size={14} style={{ color: selectedTopic?.id === topic.id ? 'var(--primary)' : 'var(--ink-faint)' }} />
                  <span className="min-w-0 flex-1"><span className="block text-[12px] font-bold truncate">{topic.title || 'Без названия'}</span><span className="block text-[10px]" style={{ color: 'var(--ink-faint)' }}>{topic.lessons?.length || 0} уроков</span></span>
                </button>
                <span className="hidden md:flex flex-col"><button onClick={() => moveTopic(i, -1)} disabled={i === 0} className="p-0.5 disabled:opacity-20"><Icon name="ChevronUp" size={10} /></button><button onClick={() => moveTopic(i, 1)} disabled={i === selectedSection.topics.length - 1} className="p-0.5 disabled:opacity-20"><Icon name="ChevronDown" size={10} /></button></span>
              </div>
            )) : <p className="text-[11px] p-2" style={{ color: 'var(--ink-faint)' }}>Создайте раздел.</p>}
          </div>

          <div className="rounded-xl p-2" style={{ background: 'var(--bg)' }}>
            <div className="flex items-center gap-2 mb-2">
              <button onClick={addLesson} disabled={!selectedTopic} className="px-3 py-2 rounded-xl text-[12px] font-bold text-white flex items-center gap-1.5 disabled:opacity-40" style={{ background: 'var(--primary)' }}><Icon name="Plus" size={14} /> Урок</button>
            </div>
            {selectedTopic && <div className="mb-2 px-1 text-[11px]" style={{ color: 'var(--ink-faint)' }}>{selectedSection?.title} / {selectedTopic.title}</div>}
            <div className="flex flex-col gap-1.5">
              {filteredLessons.map((lesson, i) => (
                <div key={lesson.id} className="rounded-xl p-2.5 flex items-center gap-2" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: lesson.type === 'final' ? 'rgba(244,122,98,.12)' : 'var(--orange-soft)', color: lesson.type === 'final' ? 'var(--coral)' : 'var(--primary)' }}><Icon name={lesson.type === 'final' ? 'Trophy' : lesson.type === 'reinforce' ? 'RotateCcw' : 'BookOpen'} size={15} /></div>
                  <button onClick={() => openLesson(lesson)} className="text-left min-w-0 flex-1"><span className="block text-[12.5px] font-bold truncate">{lesson.title || 'Без названия'}</span><span className="block text-[10.5px]" style={{ color: 'var(--ink-faint)' }}>{LESSON_TYPES.find((t) => t.value === lesson.type)?.label || 'Урок'} · {(lesson.tasks || []).length} заданий · {(lesson.theory || []).length} страниц</span></button>
                  <div className="flex items-center gap-0.5"><button onClick={() => moveLesson((selectedTopic.lessons || []).findIndex((l) => l.id === lesson.id), -1)} className="p-1 disabled:opacity-20" disabled={i === 0}><Icon name="ChevronUp" size={12} /></button><button onClick={() => moveLesson((selectedTopic.lessons || []).findIndex((l) => l.id === lesson.id), 1)} className="p-1 disabled:opacity-20" disabled={i === filteredLessons.length - 1}><Icon name="ChevronDown" size={12} /></button><button onClick={() => duplicateLesson(lesson)} className="p-1" title="Дублировать"><Icon name="Copy" size={12} /></button><button onClick={() => deleteLesson(lesson.id)} className="p-1" title="Удалить" style={{ color: 'var(--coral)' }}><Icon name="Trash2" size={12} /></button></div>
                </div>
              ))}
              {!selectedTopic && <p className="text-[11.5px] p-4 text-center" style={{ color: 'var(--ink-faint)' }}>Выберите тему.</p>}
              {selectedTopic && filteredLessons.length === 0 && <p className="text-[11.5px] p-4 text-center" style={{ color: 'var(--ink-faint)' }}>Уроков пока нет. Нажмите «Урок», чтобы создать первый.</p>}
            </div>
          </div>
        </div>
      </div>

      {selectedSection && (
        <EntityCard title="Настройки выбранного раздела" subtitle="Название, иконка и действия" defaultOpen={false}>
          <div className="grid grid-cols-[1fr_90px] gap-2"><Field label="Название"><TextInput value={selectedSection.title} onChange={(v) => updateSection((s) => ({ ...s, title: v }))} /></Field><Field label="Иконка"><TextInput value={selectedSection.icon} onChange={(v) => updateSection((s) => ({ ...s, icon: v }))} /></Field></div>
          <div className="flex gap-2"><button onClick={duplicateSection} className="flex-1 py-2.5 rounded-xl text-[12px] font-bold" style={{ background: 'var(--surface-muted)' }}><Icon name="Copy" size={13} /> Дублировать раздел</button><button onClick={deleteSection} className="flex-1 py-2.5 rounded-xl text-[12px] font-bold" style={{ background: 'rgba(244,122,98,.1)', color: 'var(--coral)' }}><Icon name="Trash2" size={13} /> Удалить раздел</button></div>
        </EntityCard>
      )}
      {selectedTopic && (
        <EntityCard title="Настройки выбранной темы" subtitle="Название, иконка и действия" defaultOpen={false}>
          <div className="grid grid-cols-[1fr_90px] gap-2"><Field label="Название"><TextInput value={selectedTopic.title} onChange={(v) => updateTopic((t) => ({ ...t, title: v }))} /></Field><Field label="Иконка"><TextInput value={selectedTopic.icon} onChange={(v) => updateTopic((t) => ({ ...t, icon: v }))} /></Field></div>
          <div className="flex gap-2"><button onClick={duplicateTopic} className="flex-1 py-2.5 rounded-xl text-[12px] font-bold" style={{ background: 'var(--surface-muted)' }}><Icon name="Copy" size={13} /> Дублировать тему</button><button onClick={deleteTopic} className="flex-1 py-2.5 rounded-xl text-[12px] font-bold" style={{ background: 'rgba(244,122,98,.1)', color: 'var(--coral)' }}><Icon name="Trash2" size={13} /> Удалить тему</button></div>
        </EntityCard>
      )}
    </div>
  )
}

function LessonEditor({ lesson, topic, onChange, onBack, onDuplicate }) {
  const [step, setStep] = useState('overview')
  const [previewTask, setPreviewTask] = useState(0)

  const tasks = lesson.tasks || []
  const theory = lesson.theory || []
  const taskOps = listOps(tasks, (next) => onChange((l) => ({ ...l, tasks: next })))
  const theoryOps = listOps(theory, (next) => onChange((l) => ({ ...l, theory: next })))

  const updateTask = (i, updater) => onChange((l) => ({ ...l, tasks: (l.tasks || []).map((t, idx) => idx === i ? updater(clone(t)) : t) }))
  const updateTheory = (i, updater) => onChange((l) => ({ ...l, theory: (l.theory || []).map((b, idx) => idx === i ? updater(clone(b)) : b) }))

  const addTask = () => {
    const task = newTask(makeId(tasks, 't'))
    onChange((l) => ({ ...l, tasks: [...(l.tasks || []), task] }))
    setStep('tasks')
    setPreviewTask(tasks.length)
  }
  const addTheory = () => { onChange((l) => ({ ...l, theory: [...(l.theory || []), { heading: '', text: '', formula: '', latex: '', image: '' }] })); setStep('theory') }

  const move = (listName, index, direction) => onChange((l) => {
    const list = [...(l[listName] || [])]
    const target = index + direction
    if (target < 0 || target >= list.length) return l
    ;[list[index], list[target]] = [list[target], list[index]]
    return { ...l, [listName]: list }
  })

  return (
    <div className="fixed inset-0 z-[80] flex flex-col" style={{ background: 'var(--bg)' }}>
      <header className="shrink-0 border-b px-3 py-2.5" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        <div className="max-w-[1100px] mx-auto flex items-center gap-2">
          <button onClick={onBack} className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--surface-muted)' }}><Icon name="ChevronLeft" size={18} /></button>
          <div className="min-w-0 flex-1"><p className="text-[10.5px]" style={{ color: 'var(--ink-faint)' }}>{topic?.title || 'Тема'} · редактор урока</p><input value={lesson.title || ''} onChange={(e) => onChange((l) => ({ ...l, title: e.target.value }))} className="w-full bg-transparent font-display text-[17px] font-bold outline-none truncate" /></div>
          <button onClick={onDuplicate} className="hidden sm:flex px-3 py-2 rounded-xl text-[12px] font-bold items-center gap-1.5" style={{ background: 'var(--surface-muted)' }}><Icon name="Copy" size={14} /> Дублировать</button>
        </div>
      </header>

      <div className="shrink-0 border-b overflow-x-auto" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        <div className="max-w-[1100px] mx-auto flex gap-1 px-3 py-2">
          {LESSON_STEPS.map((s) => <button key={s.id} onClick={() => setStep(s.id)} className="shrink-0 px-3 py-2 rounded-xl text-[12px] font-bold flex items-center gap-1.5" style={{ background: step === s.id ? 'var(--primary)' : 'var(--surface-muted)', color: step === s.id ? '#fff' : 'var(--ink-soft)' }}><Icon name={s.icon} size={14} /> {s.label}{s.id === 'theory' && ` · ${theory.length}`}{s.id === 'tasks' && ` · ${tasks.length}`}</button>)}
        </div>
      </div>

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-[1100px] mx-auto p-3 pb-28">
          {step === 'overview' && <OverviewStep lesson={lesson} onChange={onChange} />}
          {step === 'theory' && <TheoryStep theory={theory} theoryOps={theoryOps} updateTheory={updateTheory} move={move} addTheory={addTheory} />}
          {step === 'tasks' && <TasksStep tasks={tasks} taskOps={taskOps} updateTask={updateTask} move={move} addTask={addTask} />}
          {step === 'preview' && <PreviewStep lesson={lesson} previewTask={previewTask} setPreviewTask={setPreviewTask} />}
        </div>
      </main>

      <footer className="fixed bottom-0 inset-x-0 border-t px-3 py-2.5" style={{ borderColor: 'var(--border)', background: 'rgba(255,255,255,.94)', backdropFilter: 'blur(10px)' }}>
        <div className="max-w-[1100px] mx-auto flex items-center justify-between gap-2"><span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>{theory.length} страниц теории · {tasks.length} заданий</span><button onClick={onBack} className="px-5 py-2.5 rounded-xl font-bold text-[12.5px] text-white" style={{ background: 'var(--primary)' }}>Готово</button></div>
      </footer>
    </div>
  )
}

function OverviewStep({ lesson, onChange }) {
  return <div className="grid md:grid-cols-2 gap-3">
    <section className="rounded-2xl p-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
      <p className="font-display font-bold text-[16px] mb-3">Основные настройки</p>
      <Field label="Название урока"><TextInput value={lesson.title} onChange={(v) => onChange((l) => ({ ...l, title: v }))} /></Field>
      <div className="grid grid-cols-2 gap-2"><Field label="Тип"><Select centered value={lesson.type || 'new'} options={LESSON_TYPES} onChange={(v) => onChange((l) => ({ ...l, type: v }))} /></Field><Field label="Длительность, мин"><NumberInput value={lesson.duration || 5} min={1} onChange={(v) => onChange((l) => ({ ...l, duration: v }))} /></Field></div>
      <Field label="Очки за урок"><NumberInput value={lesson.points || 0} min={0} onChange={(v) => onChange((l) => ({ ...l, points: v }))} /></Field>
      <Field label="Краткое описание" hint="Необязательно. Помогает менеджеру быстро понять содержание урока."><TextArea value={lesson.description} onChange={(v) => onChange((l) => ({ ...l, description: v }))} rows={4} /></Field>
    </section>
    <section className="rounded-2xl p-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
      <p className="font-display font-bold text-[16px] mb-3">Контроль качества</p>
      <div className="grid grid-cols-2 gap-2 mb-3"><Stat label="Теория" value={`${lesson.theory?.length || 0} стр.`} icon="BookOpen" /><Stat label="Задания" value={lesson.tasks?.length || 0} icon="Target" /><Stat label="Очки" value={lesson.points || 0} icon="Star" /><Stat label="Время" value={`${lesson.duration || 0} мин`} icon="Clock" /></div>
      <div className="rounded-xl p-3" style={{ background: 'var(--bg)' }}><p className="text-[12px] font-bold mb-1">Рекомендация</p><p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>Сначала добавьте теорию, затем задания. В «Проверке» можно быстро пройти содержимое глазами перед публикацией.</p></div>
    </section>
  </div>
}

function Stat({ label, value, icon }) { return <div className="rounded-xl p-2.5" style={{ background: 'var(--bg)' }}><div className="flex items-center gap-1.5 mb-1"><Icon name={icon} size={13} style={{ color: 'var(--primary)' }} /><span className="text-[10px]" style={{ color: 'var(--ink-faint)' }}>{label}</span></div><p className="font-bold text-[14px]">{value}</p></div> }

function TheoryStep({ theory, theoryOps, updateTheory, move, addTheory }) {
  return <div className="max-w-[850px] mx-auto flex flex-col gap-2.5">
    <div className="rounded-2xl p-3.5" style={{ background: 'var(--surface-muted)' }}><p className="font-bold text-[13px]">Теория урока</p><p className="text-[11px] mt-1" style={{ color: 'var(--ink-soft)' }}>Каждая карточка — отдельная страница. Можно добавить текст, изображение и LaTeX. Порядок карточек совпадает с порядком показа ученику.</p></div>
    {theory.map((block, i) => <EntityCard key={i} title={block.heading || `Страница ${i + 1}`} subtitle={`Страница ${i + 1}`} defaultOpen={i === 0} onDelete={() => theoryOps.remove(i)}>
      <div className="flex gap-1 mb-2"><button onClick={() => move('theory', i, -1)} disabled={i === 0} className="px-2 py-1 rounded-lg text-[10.5px] font-bold disabled:opacity-30" style={{ background: 'var(--surface-muted)' }}><Icon name="ChevronUp" size={12} /> Выше</button><button onClick={() => move('theory', i, 1)} disabled={i === theory.length - 1} className="px-2 py-1 rounded-lg text-[10.5px] font-bold disabled:opacity-30" style={{ background: 'var(--surface-muted)' }}><Icon name="ChevronDown" size={12} /> Ниже</button></div>
      <Field label="Заголовок"><TextInput value={block.heading} onChange={(v) => updateTheory(i, (b) => ({ ...b, heading: v }))} /></Field>
      <Field label="Текст"><TextArea value={block.text} onChange={(v) => updateTheory(i, (b) => ({ ...b, text: v }))} rows={6} /></Field>
      <Field label="Изображение (URL)" hint="Прямая ссылка на изображение. Можно оставить пустым."><TextInput value={block.image} onChange={(v) => updateTheory(i, (b) => ({ ...b, image: v }))} placeholder="https://..." /></Field>
      <div className="grid md:grid-cols-2 gap-2"><Field label="Формула"><TextInput value={block.formula} onChange={(v) => updateTheory(i, (b) => ({ ...b, formula: v }))} /></Field><Field label="LaTeX"><TextInput mono value={block.latex} onChange={(v) => updateTheory(i, (b) => ({ ...b, latex: v }))} placeholder="\\frac{a}{b}" /></Field></div>
    </EntityCard>)}
    <AddButton label="Добавить страницу теории" onClick={addTheory} />
  </div>
}

function TasksStep({ tasks, taskOps, updateTask, move, addTask }) {
  return <div className="max-w-[900px] mx-auto flex flex-col gap-2.5">
    <div className="rounded-2xl p-3.5" style={{ background: 'var(--surface-muted)' }}><p className="font-bold text-[13px]">Задания</p><p className="text-[11px] mt-1" style={{ color: 'var(--ink-soft)' }}>Задания идут сверху вниз. Для каждого можно настроить изображение, LaTeX, подсказку и правильный ответ. Для соотнесения доступен режим «много ко многим».</p></div>
    {tasks.map((task, i) => <EntityCard key={task.id || i} title={task.question || `Задание ${i + 1}`} subtitle={`${TASK_TYPES.find((t) => t.value === task.type)?.label || 'Задание'} · №${i + 1}`} defaultOpen={i === 0} onDuplicate={() => taskOps.duplicate(i, (t) => ({ ...t, id: makeId(tasks, 't') }))} onDelete={() => taskOps.remove(i)}>
      <div className="flex gap-1 mb-2"><button onClick={() => move('tasks', i, -1)} disabled={i === 0} className="px-2 py-1 rounded-lg text-[10.5px] font-bold disabled:opacity-30" style={{ background: 'var(--surface-muted)' }}><Icon name="ChevronUp" size={12} /> Выше</button><button onClick={() => move('tasks', i, 1)} disabled={i === tasks.length - 1} className="px-2 py-1 rounded-lg text-[10.5px] font-bold disabled:opacity-30" style={{ background: 'var(--surface-muted)' }}><Icon name="ChevronDown" size={12} /> Ниже</button></div>
      <TaskFields task={task} onChange={(updater) => updateTask(i, updater)} />
    </EntityCard>)}
    <AddButton label="Добавить задание" onClick={addTask} />
  </div>
}

function PreviewStep({ lesson, previewTask, setPreviewTask }) {
  const tasks = lesson.tasks || []
  const task = tasks[previewTask]
  const warnings = []
  if (!lesson.title?.trim()) warnings.push('Не задано название урока.')
  if (!tasks.length) warnings.push('В уроке нет заданий.')
  tasks.forEach((t, i) => {
    if (!t.question?.trim()) warnings.push(`Задание ${i + 1}: нет формулировки вопроса.`)
    if (t.type === 'choice' && (t.options || []).filter(Boolean).length < 2) warnings.push(`Задание ${i + 1}: нужно минимум два варианта ответа.`)
    if (t.type === 'match' && t.matchMode === 'many' && !(t.matches || []).length) warnings.push(`Задание ${i + 1}: не задано ни одного соответствия.`)
  })
  return <div className="max-w-[700px] mx-auto">
    <div className="rounded-2xl p-4 mb-3" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}><p className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>{lesson.type === 'new' ? 'Новая тема' : lesson.type === 'reinforce' ? 'Закрепление' : 'Итоговое занятие'} · {lesson.duration || 0} мин</p><h2 className="font-display text-[20px] font-bold mt-1 [overflow-wrap:anywhere]"><RichText>{lesson.title || 'Без названия'}</RichText></h2><p className="text-[12px] mt-1" style={{ color: 'var(--ink-soft)' }}>{lesson.theory?.length || 0} страниц теории · {tasks.length} заданий · {lesson.points || 0} очков</p></div>
    <div className="rounded-2xl p-3 mb-3" style={{ background: warnings.length ? 'rgba(244,122,98,.08)' : 'rgba(71,190,145,.08)', border: `1px solid ${warnings.length ? 'rgba(244,122,98,.22)' : 'rgba(71,190,145,.22)'}` }}>
      <div className="flex items-center gap-2 mb-1"><Icon name={warnings.length ? 'CircleAlert' : 'Check'} size={15} style={{ color: warnings.length ? 'var(--coral)' : 'var(--mint)' }} /><p className="font-bold text-[12px]">{warnings.length ? `Нужно проверить: ${warnings.length}` : 'Урок выглядит готовым к публикации'}</p></div>
      {warnings.length > 0 && <ul className="list-disc pl-5 text-[11px]" style={{ color: 'var(--ink-soft)' }}>{warnings.slice(0, 8).map((w, i) => <li key={i}>{w}</li>)}</ul>}
    </div>
    {lesson.theory?.length > 0 && <div className="rounded-2xl p-4 mb-3" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}><p className="text-[11px] font-bold mb-2" style={{ color: 'var(--primary)' }}>Теория</p>{lesson.theory.map((b, i) => <div key={i} className="border-b last:border-0 py-2.5" style={{ borderColor: 'var(--border)' }}><p className="font-bold text-[13px]"><RichText>{b.heading || `Страница ${i + 1}`}</RichText></p><p className="text-[12px] mt-1 whitespace-pre-wrap" style={{ color: 'var(--ink-soft)' }}><RichText>{b.text || 'Текст не добавлен'}</RichText></p>{(b.latex || b.formula) && <Formula latex={b.latex} fallback={b.formula} displayMode />}{b.image && <img src={b.image} alt="" className="mt-2 max-h-44 rounded-xl object-contain" onError={(e) => { e.currentTarget.style.display = 'none' }} />}</div>)}</div>}
    <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}><div className="flex items-center justify-between mb-2"><p className="text-[11px] font-bold" style={{ color: 'var(--primary)' }}>Задания</p><div className="flex gap-1">{tasks.map((_, i) => <button key={i} onClick={() => setPreviewTask(i)} className="w-6 h-6 rounded-lg text-[10px] font-bold" style={{ background: i === previewTask ? 'var(--primary)' : 'var(--surface-muted)', color: i === previewTask ? '#fff' : 'var(--ink-soft)' }}>{i + 1}</button>)}</div></div>{task ? <PreviewTask task={task} /> : <p className="text-[12px]" style={{ color: 'var(--ink-faint)' }}>Добавьте хотя бы одно задание.</p>}</div>
  </div>
}

function PreviewTask({ task }) {
  return <div><p className="font-bold text-[15px] whitespace-pre-wrap"><RichText>{task.question || 'Без вопроса'}</RichText></p>{task.image && <img src={task.image} alt={task.imageAlt || ''} className="max-h-48 max-w-full rounded-xl object-contain my-3" onError={(e) => { e.currentTarget.style.display = 'none' }} />}{(task.latex || task.formula) && <div className="rounded-xl p-3 my-2" style={{ background: 'var(--bg)' }}><Formula latex={task.latex} fallback={task.formula} displayMode /></div>}{task.type === 'choice' && <div className="flex flex-col gap-1.5 mt-3">{(task.options || []).map((o, i) => <div key={i} className="rounded-xl border p-2.5 text-[12px]" style={{ borderColor: i === task.correct ? 'var(--mint)' : 'var(--border)' }}><RichText>{o || `Вариант ${i + 1}`}</RichText></div>)}</div>}{task.type === 'input' && <div className="rounded-xl border p-3 mt-3 text-[12px]" style={{ borderColor: 'var(--border)', color: 'var(--ink-faint)' }}>Поле ввода ответа</div>}{task.type === 'truefalse' && <div className="grid grid-cols-2 gap-2 mt-3"><div className="rounded-xl border p-3 text-center text-[12px]">Верно</div><div className="rounded-xl border p-3 text-center text-[12px]">Неверно</div></div>}{task.type === 'match' && <div className="rounded-xl p-3 mt-3" style={{ background: 'var(--bg)' }}><p className="text-[11px] font-bold mb-1">Соотнесение</p><p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>{task.matchMode === 'many' ? 'Много ко многим' : 'Один к одному'}</p></div>}{(task.hint1 || task.hint || task.hint2) && <div className="mt-3 space-y-2 text-[11px]" style={{ color: 'var(--ink-faint)' }}>{(task.hint1 || task.hint) && <p><b>Подсказка 1:</b> <RichText>{task.hint1 || task.hint}</RichText></p>}{task.hint2 && <p><b>Подсказка 2:</b> <RichText>{task.hint2}</RichText></p>}</div>}</div>
}

function TaskFields({ task, onChange }) {
  return <>
    <Field label="Тип задания"><Select value={task.type || 'choice'} options={TASK_TYPES} onChange={(v) => onChange((t) => {
      if (v === 'choice') return { ...t, type: v, options: t.options?.length ? t.options : ['', ''], correct: 0 }
      if (v === 'truefalse') return { ...t, type: v, correct: Boolean(t.correct) }
      if (v === 'match') return { ...t, type: v, pairs: t.pairs?.length ? t.pairs : [{ left: '', right: '' }] }
      return { ...t, type: v, correct: typeof t.correct === 'string' ? t.correct : '' }
    })} /></Field>
    <Field label="Вопрос / формулировка"><TextArea value={task.question} onChange={(v) => onChange((t) => ({ ...t, question: v }))} rows={3} /></Field>
    <div className="grid md:grid-cols-2 gap-2"><Field label="Картинка (URL)"><TextInput value={task.image} onChange={(v) => onChange((t) => ({ ...t, image: v }))} placeholder="https://..." /></Field><Field label="Alt-текст"><TextInput value={task.imageAlt} onChange={(v) => onChange((t) => ({ ...t, imageAlt: v }))} /></Field></div>
    {task.type === 'choice' && <Field label="Варианты ответа" hint="Отметьте правильный вариант слева."><OptionsEditor task={task} onChange={onChange} /></Field>}
    {task.type === 'input' && <Field label="Правильный ответ"><TextInput value={task.correct} onChange={(v) => onChange((t) => ({ ...t, correct: v }))} /></Field>}
    {task.type === 'truefalse' && <Field label="Правильный ответ"><BoolSelect value={Boolean(task.correct)} onChange={(v) => onChange((t) => ({ ...t, correct: v }))} /></Field>}
    {task.type === 'match' && <Field label="Соотнесение" hint="В режиме «много ко многим» один элемент слева может быть связан с несколькими элементами справа и наоборот."><Toggle checked={task.matchMode === 'many'} onChange={(v) => onChange((t) => v ? { ...t, matchMode: 'many', leftItems: t.leftItems || [], rightItems: t.rightItems || [], matches: t.matches || [] } : { ...t, matchMode: 'one' })} label={task.matchMode === 'many' ? 'Много ко многим' : 'Один к одному'} />{task.matchMode === 'many' ? <ManyMatchEditor task={task} onChange={onChange} /> : <PairsEditor task={task} onChange={onChange} />}</Field>}
    <Field label="Формула к заданию (LaTeX)"><TextInput mono value={task.latex} onChange={(v) => onChange((t) => ({ ...t, latex: v }))} placeholder="\\frac{a}{b}" /></Field>
    <div className="grid md:grid-cols-2 gap-2"><Field label="Подсказка 1" hint="Показывается после первой ошибки. LaTeX можно писать как $\\frac{a}{b}$ или \\(x^2\\)."><TextArea value={task.hint1 ?? task.hint ?? ''} onChange={(v) => onChange((t) => ({ ...t, hint1: v, hint: v }))} rows={3} /></Field><Field label="Подсказка 2" hint="Показывается после второй ошибки. Поддерживается LaTeX."><TextArea value={task.hint2 || ''} onChange={(v) => onChange((t) => ({ ...t, hint2: v }))} rows={3} /></Field></div>
    <Field label="Разбор решения"><TextArea value={Array.isArray(task.solution) ? task.solution.join('\n\n') : task.solution || ''} onChange={(v) => onChange((t) => ({ ...t, solution: v.split(/\n\s*\n/).filter(Boolean) }))} rows={5} placeholder="Каждый абзац — отдельный шаг разбора." /></Field>
  </>
}

function OptionsEditor({ task, onChange }) {
  const options = task.options || []
  return <div className="flex flex-col gap-1.5">{options.map((opt, i) => <div key={i} className="flex items-center gap-1.5"><button onClick={() => onChange((t) => ({ ...t, correct: i }))} className="w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0" style={{ borderColor: task.correct === i ? 'var(--mint)' : 'var(--border)', background: task.correct === i ? 'var(--mint)' : 'transparent' }}>{task.correct === i && <Icon name="Check" size={13} style={{ color: '#fff' }} />}</button><div className="flex-1"><TextInput value={opt} onChange={(v) => onChange((t) => ({ ...t, options: (t.options || []).map((x, idx) => idx === i ? v : x) }))} placeholder={`Вариант ${i + 1}`} /></div><button onClick={() => onChange((t) => { const next = (t.options || []).filter((_, idx) => idx !== i); return { ...t, options: next.length ? next : [''], correct: Math.min(Number(t.correct) || 0, Math.max(0, next.length - 1)) } })} className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'var(--surface-muted)', color: 'var(--coral)' }}><Icon name="Trash2" size={13} /></button></div>)}<button onClick={() => onChange((t) => ({ ...t, options: [...(t.options || []), ''] }))} className="self-start text-[11.5px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить вариант</button></div>
}

function ManyMatchEditor({ task, onChange }) {
  const left = task.leftItems || [], right = task.rightItems || [], matches = task.matches || []
  const toggle = (leftId, rightId) => onChange((t) => { const exists = (t.matches || []).some((m) => m.leftId === leftId && m.rightId === rightId); return { ...t, matches: exists ? t.matches.filter((m) => !(m.leftId === leftId && m.rightId === rightId)) : [...(t.matches || []), { id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, leftId, rightId }] } })
  const removeLeft = (id) => onChange((t) => ({ ...t, leftItems: (t.leftItems || []).filter((x) => x.id !== id), matches: (t.matches || []).filter((m) => m.leftId !== id) }))
  const removeRight = (id) => onChange((t) => ({ ...t, rightItems: (t.rightItems || []).filter((x) => x.id !== id), matches: (t.matches || []).filter((m) => m.rightId !== id) }))
  return <div className="mt-2 flex flex-col gap-2"><div className="grid md:grid-cols-2 gap-2"><div className="rounded-xl p-2.5" style={{ background: 'var(--bg)' }}><p className="text-[10.5px] font-bold mb-1.5">Элементы слева</p>{left.map((x, i) => <div key={x.id} className="flex gap-1 mb-1"><TextInput value={x.text} onChange={(v) => onChange((t) => ({ ...t, leftItems: t.leftItems.map((y, j) => j === i ? { ...y, text: v } : y) }))} /><button onClick={() => removeLeft(x.id)} className="w-7 rounded-lg" style={{ color: 'var(--coral)' }}><Icon name="X" size={13} /></button></div>)}<button onClick={() => onChange((t) => ({ ...t, leftItems: [...(t.leftItems || []), { id: `l-${Date.now()}`, text: '' }] }))} className="text-[11px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить</button></div><div className="rounded-xl p-2.5" style={{ background: 'var(--bg)' }}><p className="text-[10.5px] font-bold mb-1.5">Варианты справа</p>{right.map((x, i) => <div key={x.id} className="flex gap-1 mb-1"><TextInput value={x.text} onChange={(v) => onChange((t) => ({ ...t, rightItems: t.rightItems.map((y, j) => j === i ? { ...y, text: v } : y) }))} /><button onClick={() => removeRight(x.id)} className="w-7 rounded-lg" style={{ color: 'var(--coral)' }}><Icon name="X" size={13} /></button></div>)}<button onClick={() => onChange((t) => ({ ...t, rightItems: [...(t.rightItems || []), { id: `r-${Date.now()}`, text: '' }] }))} className="text-[11px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить</button></div></div><div className="overflow-x-auto rounded-xl p-2" style={{ background: 'var(--bg)' }}><table className="w-full text-[10.5px]"><thead><tr><th className="text-left p-1">Связи</th>{right.map((r) => <th key={r.id} className="p-1 min-w-[70px]">{r.text || '—'}</th>)}</tr></thead><tbody>{left.map((l) => <tr key={l.id}><td className="p-1 font-semibold">{l.text || '—'}</td>{right.map((r) => { const active = matches.some((m) => m.leftId === l.id && m.rightId === r.id); return <td key={r.id} className="p-1 text-center"><button onClick={() => toggle(l.id, r.id)} className="w-7 h-7 rounded-lg" style={{ background: active ? 'var(--primary)' : 'var(--surface)', color: active ? '#fff' : 'var(--ink-faint)' }}>{active ? <Icon name="Check" size={13} /> : <Icon name="Plus" size={11} />}</button></td>})}</tr>)}</tbody></table></div></div>
}

function PairsEditor({ task, onChange }) {
  const pairs = task.pairs || []
  return <div className="flex flex-col gap-1.5 mt-2">{pairs.map((p, i) => <div key={i} className="grid grid-cols-[1fr_1fr_32px] gap-1.5"><TextInput mono value={p.left} onChange={(v) => onChange((t) => ({ ...t, pairs: (t.pairs || []).map((x, j) => j === i ? { ...x, left: v } : x) }))} placeholder="Слева" /><TextInput value={p.right} onChange={(v) => onChange((t) => ({ ...t, pairs: (t.pairs || []).map((x, j) => j === i ? { ...x, right: v } : x) }))} placeholder="Справа" /><button onClick={() => onChange((t) => ({ ...t, pairs: (t.pairs || []).filter((_, j) => j !== i) }))} style={{ color: 'var(--coral)' }}><Icon name="Trash2" size={13} /></button></div>)}<button onClick={() => onChange((t) => ({ ...t, pairs: [...(t.pairs || []), { left: '', right: '' }] }))} className="self-start text-[11px] font-bold" style={{ color: 'var(--primary)' }}>+ Добавить пару</button></div>
}
