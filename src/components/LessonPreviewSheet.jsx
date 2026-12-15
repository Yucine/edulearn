import BottomSheet from './BottomSheet'
import { useNavigate } from 'react-router-dom'
import Icon from './Icon'
import RichText from './RichText'
import LessonPopover from './LessonPopover'

const TYPE_LABELS = {
  new: 'Новая тема',
  reinforce: 'Закрепление',
  final: 'Итоговое занятие',
}

export default function LessonPreviewSheet({ lesson, status, reason, accuracy, anchor, onClose }) {
  const navigate = useNavigate()
  if (!lesson) return null

  const Frame = anchor ? LessonPopover : BottomSheet
  return (
    <Frame anchor={anchor} label={lesson.title} onClose={onClose}>

          <div className="flex flex-col items-start text-left gap-1 mb-1">
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
            >
              {TYPE_LABELS[lesson.type]}
            </span>
            <span className="text-[12px]" style={{ color: 'var(--ink-soft)' }}>
              <RichText>{lesson.topicTitle}</RichText>
            </span>
          </div>

          <h2 className="text-left font-display text-[22px] font-bold mb-4" style={{ color: 'var(--ink)' }}>
            <RichText>{lesson.title}</RichText>
          </h2>

          {lesson.description && <p className="subtitle mb-4"><RichText>{lesson.description}</RichText></p>}
          <div className="flex gap-3 mb-6">
            <div className="flex-1 rounded-2xl p-3 flex flex-col items-center gap-1" style={{ background: 'var(--surface-muted)' }}>
              <Icon name="Timer" size={18} style={{ color: 'var(--ink-soft)' }} />
              <span className="text-[13px] font-bold">{lesson.duration} мин</span>
            </div>
            <div className="flex-1 rounded-2xl p-3 flex flex-col items-center gap-1" style={{ background: 'var(--surface-muted)' }}>
              <Icon name="Star" size={18} style={{ color: 'var(--primary)' }} />
              <span className="text-[13px] font-bold">+{lesson.points} очков</span>
            </div>
          </div>

          {status === 'locked' && (
            <div
              className="w-full rounded-2xl py-3.5 px-4 text-center font-bold flex items-center justify-center gap-2"
              style={{ background: 'var(--surface-muted)', color: 'var(--ink-faint)' }}
            >
              <Icon name="Lock" size={18} className="shrink-0" />
              {reason === 'accuracy'
                ? 'Пройди все уроки этой темы с точностью от 80%'
                : 'Заверши предыдущий урок'}
            </div>
          )}

          {(status === 'current' || status === 'available') && (
            <button
              onClick={() => navigate(`/lesson/${lesson.id}`)}
              className="w-full rounded-2xl py-3.5 text-center font-bold text-white"
              style={{ background: 'var(--primary)', boxShadow: 'var(--shadow-pop)' }}
            >
              Начать урок
            </button>
          )}

          {status === 'done' && (
            <>
              {typeof accuracy === 'number' && (
                <div
                  className="w-full rounded-2xl py-3 px-4 mb-3 flex items-center justify-between"
                  style={{ background: accuracy >= 80 ? 'var(--blue-soft)' : 'var(--surface-muted)' }}
                >
                  <div className="flex items-center gap-2">
                    <Icon name={accuracy >= 80 ? 'Check' : 'Info'} size={16} style={{ color: accuracy >= 80 ? 'var(--mint)' : 'var(--ink-soft)' }} />
                    <span className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>Точность прохождения</span>
                  </div>
                  <span className="font-mono-num font-bold text-[16px]" style={{ color: accuracy >= 80 ? 'var(--mint)' : 'var(--ink-soft)' }}>
                    {accuracy}%
                  </span>
                </div>
              )}
              <button
                onClick={() => navigate(`/lesson/${lesson.id}`)}
                className="w-full rounded-2xl py-3.5 text-center font-bold text-white"
                style={{ background: 'var(--mint)', boxShadow: 'var(--shadow-pop)' }}
              >
                Пройти ещё раз
              </button>
            </>
          )}
    </Frame>
  )
}
