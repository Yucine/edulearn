import { randomUUID } from 'node:crypto'
import { client, init } from './db.js'

import { DONATION_STARS } from '../../src/data/starDonation.js'

export async function callTelegram(method, params) {
  const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(7000),
  })
  const data = await response.json()
  if (!response.ok || !data.ok) throw new Error(`Telegram: ошибка при вызове ${method}`)
  return data.result
}

export async function createStarDonation(telegramId, amount = DONATION_STARS) {
  await init()
  const orderId = 'donation:' + randomUUID()
  await client.execute({
    sql: 'INSERT INTO star_donation_orders (id, telegram_id, amount) VALUES (?, ?, ?)',
    args: [orderId, telegramId, amount],
  })
  const url = await callTelegram('createInvoiceLink', {
    title: 'Поддержать Gamma.exe', description: 'Разовый донат на новые уроки и задания.',
    payload: orderId, currency: 'XTR', provider_token: '',
    prices: [{ label: 'Донат', amount }],
  })
  return { orderId, url }
}

async function matchOrder(telegramId, payment) {
  if (payment.currency !== 'XTR' || typeof payment.invoice_payload !== 'string') return false
  await init()
  const { rows } = await client.execute({
    sql: 'SELECT 1 FROM star_donation_orders WHERE id = ? AND telegram_id = ? AND amount = ?',
    args: [payment.invoice_payload, String(telegramId), payment.total_amount],
  })
  return rows.length > 0
}

export async function answerDonationCheckout(query) {
  const ok = query.total_amount >= DONATION_STARS && await matchOrder(query.from.id, query)
  await callTelegram('answerPreCheckoutQuery', {
    pre_checkout_query_id: query.id, ok,
    ...(!ok && { error_message: 'Открой свой счёт в разделе поддержки Gamma.exe.' }),
  })
}

export async function recordStarDonation(message) {
  const refund = message.refunded_payment
  const payment = refund || message.successful_payment
  const payer = refund ? message.chat.id : message.from.id
  if (!await matchOrder(payer, payment)) return
  await client.execute({
    sql: `INSERT INTO star_donation_receipts (charge_id, order_id, refunded) VALUES (?, ?, ?)
          ON CONFLICT(charge_id) DO UPDATE SET refunded = 1
          WHERE excluded.refunded = 1 AND excluded.order_id = star_donation_receipts.order_id`,
    args: [payment.telegram_payment_charge_id, payment.invoice_payload, refund ? 1 : 0],
  })
}

export async function donationPaid(telegramId, orderId) {
  await init()
  const { rows } = await client.execute({
    sql: `SELECT 1 FROM star_donation_orders o JOIN star_donation_receipts r ON o.id = r.order_id
          WHERE o.telegram_id = ? AND o.id = ? AND r.refunded = 0 LIMIT 1`,
    args: [telegramId, orderId],
  })
  return rows.length > 0
}
