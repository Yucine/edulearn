import { createRequire } from 'node:module'
import { client, init } from './db.js'

const require = createRequire(import.meta.url)
const defaults = {
  achievements: require('../../src/data/achievements.json'),
  messages: require('../../src/data/botMessages.json'),
}
const conditions = new Set(defaults.achievements.map((item) => item.condition))
const validText = (text, max) => typeof text === 'string' && text.trim().length > 0 && text.length <= max

export async function readSetting(kind) {
  await init()
  const { rows } = await client.execute({ sql: 'SELECT value, revision FROM app_settings WHERE kind = ?', args: [kind] })
  if (!rows.length) return { value: defaults[kind], revision: 0 }
  let value = JSON.parse(rows[0].value)
  if (kind === 'achievements') {
    const savedIds = new Set(value.map((item) => item.id))
    value = [...value, ...defaults.achievements.filter((item) => !savedIds.has(item.id))]
  }
  return { value, revision: Number(rows[0].revision) }
}

function validSetting(kind, value) {
  if (kind === 'messages') {
    return value && Object.keys(value).length === Object.keys(defaults.messages).length &&
      Object.keys(defaults.messages).every((key) => validText(value[key], key.startsWith('reminder') ? 1024 : 4000))
  }
  if (!Array.isArray(value) || value.length > 1000) return false
  const ids = new Set()
  return value.every((item) => {
    if (!item || !validText(item.id, 100) || !/^ach-[a-zA-Z0-9_-]+$/.test(item.id) || ids.has(item.id)) return false
    ids.add(item.id)
    return validText(item.name, 100) && validText(item.description, 400) &&
      validText(item.icon, 50) && (/^ach-(fc-|test-)/.test(item.id) ? item.condition === 'generated' : conditions.has(item.condition))
  })
}

export async function saveSetting(kind, value, revision) {
  if (!validSetting(kind, value) || !Number.isSafeInteger(revision) || revision < 0) {
    throw Object.assign(new Error('Проверь поля редактора и длину текстов.'), { status: 400 })
  }
  await init()
  const result = await client.execute(revision === 0
    ? { sql: 'INSERT INTO app_settings(kind,value,revision) VALUES(?,?,1) ON CONFLICT(kind) DO NOTHING', args: [kind, JSON.stringify(value)] }
    : { sql: 'UPDATE app_settings SET value=?, revision=revision+1 WHERE kind=? AND revision=?', args: [JSON.stringify(value), kind, revision] })
  if (!result.rowsAffected) throw Object.assign(new Error('Другой менеджер уже сохранил изменения. Открой раздел заново.'), { status: 409 })
  return { revision: revision + 1 }
}
