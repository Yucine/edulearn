import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../utils/api'
import Icon from './Icon'

export default function ReportButton({ source, subjectId, item, task, cards }) {
  const isQuestion = Boolean(task)
  const title = isQuestion ? 'Пожаловаться на вопрос' : 'Сообщить об ошибке'
  const [open, setOpen] = useState(false)
  const [cardId, setCardId] = useState(null)
  const reportedTask = cards?.find(card => card.id === cardId) || task
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('idle')
  const dialog = useRef(null)
  const titleId = useId()
  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal()
  }, [open])

  const submit = async (event) => {
    event.preventDefault()
    setStatus('sending')
    const context = isQuestion ? {
      source,
      subjectId,
      itemId: String(item.id),
      itemTitle: item.title,
      questionId: String(reportedTask.id),
      question: reportedTask.question || reportedTask.name || reportedTask.formula,
    } : undefined
    const result = await api.sendReport({ kind: isQuestion ? 'question' : 'bug', message: message.trim(), context })
    setStatus(result?.ok ? 'sent' : 'error')
    if (result?.ok) setMessage('')
  }

  return (
    <>
      <button
        type="button"
        aria-label={status === 'sent' && isQuestion ? 'Жалоба отправлена' : title}
        title={status === 'sent' && isQuestion ? 'Жалоба отправлена' : title}
        onClick={() => { if (!isQuestion || status !== 'sent') { setStatus('idle'); setCardId(task?.id); setOpen(true) } }}
        className={isQuestion ? 'inline-flex size-8 shrink-0 items-center justify-center rounded-full' : 'flex w-full items-center gap-2 rounded-xl py-2 text-left text-sm font-bold'}
        style={{ color: status === 'sent' && isQuestion ? 'var(--mint)' : 'var(--ink-soft)' }}
      >
        <Icon name={isQuestion ? (status === 'sent' ? 'Check' : 'Flag') : 'Bug'} size={isQuestion ? 15 : 19} />
        {!isQuestion && title}
      </button>
      {open && createPortal(
        <dialog
          ref={dialog}
          aria-labelledby={titleId}
          onClose={() => setOpen(false)}
          onCancel={(event) => { if (status === 'sending') event.preventDefault() }}
          className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-[390px] rounded-3xl p-5 backdrop:bg-black/50"
          style={{ background: 'var(--surface)', color: 'var(--ink)' }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id={titleId} className="font-display text-lg font-bold">{title}</h2>
            <button type="button" aria-label="Закрыть" disabled={status === 'sending'} onClick={() => dialog.current.close()} className="p-1">
              <Icon name="X" size={20} />
            </button>
          </div>
          {status === 'sent' ? (
            <p role="status" className="text-sm">Спасибо! Обращение отправлено.</p>
          ) : (
            <form onSubmit={submit}>
              {cards && <label className="mb-3 block text-sm font-semibold">Карточка
                <select value={reportedTask.id} onChange={(event) => setCardId(cards[event.target.selectedIndex].id)} className="mt-1 block w-full">
                  {cards.map(card => <option key={card.id} value={card.id}>{card.name || card.formula || card.expr || card.id}</option>)}
                </select>
              </label>}
              <label className="mb-1.5 block text-sm font-semibold" htmlFor={`${titleId}-message`}>
                {isQuestion ? 'Что не так с вопросом? (необязательно)' : 'Что случилось?'}
              </label>
              <textarea
                id={`${titleId}-message`}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={1500}
                rows={4}
                disabled={status === 'sending'}
                className="w-full rounded-xl border p-3 text-sm"
                style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
              />
              {status === 'error' && <p role="alert" className="mt-2 text-sm" style={{ color: 'var(--coral)' }}>Не удалось отправить. Попробуй ещё раз.</p>}
              <button type="submit" disabled={status === 'sending' || (!isQuestion && !message.trim())} className="mt-3 w-full rounded-xl py-3 text-sm font-bold text-white disabled:opacity-50" style={{ background: 'var(--primary)' }}>
                {status === 'sending' ? 'Отправляю…' : 'Отправить'}
              </button>
            </form>
          )}
        </dialog>,
        document.body,
      )}
    </>
  )
}
