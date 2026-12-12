import { contentLoadFailed, getCachedContent, primeContent } from '../utils/courseCache'

export default function MaterialLoadState({ subject, kind, empty }) {
  if (!subject) return <p className="p-4 text-sm">Выбери предмет, чтобы открыть материалы.</p>
  const ready = getCachedContent(subject, kind)
  const failed = contentLoadFailed(subject, kind)
  return <div role="status" className="p-4 text-center text-sm" style={{ color: 'var(--ink-soft)' }}>
    {ready ? empty : failed ? <>
      <p>Не удалось загрузить материалы.</p>
      <button className="mt-2 font-bold" onClick={() => void primeContent(subject, kind)}>Повторить</button>
    </> : 'Загружаем материалы…'}
  </div>
}
