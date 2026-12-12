import BoostyDonationId from './BoostyDonationId'
import StarsDonationButton from './StarsDonationButton'
import { motion } from 'framer-motion'
import Icon from './Icon'
import Mascot from './Mascot'

const DONATION_URL = import.meta.env.VITE_DONATION_URL || 'https://boosty.to/'
const SOCIAL_URL = import.meta.env.VITE_SOCIAL_URL || ''

// Вместо рекламы показываем поддержку проекта. После подтверждения доната
// такой экран больше не показывается; отдельный редкий экран соцсетей можно
// настроить через VITE_SOCIAL_URL.
export default function AdModal({ mode = 'donation', onClose }) {
  const isSocial = mode === 'social'

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center px-6 text-center"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
      style={{ background: isSocial ? 'var(--hero)' : 'var(--primary)' }}
=======
      style={{ background: isSocial ? 'linear-gradient(180deg, #4A2B70, #6A4A8A)' : 'linear-gradient(180deg, #FFB020, #FF7A45)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: isSocial ? 'linear-gradient(180deg, #4A2B70, #6A4A8A)' : 'linear-gradient(180deg, #FFB020, #FF7A45)' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: isSocial ? 'linear-gradient(180deg, #4A2B70, #6A4A8A)' : 'linear-gradient(180deg, #FFB020, #FF7A45)' }}
>>>>>>> parent of 8775d9b (редизайн)
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button onClick={onClose} className="absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.25)' }}>
        <Icon name="X" size={18} style={{ color: '#fff' }} />
      </button>

      <div className="w-28 h-28 flex items-center justify-center mb-4">
        <Mascot pose={isSocial ? 'happy' : 'confident'} size={120} />
      </div>
      <h2 className="font-display text-[22px] font-bold text-white mb-2">
        {isSocial ? 'Поддержи нас в соцсетях' : 'Поддержи проект'}
      </h2>
      <p className="text-white/85 text-[14px] max-w-[290px] mb-8">
        {isSocial
          ? 'Подпишись на наши социальные сети — так ты не пропустишь новые материалы и обновления приложения.'
          : 'Если приложение помогает тебе готовиться, поддержи проект донатом. Это помогает нам делать новые уроки и задания.'}
      </p>

      {isSocial ? (
        SOCIAL_URL ? (
          <a href={SOCIAL_URL} target="_blank" rel="noreferrer" onClick={onClose} className="w-full max-w-[280px] py-3.5 rounded-2xl font-bold mb-3 text-center" style={{ background: '#fff', color: '#4A2B70' }}>
            Подписаться на соцсети
          </a>
        ) : null
      ) : (
        <>
          <StarsDonationButton />
          <BoostyDonationId />
          {DONATION_URL && (
            <a
              href={DONATION_URL}
              target="_blank"
              rel="noreferrer"
              onClick={onClose}
              className="w-full max-w-[280px] py-3.5 rounded-2xl font-bold mb-3 text-center"
              style={{ background: '#fff', color: '#FF7A45' }}
            >
              Поддержать на Бусти
            </a>
          )}

        </>
      )}

      <button onClick={onClose} className="text-white/75 text-[13px] font-semibold">
        Продолжить
      </button>
    </motion.div>
  )
}
