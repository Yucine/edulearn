import Button from './Button'
import Mascot from './Mascot'
import { contentLoadFailed, getCachedContent, primeContent } from '../utils/courseCache'

export default function MaterialLoadState({ subject, kind, empty }) {
  if (!subject) return <p className="p-4 text-sm">Выбери предмет, чтобы открыть материалы.</p>
  const ready = getCachedContent(subject, kind)
  const failed = contentLoadFailed(subject, kind)
  return <div role="status" className="material-status panel text-center" style={{ color: 'var(--ink-soft)' }}>
    <Mascot pose={failed ? 'thinking' : ready ? 'sleeping' : 'confident'} size={64} className="mx-auto mb-2"/>
    {ready ? empty : failed ? <>
      <p>Не удалось загрузить материалы.</p>
      <Button variant="outline" className="mt-2" onClick={() => void primeContent(subject, kind)}>Повторить</Button>
    </> : 'Загружаем материалы…'}
  </div>
}
