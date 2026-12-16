import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import verifier from 'stream-json/utils/verifier.js'
import { CONTENT_PAGE_PARTS, CONTENT_PART_BYTES } from '../../src/utils/contentTransfer.js'
import { client, init } from './db.js'
import { isActiveSubject } from './subjects.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = path.join(__dirname, '..', '..') // edulearn/

const SUBJECTS = ['physics', 'math', 'russian', 'english']
const KINDS = {
  course: (subject) => path.join(PROJECT_ROOT, 'src', 'data', 'courses', `${subject}.json`),
  flashcards: (subject) => path.join(PROJECT_ROOT, 'src', 'data', 'flashcards', `${subject}.json`),
  theory: (subject) => path.join(PROJECT_ROOT, 'src', 'data', 'theory', `${subject}.json`),
  tests: (subject) => path.join(PROJECT_ROOT, 'src', 'data', 'tests', `${subject}.json`),
}
const COLLECTION = { course: 'sections', flashcards: 'topics', theory: 'sections', tests: 'tests' }

let seeded = null

// Загружает весь контент (уроки/карточки/теория/тесты по всем предметам) из
// статических JSON-файлов проекта в базу — но ТОЛЬКО если записи там ещё
// нет, чтобы не затирать то, что менеджер уже отредактировал через панель.
//
// ВАЖНО ДЛЯ НАГРУЗКИ: раньше здесь на КАЖДОМ холодном старте делался
// отдельный SELECT на каждую из 16 комбинаций (предмет × тип контента) —
// 16 последовательных round-trip'ов до Turso ради проверки того, что после
// первого деплоя всегда true ("уже посеяно"). Теперь это одна выборка
// (SELECT subject, kind FROM content) вместо шестнадцати
export function seedContent() {
  if (!seeded) {
    seeded = runSeed().catch((err) => {
      // Не кэшируем отклонённый промис навсегда — временная сетевая
      // ошибка не должна ломать сидирование до перезапуска инстанса
      seeded = null
      throw err
    })
  }
  return seeded
}

async function runSeed() {
  await init()
  const existingRows = await client.execute('SELECT subject, kind FROM content')
  const existingKeys = new Set(existingRows.rows.map((r) => `${r.subject}:${r.kind}`))

  for (const subject of SUBJECTS) {
    for (const [kind, pathFn] of Object.entries(KINDS)) {
      if (existingKeys.has(`${subject}:${kind}`)) continue
      const filePath = pathFn(subject)
      if (!fs.existsSync(filePath)) continue
      const data = fs.readFileSync(filePath, 'utf-8')
      // INSERT OR IGNORE — если несколько холодных инстансов одновременно
      // решат, что запись отсутствует, и попробуют вставить её параллельно
      // (реальный сценарий под всплеском нагрузки), вторая попытка просто
      // тихо ничего не сделает вместо падения на нарушении PRIMARY KEY
      await client.execute({
        sql: 'INSERT OR IGNORE INTO content (subject, kind, data, updated_at) VALUES (?, ?, ?, ?)',
        args: [subject, kind, data, new Date().toISOString()],
      })
    }
  }
}

export async function getContentVersions(subject) {
  if (!await isActiveSubject(subject)) return null
  await seedContent()
  const { rows } = await client.execute({
    sql: `SELECT kind, updated_at AS version, 0 AS priority FROM content WHERE subject = ?
          UNION ALL SELECT kind, id, 1 FROM content_files WHERE subject = ? AND expires_at IS NULL
          ORDER BY priority`,
    args: [subject, subject],
  })
  const versions = Object.fromEntries(Object.keys(COLLECTION).map(kind => [kind, 'empty']))
  for (const row of rows) versions[row.kind] = row.version
  return versions
}

export async function getContent(subject, kind) {
  if (!Object.hasOwn(COLLECTION, kind) || !await isActiveSubject(subject)) return null
  await seedContent()
  const { rows: [current] } = await client.execute({
    sql: 'SELECT id, total_bytes, published_at FROM content_files WHERE subject = ? AND kind = ? AND expires_at IS NULL',
    args: [subject, kind],
  })
  if (current) {
    const updatedAt = current.published_at
    const totalBytes = Number(current.total_bytes)
    if (totalBytes <= CONTENT_PART_BYTES) {
      const bytes = await readFilePage(current.id, 0)
      return { data: JSON.parse(new TextDecoder().decode(bytes)), version: current.id, updatedAt }
    }
    return { transfer: { version: current.id, totalBytes }, updatedAt }
  }

  const res = await client.execute({
    sql: `SELECT CASE WHEN length(CAST(data AS BLOB)) <= ? THEN data END AS data,
                 length(CAST(data AS BLOB)) AS total_bytes, updated_at
          FROM content WHERE subject = ? AND kind = ?`,
    args: [CONTENT_PART_BYTES, subject, kind],
  })
  const row = res.rows[0]
  if (!row) return { data: { subject, [COLLECTION[kind]]: [] }, updatedAt: null }
  const updatedAt = row.updated_at
  if (row.data !== null) return { data: JSON.parse(row.data), updatedAt }
  return { transfer: { version: updatedAt, totalBytes: Number(row.total_bytes) }, updatedAt }
}

const FILE_RETENTION_MS = 24 * 60 * 60 * 1000
const FILE_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const PAGE_BYTES = CONTENT_PART_BYTES * CONTENT_PAGE_PARTS

export class ContentError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function retireCurrent(subject, kind, now) {
  return {
    sql: 'UPDATE content_files SET expires_at = ? WHERE subject = ? AND kind = ? AND expires_at IS NULL',
    args: [now + FILE_RETENTION_MS, subject, kind],
  }
}

async function requireActiveSubject(subject, kind) {
  if (!Object.hasOwn(COLLECTION, kind) || !await isActiveSubject(subject)) {
    throw new ContentError(404, 'Предмет или раздел контента недоступен')
  }
}

export async function saveContent(subject, kind, data) {
  await requireActiveSubject(subject, kind)
  await seedContent()
  const now = Date.now()
  const updatedAt = new Date(now).toISOString()
  const [, saved] = await client.batch([retireCurrent(subject, kind, now), {
    sql: `
      INSERT INTO content (subject, kind, data, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT (subject, kind) DO UPDATE SET data = excluded.data,
        updated_at = CASE WHEN excluded.updated_at > content.updated_at THEN excluded.updated_at
          ELSE strftime('%Y-%m-%dT%H:%M:%fZ', content.updated_at, '+0.001 seconds') END
      RETURNING updated_at
    `,
    args: [subject, kind, JSON.stringify(data), updatedAt],
  }], 'write')
  return { data, updatedAt: saved.rows[0].updated_at }
}

export async function beginContentUpload(owner, { subject, kind, totalBytes }) {
  if (typeof subject !== 'string' || !subject || typeof kind !== 'string' || !Object.hasOwn(KINDS, kind) ||
      !Number.isSafeInteger(totalBytes) || totalBytes < 1) {
    throw new ContentError(400, 'Некорректные параметры загрузки')
  }
  await requireActiveSubject(subject, kind)
  await init()
  const now = Date.now()
  const id = randomUUID()
  await client.batch([
    { sql: 'DELETE FROM content_file_parts WHERE file_id IN (SELECT id FROM content_files WHERE expires_at <= ?)', args: [now] },
    { sql: 'DELETE FROM content_files WHERE expires_at <= ?', args: [now] },
    {
      sql: 'INSERT INTO content_files (id, subject, kind, owner, total_bytes, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [id, subject, kind, owner, totalBytes, now + FILE_RETENTION_MS],
    },
  ], 'write')
  return { uploadId: id }
}

async function findUpload(owner, id) {
  if (typeof id !== 'string' || !FILE_ID.test(id)) throw new ContentError(400, 'Некорректный номер загрузки')
  const { rows: [upload] } = await client.execute({
    sql: `SELECT subject, kind, total_bytes, published_at FROM content_files
          WHERE id = ? AND owner = ? AND (expires_at IS NULL OR expires_at > ?)`,
    args: [id, owner, Date.now()],
  })
  if (!upload) throw new ContentError(404, 'Загрузка не найдена или истекла')
  return upload
}

export async function writeContentPart(owner, { uploadId, index, chunk }) {
  if (!Number.isSafeInteger(index) || index < 0 ||
      typeof chunk !== 'string' || !chunk.length || chunk.length > 4 * Math.ceil(CONTENT_PART_BYTES / 3)) {
    throw new ContentError(400, 'Некорректная часть файла')
  }
  const upload = await findUpload(owner, uploadId)
  const totalBytes = Number(upload.total_bytes)
  if (index >= Math.ceil(totalBytes / CONTENT_PART_BYTES)) throw new ContentError(400, 'Неверный номер части файла')
  const bytes = Buffer.from(chunk, 'base64')
  if (bytes.length !== Math.min(CONTENT_PART_BYTES, totalBytes - index * CONTENT_PART_BYTES) || bytes.toString('base64') !== chunk) {
    throw new ContentError(400, 'Некорректный размер или кодировка части файла')
  }
  const result = await client.execute({
    sql: `INSERT INTO content_file_parts (file_id, part_index, data)
          SELECT id, ?, ? FROM content_files WHERE id = ? AND owner = ? AND published_at IS NULL AND expires_at > ?
          ON CONFLICT (file_id, part_index) DO NOTHING`,
    args: [index, bytes, uploadId, owner, Date.now()],
  })
  if (!result.rowsAffected) {
    const { rows } = await client.execute({
      sql: 'SELECT 1 FROM content_file_parts WHERE file_id = ? AND part_index = ? AND data = ?',
      args: [uploadId, index, bytes],
    })
    if (!rows.length) throw new ContentError(409, 'Эту часть файла уже нельзя изменить')
  }
  return { ok: true, index }
}

async function readFilePage(id, page) {
  const start = page * CONTENT_PAGE_PARTS
  const { rows } = await client.execute({
    sql: `SELECT data FROM content_file_parts
          WHERE file_id = ? AND part_index >= ? AND part_index < ? ORDER BY part_index`,
    args: [id, start, start + CONTENT_PAGE_PARTS],
  })
  return Buffer.concat(rows.map((row) => Buffer.from(row.data)))
}

async function* readUploadText(id, totalBytes) {
  // Verify UTF-8 across part boundaries, leaving BOM handling to the verifier.
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  for (let offset = 0; offset < totalBytes; offset += PAGE_BYTES) {
    const bytes = await readFilePage(id, offset / PAGE_BYTES)
    if (bytes.length !== Math.min(PAGE_BYTES, totalBytes - offset)) throw new ContentError(400, 'Не все части файла загружены')
    yield decoder.decode(bytes, { stream: true })
  }
  yield decoder.decode()
}

export async function publishContentUpload(owner, id) {
  const upload = await findUpload(owner, id)
  await requireActiveSubject(upload.subject, upload.kind)
  if (upload.published_at) return { ok: true, updatedAt: upload.published_at }
  try {
    await pipeline(Readable.from(readUploadText(id, Number(upload.total_bytes))), verifier.asStream())
  } catch (error) {
    if (Number.isInteger(error.line) || error.code === 'ERR_ENCODING_INVALID_ENCODED_DATA') {
      throw new ContentError(400, 'Файл не является корректным JSON в кодировке UTF-8')
    }
    throw error
  }

  // Parts are immutable. Publish only after verification, in one transaction
  // with retiring the previous version so existing readers can finish it.
  const now = Date.now()
  const updatedAt = new Date(now).toISOString()
  const retire = retireCurrent(upload.subject, upload.kind, now)
  await client.batch([
    {
      sql: retire.sql + ` AND EXISTS (SELECT 1 FROM content_files
                              WHERE id = ? AND published_at IS NULL AND expires_at > ?)`,
      args: [...retire.args, id, now],
    },
    {
      sql: 'UPDATE content_files SET published_at = ?, expires_at = NULL WHERE id = ? AND published_at IS NULL AND expires_at > ?',
      args: [updatedAt, id, now],
    },
  ], 'write')
  const published = await findUpload(owner, id)
  return { ok: true, updatedAt: published.published_at }
}

export async function getContentPage(subject, kind, version, page) {
  if (!Number.isSafeInteger(page) || page < 0 || !Number.isSafeInteger(page * PAGE_BYTES + 1)) {
    throw new ContentError(400, 'Некорректный номер страницы')
  }
  if (!Object.hasOwn(COLLECTION, kind) || !await isActiveSubject(subject)) return null
  if (FILE_ID.test(version)) {
    const { rows: [file] } = await client.execute({
      sql: 'SELECT total_bytes FROM content_files WHERE id = ? AND subject = ? AND kind = ? AND published_at IS NOT NULL',
      args: [version, subject, kind],
    })
    if (!file || page * PAGE_BYTES >= Number(file.total_bytes)) return null
    const bytes = await readFilePage(version, page)
    return bytes.length === Math.min(PAGE_BYTES, Number(file.total_bytes) - page * PAGE_BYTES) ? bytes : null
  }
  // Older documents may already exceed the response limit. Slice bytes in
  // SQL, without retrieving the entire row from Turso in a single request.
  const { rows: [legacy] } = await client.execute({
    sql: `SELECT substr(CAST(data AS BLOB), ?, ?) AS data FROM content
          WHERE subject = ? AND kind = ? AND updated_at = ?`,
    args: [page * PAGE_BYTES + 1, PAGE_BYTES, subject, kind, version],
  })
  return legacy?.data?.byteLength ? Buffer.from(legacy.data) : null
}
