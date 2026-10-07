import { useState } from 'react'
import { motion } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import Icon from './Icon'
import Mascot from './Mascot'

const DONATION_URL = import.meta.env.VITE_DONATION_URL || 'https://www.patreon.com/'
const SOCIAL_URL = import.meta.env.VITE_SOCIAL_URL || ''

// Вместо рекламы показываем поддержку проекта. После подтверждения доната
// такой экран больше не показывается; отдельный редкий экран соцсетей можно
// настроить через VITE_SOCIAL_URL.
export default function AdModal({ mode = 'donation', onClose }) {
  const setDonationSupported = useAppStore((s) => s.setDonationSupported)
  const [openedDonation, setOpenedDonation] = useState(false)
  const isSocial = mode === 'social'

  const markSupported = () => {
    setDonationSupported(true)
    onClose()
  }

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center px-6 text-center"
      style={{ background: isSocial ? 'linear-gradient(180deg, #4F5DFF, #8B5CF6)' : 'linear-gradient(180deg, #FFB020, #FF7A45)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button onClick={onClose} className="absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.25)' }}>
        <Icon name="X" size={18} style={{ color: '#fff' }} />
      </button>

      <div className="w-28 h-28 rounded-3xl flex items-end justify-center mb-4 overflow-hidden" style={{ background: 'rgba(255,255,255,0.2)' }}>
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
          <a href={SOCIAL_URL} target="_blank" rel="noreferrer" onClick={onClose} className="w-full max-w-[280px] py-3.5 rounded-2xl font-bold mb-3 text-center" style={{ background: '#fff', color: '#4F5DFF' }}>
            Подписаться на соцсети
          </a>
        ) : null
      ) : (
        <>
          {DONATION_URL && (
            <a
              href={DONATION_URL}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpenedDonation(true)}
              className="w-full max-w-[280px] py-3.5 rounded-2xl font-bold mb-3 text-center"
              style={{ background: '#fff', color: '#FF7A45' }}
            >
              Перейти к донату
            </a>
          )}
          <button
            onClick={markSupported}
            disabled={!openedDonation}
            className="w-full max-w-[280px] py-3.5 rounded-2xl font-bold mb-3 disabled:opacity-40"
            style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}
          >
            Я поддержал проект
          </button>
        </>
      )}

      <button onClick={onClose} className="text-white/75 text-[13px] font-semibold">
        Продолжить
      </button>
    </motion.div>
  )
}
