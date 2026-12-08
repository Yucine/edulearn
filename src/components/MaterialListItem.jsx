import Icon from './Icon'

export default function MaterialListItem({ title, subtitle, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center justify-between gap-2 rounded-2xl p-4 text-left" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-card)' }}>
      <div className="min-w-0">
        <p className="text-[15px] font-bold">{title}</p>
        <p className="mt-0.5 truncate text-[12px]" style={{ color: 'var(--ink-soft)' }}>{subtitle || '\u00a0'}</p>
      </div>
      <Icon name="ChevronRight" size={20} className="shrink-0" style={{ color: 'var(--ink-faint)' }} />
    </button>
  )
}
