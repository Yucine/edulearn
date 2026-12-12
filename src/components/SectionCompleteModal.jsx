import { motion } from 'framer-motion'
import Icon from './Icon'
import Mascot from './Mascot'

// Показывается один раз — сразу после того, как учеником закрыт ПОСЛЕДНИЙ
// урок раздела целиком (все темы раздела пройдены). Предлагает закрепить
// результат пробным тестом по этому разделу, если для него есть тест
// (см. sectionCompleteNotice в сторе / sectionIds в src/data/tests/*.json)
export default function SectionCompleteModal({ notice, onTakeTest, onSkip }) {
  return (
    <motion.div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center px-6 text-center"
<<<<<<< HEAD
<<<<<<< HEAD
<<<<<<< HEAD
      style={{ background: 'var(--primary)' }}
=======
      style={{ background: 'linear-gradient(180deg, var(--secondary), var(--primary))' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: 'linear-gradient(180deg, var(--secondary), var(--primary))' }}
>>>>>>> parent of 8775d9b (редизайн)
=======
      style={{ background: 'linear-gradient(180deg, var(--secondary), var(--primary))' }}
>>>>>>> parent of 8775d9b (редизайн)
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        initial={{ scale: 0.4, rotate: -15 }}
        animate={{ scale: [0.4, 1.15, 1], rotate: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-28 h-28 flex items-center justify-center mb-4"
      >
        <Mascot pose="happy" size={124} />
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="text-white/80 text-[12.5px] font-bold uppercase tracking-wide mb-1"
      >
        Раздел закрыт
      </motion.p>
      <motion.h2
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="font-display text-white text-[22px] font-bold mb-2"
      >
        «{notice.sectionTitle}» — пройден!
      </motion.h2>
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="text-white/85 text-[14px] max-w-[280px] mb-8"
      >
        {notice.testId
          ? 'Самое время закрепить результат — пройди пробный тест по этому разделу в формате ЦТ/ЦЭ.'
          : 'Отличная работа! Переходи к следующему разделу.'}
      </motion.p>

      {notice.testId && (
        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          onClick={onTakeTest}
          className="w-full max-w-[280px] py-3.5 rounded-2xl font-bold mb-3 flex items-center justify-center gap-2"
          style={{ background: '#fff', color: 'var(--primary)' }}
        >
          <Icon name="FileCheck" size={18} /> Пройти тест
        </motion.button>
      )}
      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.65 }}
        onClick={onSkip}
        className="text-white/75 text-[13px] font-semibold"
      >
        {notice.testId ? 'Позже' : 'Продолжить'}
      </motion.button>
    </motion.div>
  )
}
