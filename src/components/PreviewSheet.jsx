import BottomSheet from './BottomSheet'
import Icon from './Icon'
import RichText from './RichText'

// Тот же визуальный паттерн, что и превью урока перед стартом (LessonPreviewSheet) —
// используется для тестов и режимов карточек, чтобы вход везде выглядел одинаково
export default function PreviewSheet({ badge, subtitle, title, description, stats, onClose, onStart, startLabel = 'Начать' }) {
  return (
    <BottomSheet label={title} onClose={onClose}>

          {(badge || subtitle) && (
            <div className="flex items-center gap-2 mb-1">
              {badge && (
                <span
                  className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
                >
                  {badge}
                </span>
              )}
              {subtitle && (
                <span className="text-[12px]" style={{ color: 'var(--ink-soft)' }}>
                  <RichText>{subtitle}</RichText>
                </span>
              )}
            </div>
          )}

          <h2 className="font-display text-[22px] font-bold mb-1" style={{ color: 'var(--ink)' }}>
            <RichText>{title}</RichText>
          </h2>
          {description && (
            <p className="text-[13px] mb-3" style={{ color: 'var(--ink-soft)' }}><RichText>{description}</RichText></p>
          )}

          <div className="flex gap-3 mb-6 mt-3">
            {stats.map((s) => (
              <div key={s.label} className="flex-1 rounded-2xl p-3 flex flex-col items-center gap-1" style={{ background: 'var(--surface-muted)' }}>
                <Icon name={s.icon} size={18} style={{ color: s.color || 'var(--ink-soft)' }} />
                <span className="text-[13px] font-bold text-center">{s.label}</span>
              </div>
            ))}
          </div>

          <button
            onClick={onStart}
            className="w-full rounded-2xl py-3.5 text-center font-bold text-white"
            style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
          >
            {startLabel}
          </button>
    </BottomSheet>
  )
}
