import { useRef, useState } from 'react'
import { DONATION_STARS, STAR_AMOUNTS } from '../data/starDonation'
import { useAppStore } from '../store/useAppStore'
import { api } from '../utils/api'
import { getTelegramWebApp } from '../utils/telegram'

export default function StarsDonationButton() {
  const [amount, setAmount] = useState(DONATION_STARS)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const opening = useRef(false)

  async function donate() {
    if (opening.current) return
    const telegram = getTelegramWebApp()
    if (!telegram?.openInvoice || telegram.isVersionAtLeast?.('6.1') === false) {
      setMessage('Для оплаты звёздами открой приложение в обновлённом Telegram.')
      return
    }
    const payer = useAppStore.getState().user.telegramId
    opening.current = true
    setBusy(true)
    setMessage('')
    try {
      const invoice = await api.createStarDonation(amount)
      if (!invoice?.url) throw new Error('Не удалось создать счёт. Попробуй позже.')
      const result = await new Promise((resolve) => telegram.openInvoice(invoice.url, resolve))
      if (result === 'cancelled') return
      if (result !== 'paid' && result !== 'pending') throw new Error('Оплата не прошла.')
      setMessage('Проверяем платёж…')
      for (const delay of [0, 1000, 2000, 4000]) {
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
        if (useAppStore.getState().user.telegramId !== payer) return
        const status = await api.starDonationStatus(invoice.orderId)
        if (status?.paid) {
          useAppStore.setState((state) => state.user.telegramId === payer
            ? { user: { ...state.user, donationSupported: true } } : {})
          setMessage('Спасибо! Донат подтверждён.')
          return
        }
      }
      setMessage('Ожидаем подтверждения Telegram. Статус можно посмотреть в профиле при следующем запуске.')
    } catch (error) {
      setMessage(error.message || 'Не удалось открыть оплату.')
    } finally {
      opening.current = false
      setBusy(false)
    }
  }

  return <div className="w-full max-w-[320px] mx-auto mb-3">
    <label className="mb-2 flex items-center justify-center gap-2 text-sm">
      Сумма доната
      <select value={amount} disabled={busy} onChange={(e) => setAmount(Number(e.target.value))} className="rounded-lg px-2 py-1" style={{ background: 'var(--surface)', color: 'var(--ink)' }}>
        {STAR_AMOUNTS.map((value) => <option key={value} value={value}>{value} ⭐</option>)}
      </select>
    </label>
    <button type="button" onClick={donate} disabled={busy}
      className="w-full py-3.5 rounded-2xl font-bold text-white disabled:opacity-70"
      style={{ background: 'var(--primary)' }}>
      {busy ? 'Ожидаем оплату…' : `Telegram Stars · ${amount} ⭐`}
    </button>
    {message && <p role="status" className="mt-2 text-sm">{message}</p>}
  </div>
}
