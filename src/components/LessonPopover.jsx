import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'

export default function LessonPopover({ anchor, label, onClose, children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const panel = ref.current
    const path = anchor.closest('.path-scroll')
    const position = () => {
      const node = anchor.getBoundingClientRect()
      const bounds = path.getBoundingClientRect()
      const top = Math.max(12, bounds.top)
      const bottom = Math.min(window.innerHeight - 12, bounds.bottom)
      if (node.bottom <= top || node.top >= bottom) { onClose(); return }
      const center = node.left + node.width / 2
      const left = Math.max(12, Math.min(center - panel.offsetWidth / 2, window.innerWidth - panel.offsetWidth - 12))
      const below = bottom - node.bottom
      const above = node.top - top
      const down = below >= panel.offsetHeight + 10 || below >= above
      panel.dataset.side = down ? 'below' : 'above'
      panel.style.left = left + 'px'
      panel.style.top = Math.max(top, Math.min(down ? node.bottom + 10 : node.top - panel.offsetHeight - 10, bottom - panel.offsetHeight)) + 'px'
      panel.style.setProperty('--tip-x', (center - left) + 'px')
    }
    const outside = event => {
      if (!panel.contains(event.target) && !anchor.contains(event.target)) onClose()
    }
    const escape = event => {
      if (event.key === 'Escape') { onClose(); anchor.focus({ preventScroll: true }) }
    }
    position()
    panel.focus({ preventScroll: true })
    const observer = new ResizeObserver(position)
    for (const element of [panel, anchor, path]) observer.observe(element)
    window.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [anchor, onClose])
  return createPortal(<div role="dialog" aria-label={label} tabIndex={-1} ref={ref} className="lesson-popover">
    <section>
      <button className="sheet-close" aria-label="Закрыть" onClick={() => { onClose(); anchor.focus({ preventScroll: true }) }}><Icon name="X" size={18}/></button>
      {children}
    </section>
  </div>, document.body)
}
