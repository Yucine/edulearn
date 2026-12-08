import { client, init } from './db.js'

async function get(path, params = {}) {
  const url = new URL(path, 'https://api.boosty.to')
  for (const [key, value] of Object.entries(params)) {
    if (value !== '' && value != null) url.searchParams.set(key, value)
  }
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + process.env.BOOSTY_ACCESS_TOKEN },
    signal: AbortSignal.timeout(6000), redirect: 'error',
  })
  if (!response.ok) throw new Error('Boosty HTTP ' + response.status)
  return response.json()
}

function telegramId(message) {
  const text = (message.data || []).filter(block => block.type === 'text').map(block => {
    if (!block.content?.startsWith('[')) return block.content
    try { return JSON.parse(block.content)[0] } catch { return '' }
  }).join('').trim()
  return /^(?:Telegram ID\s*:?\s*)?([1-9]\d{0,15})$/i.exec(text)?.[1]
}

async function reconcile(blog, sale) {
  if (!sale.id || !(sale.amount > 0) || !sale.user?.id) return
  const saleId = String(sale.id)
  const existing = await client.execute({ sql: 'SELECT 1 FROM boosty_receipts WHERE blog=? AND sale_id=?', args: [blog, saleId] })
  if (existing.rows.length) return
  const dialog = await get('/v1/dialog', { user_id: sale.user.id })
  if (!dialog.id) return
  let offset = ''
  const seen = new Set()
  while (!seen.has(offset)) {
    seen.add(offset)
    const page = await get('/v1/dialog/' + encodeURIComponent(dialog.id) + '/message/', { limit: 50, offset })
    const message = page.data.find(item => String(item.donation?.id) === saleId &&
      !item.isDeleted && String(item.authorId ?? item.author?.id ?? item.donation?.user?.id) === String(sale.user.id))
    if (message) {
      const id = telegramId(message)
      if (id) await client.execute({ sql: 'INSERT OR IGNORE INTO boosty_receipts (blog,sale_id,telegram_id) VALUES (?,?,?)', args: [blog, saleId, id] })
      return
    }
    if (!page.data.length || page.extra?.isLast || page.extra?.offset == null) return
    offset = String(page.extra.offset)
  }
}

export async function syncBoostyDonations() {
  const blog = process.env.BOOSTY_BLOG
  if (!blog || !process.env.BOOSTY_ACCESS_TOKEN) throw new Error('Не настроен доступ к Бусти')
  await init()
  await client.execute({ sql: 'INSERT OR IGNORE INTO boosty_sync (blog) VALUES (?)', args: [blog] })
  const { rows: [state] } = await client.execute({ sql: 'SELECT cursor FROM boosty_sync WHERE blog=?', args: [blog] })
  const page = await get('/v1/blog/' + encodeURIComponent(blog) + '/sales/donation/', {
    limit: 5, sort_by: 'time', order: 'gt', offset: state.cursor,
  })
  const sales = page.data?.donationsSales
  if (!Array.isArray(sales)) throw new Error('Неизвестный формат списка донатов Бусти')
  await Promise.all(sales.map(sale => reconcile(blog, sale)))
  const next = sales.length && page.extra?.offset ? String(page.extra.offset) : ''
  await client.execute({ sql: 'UPDATE boosty_sync SET cursor=? WHERE blog=? AND cursor=?', args: [next === state.cursor ? '' : next, blog, state.cursor] })
  return { checked: sales.length }
}
