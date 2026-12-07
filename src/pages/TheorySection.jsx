import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { getTheory } from '../data/theory'
import { primeContent } from '../utils/courseCache'
import { getTelegramWebApp, syncTelegramBackButton } from '../utils/telegram'
import Formula from '../components/Formula'
import RichText from '../components/RichText'
import Icon from '../components/Icon'
import Mascot from '../components/Mascot'

// Раздел "Теория" внутри объединённой страницы "Материалы" — предмет
// выбирается снаружи (общий переключатель на всю страницу материалов)
export default function TheorySection({ subjectId, onDepthChange }) {
  const [noteId, setNoteId] = useState(null)
  const [sectionId, setSectionId] = useState(null)
  const [, forceRerender] = useState(0)

  const data = getTheory(subjectId)
  const activeSection = data.sections.find((section) => section.id === sectionId)
  const activeNote = activeSection?.notes.find((note) => note.id === noteId)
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

  // Если менеджер отредактировал теорию через панель /admin, актуальная
  // версия подгружается из базы — как только пришла, перерисовываем список
  useEffect(() => {
    primeContent(subjectId, 'theory').then((updated) => {
      if (updated) forceRerender((n) => n + 1)
    })
  }, [subjectId])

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
        <div className="flex flex-col gap-1">
          {data.sections.map((section) => (
            <button type="button" key={section.id} onClick={() => setSectionId(section.id)} className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-[14px] font-bold" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
              <span className="flex items-center gap-1.5"><Icon name={section.icon || 'BookOpen'} size={16} style={{ color: 'var(--primary)' }} /> {section.title}</span>
              <Icon name="ChevronRight" size={17} style={{ color: 'var(--ink-soft)' }} />
            </button>
          ))}
        </div>
      )}

      {activeSection && !activeNote && (
        <motion.section key={activeSection.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
          <button type="button" onClick={() => setSectionId(null)} className="mb-4 flex items-center gap-1 text-[13px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
            <Icon name="ChevronLeft" size={16} /> К разделам
          </button>
          <h2 className="mb-4 flex items-center gap-2 font-display text-[22px] font-bold">
            <Icon name={activeSection.icon || 'BookOpen'} size={21} style={{ color: 'var(--primary)' }} /> {activeSection.title}
          </h2>
          <div className="flex flex-col gap-2">
            {activeSection.notes.map((note) => (
              <button type="button" key={note.id} onClick={() => setNoteId(note.id)} className="flex items-center justify-between rounded-2xl p-4 text-left" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
                <div className="min-w-0">
                  <p className="text-[14.5px] font-bold">{note.title}</p>
                  {note.summary && <p className="mt-0.5 truncate text-[12px]" style={{ color: 'var(--ink-soft)' }}>{note.summary}</p>}
                </div>
                <Icon name="ChevronRight" size={20} style={{ color: 'var(--ink-faint)' }} className="ml-2 shrink-0" />
              </button>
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
            <h2 className="font-display text-[22px] font-bold pb-1">{activeNote.title}</h2>
          </div>

          {/* Видео показывается только если менеджер добавил корректную ссылку. */}
          {videoEmbedUrl && <div className="rounded-2xl mb-5 overflow-hidden relative" style={{ background: '#22263B', aspectRatio: '16/9' }}>
            <iframe src={videoEmbedUrl} title={`Видеоразбор: ${activeNote.title}`} className="absolute inset-0 w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
          </div>}

          <div className="flex flex-col gap-4 mb-6">
            {activeNote.content.map((block, i) => (
              <div key={i}>
                <p className="font-bold text-[14px] mb-1">{block.heading}</p>
                <p className="text-[14px] leading-relaxed mb-2" style={{ color: 'var(--ink-soft)' }}><RichText>{block.text}</RichText></p>
                {block.image && (
                  <img
                    src={block.image}
                    alt={block.imageAlt || block.heading || activeNote.title}
                    loading="lazy"
                    className="block w-full rounded-2xl mb-3 object-contain max-h-[420px] border"
                    style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                    onError={(e) => { e.currentTarget.parentElement?.removeChild(e.currentTarget) }}
                  />
                )}
                {block.latex && (
                  <div className="rounded-2xl py-4 text-center" style={{ background: 'var(--surface-muted)' }}>
                    <Formula latex={block.latex} size="md" color="var(--primary)" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {activeNote.example && (
            <div className="rounded-2xl p-4" style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.2)' }}>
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
        </motion.div>
      )}
    </div>
  )
}
