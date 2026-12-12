import shopData from '../data/shop.json'
import Icon from './Icon'

// Рамка аватара меняет цвет в зависимости от текущего стрика —
// простая, но наглядная механика прогрессии статуса
function frameColorForStreak(streak) {
  if (streak >= 30) return { border: 'linear-gradient(135deg,#FFC85A,#FF8B9A)', label: 'Легенда' }
  if (streak >= 14) return { border: 'linear-gradient(135deg,#9B8CFF,#6F7BFF)', label: 'Мастер' }
  if (streak >= 7) return { border: 'linear-gradient(135deg,#17B8C4,#1FBE72)', label: 'Про' }
  if (streak >= 3) return { border: '#8E95FF', label: 'Новичок+' }
  return { border: '#D8DAF0', label: 'Новичок' }
}

export default function AvatarBadge({ avatarId, streak, size = 56 }) {
  const avatar = shopData.avatars.find((a) => a.id === avatarId) || shopData.avatars[0]
  const frame = frameColorForStreak(streak)

  return (
    <div
      className="rounded-full flex items-center justify-center shrink-0"
      style={{
        width: size,
        height: size,
        padding: 3,
        background: frame.border,
      }}
      title={frame.label}
    >
      <div
        className="rounded-full flex items-center justify-center w-full h-full"
        style={{ background: 'var(--surface)',  }}
      >
        <Icon name={avatar.icon || 'User'} size={Math.round(size * 0.5)} style={{ color: 'var(--primary)' }} />
      </div>
    </div>
  )
}

export { frameColorForStreak }
