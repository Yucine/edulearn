import shopData from '../data/shop.json'
import Icon from './Icon'

// Рамка аватара меняет цвет в зависимости от текущего стрика —
// простая, но наглядная механика прогрессии статуса
function frameColorForStreak(streak) {
  if (streak >= 30) return { border: 'linear-gradient(135deg,var(--gold),var(--primary))', label: 'Легенда' }
  if (streak >= 14) return { border: 'linear-gradient(135deg,var(--secondary),var(--blue))', label: 'Мастер' }
  if (streak >= 7) return { border: 'linear-gradient(135deg,var(--blue),var(--mint))', label: 'Про' }
  if (streak >= 3) return { border: 'var(--primary)', label: 'Новичок+' }
  return { border: 'var(--border)', label: 'Новичок' }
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
        style={{ background: 'var(--orange-soft)' }}
      >
        <Icon name={avatar.icon || 'User'} size={Math.round(size * 0.5)} style={{ color: 'var(--primary)' }} />
      </div>
    </div>
  )
}

