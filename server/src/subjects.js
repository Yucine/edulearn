import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { client, init } from './db.js'

const require = createRequire(import.meta.url)
const defaults = require('../../src/data/subjects.json')
const subjectKey = (name) => name.normalize('NFKC').toLowerCase()
let ready

export function initSubjects() {
  if (!ready) {
    ready = createCatalog().catch((error) => {
      ready = null
      throw error
    })
  }
  return ready
}

async function createCatalog() {
  await init()
  await client.batch([
    `CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_key TEXT NOT NULL UNIQUE,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      archived INTEGER NOT NULL DEFAULT 0
    )`,
    ...defaults.map(({ id, name, icon, color }) => ({
      sql: 'INSERT OR IGNORE INTO subjects (id, name, name_key, icon, color) VALUES (?, ?, ?, ?, ?)',
      args: [id, name, subjectKey(name), icon, color],
    })),
  ], 'write')
}

export async function listSubjects(includeArchived = false) {
  await initSubjects()
  const { rows } = await client.execute({
    sql: 'SELECT id, name, icon, color, archived FROM subjects WHERE archived = 0 OR ? ORDER BY rowid',
    args: [includeArchived ? 1 : 0],
  })
  return rows.map(({ id, name, icon, color, archived }) => ({ id, name, icon, color, ...(includeArchived && { archived: Boolean(archived) }) }))
}

export async function isActiveSubject(id) {
  if (typeof id !== 'string' || !id) return false
  await initSubjects()
  const { rows } = await client.execute({ sql: 'SELECT 1 FROM subjects WHERE id = ? AND archived = 0', args: [id] })
  return rows.length > 0
}

export async function createSubject(name, id = `subject-${randomUUID()}`) {
  await initSubjects()
  const result = await client.execute({
    sql: `INSERT INTO subjects (id, name, name_key, icon, color) VALUES (?, ?, ?, 'BookOpen', '#4F5DFF')
          ON CONFLICT DO NOTHING`,
    args: [id, name, subjectKey(name)],
  })
  return result.rowsAffected ? id : null
}

export async function setSubjectArchived(id, archived) {
  await initSubjects()
  const result = await client.execute({ sql: 'UPDATE subjects SET archived = ? WHERE id = ?', args: [archived ? 1 : 0, id] })
  return result.rowsAffected > 0
}
