import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { client, init } from './db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = path.join(__dirname, '..', '..') // edulearn/

const SUBJECTS = ['physics', 'math', 'russian', 'english']
const KINDS = {
  course: (subject) => path.join(PROJECT_ROOT, 'src', 'data', 'courses', `${subject}.json`),
  flashcards: (subject) => path.join(PROJECT_ROOT, 'src', 'data', 'flashcards', `${subject}.json`),
  theory: (subject) => path.join(PROJECT_ROOT, 'src', 'data', 'theory', `${subject}.json`),
  tests: (subject) => path.join(PROJECT_ROOT, 'src', 'data', 'tests', `${subject}.json`),
}

let seeded = null

// Загружает весь контент (уроки/карточки/теория/тесты по всем предметам) из
// статических JSON-файлов проекта в базу — но ТОЛЬКО если записи там ещё
// нет, чтобы не затирать то, что менеджер уже отредактировал через панель
export function seedContent() {
  if (!seeded) {
    seeded = (async () => {
      await init()
      for (const subject of SUBJECTS) {
        for (const [kind, pathFn] of Object.entries(KINDS)) {
          const filePath = pathFn(subject)
          if (!fs.existsSync(filePath)) continue
          const existing = await client.execute({
            sql: 'SELECT subject FROM content WHERE subject = ? AND kind = ?',
            args: [subject, kind],
          })
          if (existing.rows.length > 0) continue
          const data = fs.readFileSync(filePath, 'utf-8')
          await client.execute({
            sql: 'INSERT INTO content (subject, kind, data, updated_at) VALUES (?, ?, ?, ?)',
            args: [subject, kind, data, new Date().toISOString()],
          })
        }
      }
    })()
  }
  return seeded
}

export async function getContent(subject, kind) {
  await seedContent()
  const res = await client.execute({
    sql: 'SELECT data, updated_at FROM content WHERE subject = ? AND kind = ?',
    args: [subject, kind],
  })
  if (res.rows.length === 0) return null
  return { data: JSON.parse(res.rows[0].data), updatedAt: res.rows[0].updated_at }
}

export async function getAllContent(kind) {
  await seedContent()
  const res = await client.execute({ sql: 'SELECT subject, data, updated_at FROM content WHERE kind = ?', args: [kind] })
  return res.rows.map((r) => ({ subject: r.subject, data: JSON.parse(r.data), updatedAt: r.updated_at }))
}

export async function saveContent(subject, kind, data) {
  await seedContent()
  await client.execute({
    sql: `
      INSERT INTO content (subject, kind, data, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT (subject, kind) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
    `,
    args: [subject, kind, JSON.stringify(data), new Date().toISOString()],
  })
  return getContent(subject, kind)
}
