import { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Icon from './Icon'

// Маленькое всплывающее окно (не на весь экран) — появляется при попытке
// открыть заблокированную вкладку. Само закрывается через 10 секунд
export default function LockedTabToast({ info, onClose }) {
  useEffect(() => {
    if (!info) return
    const t = setTimeout(onClose, 10000)
    return () => clearTimeout(t)
  }, [info, onClose])

  return (
    <AnimatePresence>
      {info && (
        <motion.div
          className="fixed inset-x-0 z-[65] flex justify-center px-6"
          style={{ bottom: 96 }}
          initial={{ opacity: 0, y: 16, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.95 }}
        >
          <div
            className="flex items-center gap-2.5 pl-3 pr-2 py-2.5 rounded-2xl max-w-[340px]"
            style={{ background: 'var(--surface)', boxShadow: 'var(--shadow-pop)', border: '2px solid var(--border)' }}
          >
            <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: 'var(--surface-muted)' }}>
              <Icon name="Lock" size={15} style={{ color: 'var(--ink-faint)' }} />
            </div>
            <p className="text-[12.5px] font-semibold flex-1" style={{ color: 'var(--ink)' }}>{info.reason}</p>
            {info.onSkip && (
              <button
                onClick={() => { info.onSkip(); onClose() }}
                className="text-[11px] font-bold px-2.5 py-1.5 rounded-full shrink-0"
                style={{ background: 'var(--surface-muted)', color: 'var(--primary)' }}
              >
                Пропустить
              </button>
            )}
            <button onClick={onClose} className="shrink-0 p-1">
              <Icon name="X" size={14} style={{ color: 'var(--ink-faint)' }} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
