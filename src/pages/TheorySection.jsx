import { matchesMaterial } from '../utils/materialSearch'
import MaterialLoadState from '../components/MaterialLoadState'
import { useMaterialContent } from '../utils/useMaterialContent'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { getTheory } from '../data/theory'
import { getTelegramWebApp, syncTelegramBackButton } from '../utils/telegram'
import Formula from '../components/Formula'
import RichText from '../components/RichText'
import Icon from '../components/Icon'
import Mascot from '../components/Mascot'
import MaterialListItem from '../components/MaterialListItem'

// Раздел "Теория" внутри объединённой страницы "Материалы" — предмет
// выбирается снаружи (общий переключатель на всю страницу материалов)
export default function TheorySection({ subjectId, query, onDepthChange }) {
  const [noteId, setNoteId] = useState(null)
  const [sectionId, setSectionId] = useState(null)
  useMaterialContent(subjectId, 'theory')

  const data = getTheory(subjectId)
  const sections = data.sections.filter((section) => matchesMaterial(query, section.title, section.notes))
  const activeSection = data.sections.find((section) => section.id === sectionId)
  const activeNote = activeSection?.notes.find((note) => note.id === noteId)
  const visibleNotes = activeSection?.notes.filter((note) => matchesMaterial(query, activeSection.title, note)) || []
  const noteIndex = visibleNotes.findIndex((note) => note.id === noteId)
  const youtubeEmbedUrl = (url) => {
    if (!url) return null
    try {
      const parsed = new URL(url)
      let id = ''
      if (parsed.hostname === 'youtu.be' || parsed.hostname.endsWith('.youtu.be')) id = parsed.pathname.split('/').filter(Boolean)[0] || ''
      else if (parsed.hostname.includes('youtube.com')) {
        if (parsed.pathname === '/watch') id = parsed.searchParams.get('v') || ''
        else if (parsed.pathname.startsWith('/embed/')) id = parsed.pathname.split('/')[2] || ''
        else if (parsed.pathname.startsWith('/shorts/')) id = parsed.pathname.split('/')[2] || ''
      }
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null
    } catch { return null }
  }
  const videoEmbedUrl = youtubeEmbedUrl(activeNote?.videoUrl)

  useEffect(() => {
    setSectionId(null)
    setNoteId(null)
  }, [subjectId])

  useEffect(() => {
    onDepthChange?.(Boolean(activeSection))
  }, [activeSection, onDepthChange])

  useEffect(() => {
    if (!activeSection) return
    const cleanup = syncTelegramBackButton(true, () => {
      if (activeNote) setNoteId(null)
      else setSectionId(null)
    })
    return () => {
      cleanup?.()
      getTelegramWebApp()?.BackButton?.hide()
    }
  }, [activeSection, activeNote])

  useEffect(() => { window.scrollTo(0, 0) }, [sectionId, noteId])

  return (
    <div>
      {!activeSection && (
        <div className="flex flex-col gap-2.5">
          {!data.sections.length && <MaterialLoadState subject={subjectId} kind="theory" empty="Конспектов пока нет." />}
          {query && !sections.length && data.sections.length > 0 && <p role="status">Конспектов по этому запросу нет.</p>}
          {sections.map((section,i) => (
            <MaterialListItem index={i} key={section.id} title={section.title} subtitle={`Темы · ${section.notes.length}`} onClick={() => setSectionId(section.id)} />
          ))}
        </div>
      )}

      {activeSection && !activeNote && (
        <motion.section key={activeSection.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
          <button type="button" onClick={() => setSectionId(null)} className="mb-4 flex items-center gap-1 text-[13px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
            <Icon name="ChevronLeft" size={16} /> К разделам
          </button>
          <h2 className="mb-4 flex items-center gap-2 font-display text-[22px] font-bold">
            <Icon name={activeSection.icon || 'BookOpen'} size={21} style={{ color: 'var(--primary)' }} /> <RichText>{activeSection.title}</RichText>
          </h2>
          <div className="flex flex-col gap-2.5">
            {visibleNotes.map((note) => (
              <MaterialListItem key={note.id} title={note.title} subtitle={note.summary} onClick={() => setNoteId(note.id)} />
            ))}
            {!activeSection.notes.length && <p className="text-sm" style={{ color: 'var(--ink-soft)' }}>В этом разделе пока нет тем.</p>}
          </div>
        </motion.section>
      )}

      {activeNote && (
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
          <button onClick={() => setNoteId(null)} className="flex items-center gap-1 text-[13px] font-semibold mb-4" style={{ color: 'var(--ink-soft)' }}>
            <Icon name="ChevronLeft" size={16} /> К темам
          </button>

          <div className="flex items-end gap-2.5 mb-4">
            <div className="w-14 h-14 flex items-center justify-center shrink-0">
              <Mascot pose="idea" size={66} />
            </div>
            <h2 className="font-display text-[22px] font-bold pb-1"><RichText>{activeNote.title}</RichText></h2>
          </div>

          {/* Видео показывается только если менеджер добавил корректную ссылку. */}
          {videoEmbedUrl && <div className="rounded-2xl mb-5 overflow-hidden relative" style={{ background: 'var(--hero)', aspectRatio: '16/9' }}>
            <iframe src={videoEmbedUrl} title={`Видеоразбор: ${activeNote.title}`} className="absolute inset-0 w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
          </div>}

          <div className="flex flex-col gap-4 mb-6">
            {activeNote.content.map((block, i) => (
              <div key={i}>
                <p className="font-bold text-[14px] mb-1"><RichText>{block.heading}</RichText></p>
                <p className="text-[14px] leading-relaxed mb-2" style={{ color: 'var(--ink-soft)' }}><RichText>{block.text}</RichText></p>
                {block.image && (
                  <img
                    src={block.image}
                    alt={block.imageAlt || block.heading || activeNote.title}
                    loading="lazy"
                    className="block w-full rounded-2xl mb-3 object-contain max-h-[min(65dvh,680px)] border"
                    style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                    onError={(e) => { e.currentTarget.parentElement?.removeChild(e.currentTarget) }}
                  />
                )}
                {(block.latex || block.formula) && (
                  <div className="rounded-2xl py-4 text-center" style={{ background: 'var(--blue-soft)' }}>
                    <Formula latex={block.latex} fallback={block.formula} size="md" color="var(--primary)" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {activeNote.example && (
            <div className="rounded-2xl p-4" style={{ background: 'var(--lilac-soft)', border: '1px solid var(--lilac-soft)' }}>
              <p className="font-bold text-[13.5px] mb-2 flex items-center gap-1.5" style={{ color: 'var(--secondary)' }}>
                <Icon name="Lightbulb" size={16} /> Разбор задачи
              </p>
              <p className="text-[13.5px] mb-3" style={{ color: 'var(--ink)' }}><RichText>{activeNote.example.condition}</RichText></p>
              <ol className="flex flex-col gap-2 mb-3">
                {activeNote.example.steps.map((step, i) => (
                  <li key={i} className="flex gap-2 text-[13px]" style={{ color: 'var(--ink-soft)' }}>
                    <span className="font-bold shrink-0" style={{ color: 'var(--secondary)' }}>{i + 1}.</span>
                    <RichText>{step}</RichText>
                  </li>
                ))}
              </ol>
              <div className="rounded-xl py-2.5 text-center font-bold text-[13.5px]" style={{ background: 'var(--surface)', color: 'var(--mint)' }}>
                Ответ: <RichText>{activeNote.example.answer}</RichText>
              </div>
            </div>
          )}
          {visibleNotes.length > 1 && <nav aria-label="Конспекты раздела" className="note-navigation">
            <button disabled={noteIndex <= 0} onClick={() => setNoteId(visibleNotes[noteIndex - 1].id)}>← Предыдущий</button>
            <button disabled={noteIndex >= visibleNotes.length - 1} onClick={() => setNoteId(visibleNotes[noteIndex + 1].id)}>Следующий →</button>
          </nav>}
        </motion.div>
      )}
    </div>
  )
}
