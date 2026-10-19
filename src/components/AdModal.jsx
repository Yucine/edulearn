import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import Icon from './Icon'

// Показывается каждые ADS_EVERY_N_LESSONS уроков на бесплатном тарифе —
// демонстрационная "реклама" подписки, без реальной интеграции
export default function AdModal({ onClose }) {
  const navigate = useNavigate()

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center px-6 text-center"
      style={{ background: 'linear-gradient(180deg, #FFB020, #FF7A45)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button onClick={onClose} className="absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.25)' }}>
        <Icon name="X" size={18} style={{ color: '#fff' }} />
      </button>

      <div className="w-20 h-20 rounded-3xl flex items-center justify-center mb-5" style={{ background: 'rgba(255,255,255,0.2)' }}>
        <Icon name="Crown" size={36} style={{ color: '#fff' }} />
      </div>
      <h2 className="font-display text-[22px] font-bold text-white mb-2">Устал от рекламы?</h2>
      <p className="text-white/85 text-[14px] max-w-[280px] mb-8">
        Премиум убирает рекламу, даёт безграничную энергию, все тесты и видео к теории — занимайся без ограничений.
      </p>
      <button
        onClick={() => { navigate('/profile', { state: { openSubscription: true } }); onClose() }}
        className="w-full max-w-[280px] py-3.5 rounded-2xl font-bold mb-3"
        style={{ background: '#fff', color: '#FF7A45' }}
      >
        Оформить Премиум
      </button>
      <button onClick={onClose} className="text-white/75 text-[13px] font-semibold">
        Продолжить бесплатно
      </button>
    </motion.div>
  )
}
