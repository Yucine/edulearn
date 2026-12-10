import ProgressBar from './ProgressBar'
import RichText from './RichText'
import Icon from './Icon'

export default function MaterialListItem({ title, subtitle, index, progress, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center justify-between gap-2 rounded-2xl p-4 text-left" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
      {index != null && <span className="topic-number">{String(index + 1).padStart(2, '0')}</span>}
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold"><RichText>{title}</RichText></p>
        <p className="mt-0.5 truncate text-[12px]" style={{ color: 'var(--ink-soft)' }}><RichText>{subtitle || '\u00a0'}</RichText></p>
        {progress != null && <div className="record-line"><ProgressBar label="Лучший результат карточек" value={progress} total={1}/><small>{Math.round(progress * 100)}%</small></div>}
      </div>
      <Icon name="ChevronRight" size={20} className="shrink-0" style={{ color: 'var(--ink-faint)' }} />
    </button>
  )
}
