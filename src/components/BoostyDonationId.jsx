import { useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import { getTelegramUser } from '../utils/telegram'

export default function BoostyDonationId() {
  const accountId = useAppStore((s) => s.user.telegramId)
  const id = String(getTelegramUser()?.id || accountId || '')
  const [feedback, setFeedback] = useState('')
  if (!id) return null

  async function copy() {
    try {
      await navigator.clipboard.writeText(id)
      setFeedback('ID скопирован')
    } catch {
      const field = document.createElement('textarea')
      field.value = id
      field.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
      document.body.appendChild(field)
      try {
        field.select()
        setFeedback(document.execCommand('copy') ? 'ID скопирован' : 'Выдели и скопируй ID из поля.')
      } catch {
        setFeedback('Выдели и скопируй ID из поля.')
      } finally { field.remove() }
    }
  }

  return <div className="my-3 text-center text-sm">
    <p>Вставь свой Telegram ID в сообщение к донату на Бусти.</p>
    <div className="mt-2 flex justify-center items-center gap-2">
      <input aria-label="Твой Telegram ID" readOnly value={id} onFocus={(event) => event.target.select()} style={{ width: (id.length + 2) + 'ch' }} className="text-center font-mono" />
      <button type="button" onClick={copy} className="rounded-lg px-3 py-2 font-semibold" style={{ background: 'var(--surface-muted)', color: 'var(--ink)' }}>Скопировать ID</button>
    </div>
    <span role="status">{feedback}</span>
  </div>
}
