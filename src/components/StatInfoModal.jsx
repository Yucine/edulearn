import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Icon from './Icon'

// Маленькая поясняющая подсказка при нажатии на значок (очки/стрик/
// заморозки/кристаллы) — появляется РЯДОМ со значком, а не на весь экран.
// Сама закрывается через 10 секунд
export default function StatInfoModal({ info, onClose }) {
  useEffect(() => {
    if (!info) return
    const t = setTimeout(onClose, 10000)
    return () => clearTimeout(t)
  }, [info, onClose])

  if (!info?.anchorRect) return null

  const { anchorRect } = info
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 400
  const cardWidth = 240
  // Стараемся показать подсказку под значком, по центру относительно него,
  // но не даём ей вылезти за края экрана
  let left = anchorRect.left + anchorRect.width / 2 - cardWidth / 2
  left = Math.max(10, Math.min(left, viewportWidth - cardWidth - 10))
  const top = anchorRect.bottom + 8
  const arrowLeft = anchorRect.left + anchorRect.width / 2 - left - 6

  return (
    <AnimatePresence>
      {info && (
        <>
          {/* Прозрачный слой — просто чтобы клик мимо подсказки её закрывал */}
          <div className="fixed inset-0 z-[64]" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="fixed z-[65] rounded-2xl p-3.5"
            style={{ left, top, width: cardWidth, background: 'var(--surface)', boxShadow: 'var(--shadow-pop)', border: '1px solid var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="absolute w-3 h-3 rotate-45"
              style={{ left: arrowLeft, top: -6, background: 'var(--surface)', borderLeft: '1px solid var(--border)', borderTop: '1px solid var(--border)' }}
            />
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: info.bg }}>
                <Icon name={info.icon} size={15} style={{ color: info.color }} />
              </div>
              <h3 className="font-bold text-[13px]">{info.title}</h3>
            </div>
            <p className="text-[12px] leading-snug" style={{ color: 'var(--ink-soft)' }}>{info.description}</p>
            {info.skipLabel && (
              <button
                onClick={() => { info.onSkip?.(); onClose() }}
                className="w-full mt-2.5 py-2 rounded-xl font-semibold text-[11.5px]"
                style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
              >
                {info.skipLabel}
              </button>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
