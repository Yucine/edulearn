import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import Icon from './Icon'

export default function BottomSheet({ label, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={label} className="bottom-sheet"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === ref.current) onClose() }}>
      <motion.section initial={{ y: 32, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        <div className="sheet-handle" aria-hidden="true"/>
        <button type="button" className="sheet-close" aria-label="Закрыть" onClick={onClose}><Icon name="X" size={18}/></button>
        {children}
      </motion.section>
    </dialog>
  )
}
