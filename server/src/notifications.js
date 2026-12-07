import { randomInt } from 'node:crypto'
import { claimReminder, getDueReminders, markReminderSent } from './db.js'
import { claimStreakNotice, finishStreakNotice, getStreakNotices, settleOverdueStreaks } from './streaks.js'
import { todayKey } from '../../src/utils/dates.js'

const reminders = [
  { photo: 'happy', caption: 'Квант уже открыл тетрадь. Заглянешь на один короткий урок? 🐾' },
  { photo: 'idea', caption: 'Как насчёт разминки для мозга? Одна новая задача — и день уже продуктивнее. 💡' },
  { photo: 'thinking', caption: 'Что запомнилось с прошлого урока? Проверь себя на нескольких карточках. 🐈' },
  { photo: 'happy', caption: 'Пять минут — отличный повод узнать что-нибудь новое. Квант ждёт тебя! 📚' },
  { photo: 'idea', caption: 'Сегодня можно повторить знакомую тему или попробовать новую. Что выбираешь?' },
  { photo: 'thinking', caption: 'Квант задумался над задачей. Попробуешь решить её вместе с ним? ✏️' },
  { photo: 'happy', caption: 'Небольшой шаг сегодня — ещё одна тема, в которой ты разбираешься лучше. Заглядывай! 🐾' },
]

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
  const replyMarkup = appUrl ? { inline_keyboard: [[{ text: 'Открыть Gamma.exe', web_app: { url: appUrl } }]] } : undefined
  let sent = 0
  let streakNotices = 0
  const jobs = notices.map((notice) => async () => {
    const lease = await claimStreakNotice(notice, now.getTime())
    if (!lease) return
    const { streak } = JSON.parse(notice.payload)
    const outcome = await sendTelegram(token, 'sendMessage', {
      chat_id: notice.telegramId,
      text: `Твой стрик прервался. В последней серии было дней: ${streak}. Начать новую можно с одного урока. Квант уже ждёт 🐾`,
      reply_markup: replyMarkup,
    })
    if (outcome !== 'retry') await finishStreakNotice(notice, lease)
    if (outcome === 'sent') streakNotices++
  })

  if (appUrl) {
    for (const reminder of due) {
      jobs.push(async () => {
        const lease = await claimReminder(reminder, now.getTime())
        if (!lease) return
        const choices = reminders.map((_, index) => index).filter((index) => index !== reminder.lastVariant)
        const variant = choices[randomInt(choices.length)]
        const { photo, caption } = reminders[variant]
        const outcome = await sendTelegram(token, 'sendPhoto', {
          chat_id: reminder.telegramId,
          photo: new URL(`/mascot/reminder-${photo}.png`, appUrl).href,
          caption,
          reply_markup: replyMarkup,
        })
        if (outcome !== 'retry') await markReminderSent(reminder, variant, lease)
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
