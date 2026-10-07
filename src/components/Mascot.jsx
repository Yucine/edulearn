import { motion } from 'framer-motion'

const POSES = {
  angry: '/mascot/angry.webp',
  chasing: '/mascot/chasing.webp',
  confident: '/mascot/confident.webp',
  sad: '/mascot/sad.webp',
  excited: '/mascot/excited.webp',
  happy: '/mascot/happy.webp',
  mouse: '/mascot/mouse.webp',
  thinking: '/mascot/thinking.webp',
  idea: '/mascot/idea.webp',
  sleeping: '/mascot/sleeping.webp',
  lazy: '/mascot/lazy.webp',
}

export default function Mascot({ pose = 'thinking', size = 72, className = '', alt = 'Квант', animate = false, style }) {
  const src = POSES[pose] || POSES.thinking
  return (
    <motion.img
      src={src}
      alt={alt}
      aria-hidden={alt === ''}
      draggable="false"
      className={`object-contain pointer-events-none select-none ${className}`}
      style={{ width: size, height: size, ...style }}
      initial={animate ? { opacity: 0, scale: 0.8, y: 8 } : false}
      animate={animate ? { opacity: 1, scale: 1, y: 0 } : undefined}
      transition={animate ? { type: 'spring', stiffness: 260, damping: 18 } : undefined}
    />
  )
}

export { POSES }
