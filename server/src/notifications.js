import { readSetting } from './settings.js'
import { randomInt } from 'node:crypto'
import { claimReminder, getDueReminders, markReminderSent, markReminderStickerSent } from './db.js'
import { claimStreakNotice, finishStreakNotice, getStreakNotices, settleOverdueStreaks } from './streaks.js'
import { todayKey } from '../../src/utils/dates.js'

async function loadReminderStickers(token) {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getStickerSet?name=Cat_kvant`, {
      signal: AbortSignal.timeout(6000),
    })
    const data = await response.json()
    if (response.ok && data.ok) {
      return (data.result.stickers || []).filter(sticker => sticker.type === 'regular').map(sticker => sticker.file_id)
    }
  } catch {
    // Оставляем напоминание в очереди до следующего запуска.
  }
  console.warn('Telegram reminder sticker set unavailable')
  return []
}

async function sendTelegram(token, method, payload) {
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    })
    const result = await response.json()
    if (response.ok && result.ok) return 'sent'
    if (response.status === 403 || (response.status === 400 && result.description?.includes('chat not found'))) return 'unreachable'
    console.warn('Telegram notification rejected:', method, response.status, result.description)
  } catch {
    console.warn('Telegram notification request failed:', method)
  }
  return 'retry'
}

export async function dispatchNotifications(token, appUrl, now = new Date()) {
  await settleOverdueStreaks(todayKey(now))
  const [due, notices] = await Promise.all([getDueReminders(now), getStreakNotices(now.getTime())])
  if (!due.length && !notices.length) return { ok: true, sent: 0, streakNotices: 0, checked: 0 }
  const { value: messages } = await readSetting('messages')
  const replyMarkup = appUrl ? { inline_keyboard: [[{ text: 'Открыть Gamma.exe', web_app: { url: appUrl } }]] } : undefined
  let sent = 0
  let streakNotices = 0
  const jobs = notices.map((notice) => async () => {
    const lease = await claimStreakNotice(notice, now.getTime())
    if (!lease) return
    const { streak } = JSON.parse(notice.payload)
    const outcome = await sendTelegram(token, 'sendMessage', {
      chat_id: notice.telegramId,
      text: messages.streakLost.replaceAll('{streak}', String(streak)),
      reply_markup: replyMarkup,
    })
    if (outcome !== 'retry') await finishStreakNotice(notice, lease)
    if (outcome === 'sent') streakNotices++
  })

  if (due.length) {
    let stickerRequest
    for (const reminder of due) {
      jobs.push(async () => {
        const claim = await claimReminder(reminder, now.getTime())
        if (!claim) return
        const { lease } = claim
        if (!claim.stickerSent) {
          stickerRequest ??= loadReminderStickers(token)
          const stickers = await stickerRequest
          if (!stickers.length) return
          const choices = stickers.map((_, index) => index).filter((index) => stickers.length === 1 || index !== claim.lastVariant)
          const variant = choices[randomInt(choices.length)]
          const outcome = await sendTelegram(token, 'sendSticker', { chat_id: reminder.telegramId, sticker: stickers[variant] })
          if (outcome === 'unreachable') await markReminderSent(reminder, lease)
          if (outcome !== 'sent' || !await markReminderStickerSent(reminder, variant, lease)) return
        }
        const outcome = await sendTelegram(token, 'sendMessage', {
          chat_id: reminder.telegramId,
          text: messages[`reminder${randomInt(1, 8)}`],
          reply_markup: replyMarkup,
        })
        if (outcome !== 'retry') await markReminderSent(reminder, lease)
        if (outcome === 'sent') sent++
      })
    }
  }

  // Keep the cron invocation bounded. Users whose deliveries remain due will
  // be picked up on its next run.
  const deadline = now.getTime() + 7000
  for (let index = 0; index < jobs.length && Date.now() < deadline; index += 8) {
    await Promise.all(jobs.slice(index, index + 8).map((job) => job()))
  }
  return { ok: true, sent, streakNotices, checked: due.length }
}
