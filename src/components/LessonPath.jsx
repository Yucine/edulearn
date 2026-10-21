import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import LessonNode from './LessonNode'
import Mascot from './Mascot'
import Icon from './Icon'
import { buildSmoothPath, computeNodeOffset, computeContinuousOffset, isExtremum, PATH_AMPLITUDE } from '../utils/path'

const NODE_SPACING = 122
const SECTION_HEADER_HEIGHT = 64
const TOPIC_HEADER_HEIGHT = 42
const MASCOT_EVERY = 5
const BADGE_SIZE = 76
const CURVE_SAMPLE_STEP = 6 // px — шаг дискретизации самой линии дороги, для гладкости

export default function LessonPath({ course, completedLessons, onLessonClick, user, onAddSubject, showAddSubject = true }) {
  const containerRef = useRef(null)
  const [centerX, setCenterX] = useState(190)

  // Измеряем реальную ширину контейнера, чтобы дорога была отцентрована
  // независимо от ширины экрана (а не по "магическому" числу)
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => setCenterX(el.clientWidth / 2)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const layout = useMemo(() => {
    const nodes = []
    const sectionHeaders = [] // section headings
    const topicHeaders = [] // topic headings, visible on the path
    const curvePoints = [] // плотные точки для гладкой линии дороги
    let y = 20

    course.sections.forEach((section, sectionIdx) => {
      if (section.topics.length === 0) return
      const mascotPoses = ['idea', 'confident', 'thinking', 'happy', 'excited', 'mouse', 'chasing']
      sectionHeaders.push({ id: section.id, title: section.title, icon: section.icon, y, mascotPose: mascotPoses[sectionIdx % mascotPoses.length] })
      y += SECTION_HEADER_HEIGHT

      // Длина раздела нужна заранее — от неё зависит частота волны (см. path.js),
      // чтобы раздел любой длины гарантированно начинался и заканчивался в центре
      const sectionLength = section.topics.reduce((sum, t) => sum + t.lessons.length, 0)

      // Чётные и нечётные разделы дополнительно зеркалим — для визуального
      // разнообразия между разделами
      const sectionSign = sectionIdx % 2 === 0 ? 1 : -1
      let localCursor = 0
      let badgeAssignedForSection = false
      const sectionStartY = y

      section.topics.forEach((topic) => {
        if ((topic.lessons || []).length === 0) return
        topicHeaders.push({ id: topic.id, title: topic.title, icon: topic.icon || section.icon, y })
        y += TOPIC_HEADER_HEIGHT
        // Уроки ИМЕННО ЭТОЙ темы, кроме итогового — от них зависит,
        // откроется ли итоговое занятие темы. ВАЖНО: считается по темам,
        // а не по всему разделу целиком — в контенте у каждой темы своё
        // итоговое занятие (например, у раздела "Кинематика" их несколько:
        // по одному на тему), и если бы процент считался по всему разделу,
        // самое первое итоговое занятие требовало бы точности по урокам
        // ещё не пройденных (будущих) тем — то есть было бы невозможно
        // открыть в принципе (это и была причина бага)
        const topicNonFinalLessonIds = topic.lessons.filter((l) => l.type !== 'final').map((l) => l.id)

        topic.lessons.forEach((lesson) => {
          const offsetX = sectionSign * computeNodeOffset(localCursor, sectionLength)
          const atExtremum = isExtremum(localCursor, sectionLength)
          const showBadge = (localCursor % MASCOT_EVERY === 0) || (atExtremum && !badgeAssignedForSection)
          if (showBadge) badgeAssignedForSection = true

          nodes.push({
            lesson: { ...lesson, sectionId: section.id, topicId: topic.id, topicIcon: topic.icon, topicTitle: topic.title },
            x: offsetX,
            y,
            showBadge,
            badgeIcon: section.icon,
            badgeTitle: section.title,
            isFirstInSection: localCursor === 0,
            nonFinalLessonIds: topicNonFinalLessonIds,
          })
          localCursor += 1
          y += NODE_SPACING
        })
      })

      // Плотная выборка точек для этого раздела — линия рисуется гладкой
      // независимо от того, сколько реально уроков внутри раздела
      const sectionEndY = y - NODE_SPACING + 32 // до центра последнего узла раздела
      for (let sampleY = sectionStartY + 32; sampleY <= sectionEndY; sampleY += CURVE_SAMPLE_STEP) {
        const fractionalIndex = (sampleY - (sectionStartY + 32)) / NODE_SPACING
        curvePoints.push({ x: sectionSign * computeContinuousOffset(fractionalIndex, sectionLength), y: sampleY })
      }
    })

    return { nodes, sectionHeaders, topicHeaders, curvePoints, totalHeight: y + 40 }
  }, [course])

  // Статусы: done / locked (жди прохождения предыдущего урока ЭТОГО раздела) /
  // current (первый доступный урок — с пульсацией) /
  // available (тоже доступен, но не "главный" следующий). Первый урок КАЖДОГО
  // раздела всегда доступен — можно начать с любого раздела, не завершив
  // предыдущий. А вот ВНУТРИ раздела уроки (и темы) идут строго по порядку
  let currentAssigned = false
  const nodesWithStatus = layout.nodes.map((n, idx) => {
    const done = completedLessons.includes(n.lesson.id)
    if (done) return { ...n, status: 'done' }

    const prevInSection = !n.isFirstInSection ? layout.nodes[idx - 1] : null
    const availableBySection = n.isFirstInSection || (prevInSection && (completedLessons.includes(prevInSection.lesson.id) || prevInSection.lesson.type === 'final'))

    if (!availableBySection) return { ...n, status: 'locked' }

    if (!currentAssigned) {
      currentAssigned = true
      return { ...n, status: 'current' }
    }
    return { ...n, status: 'available' }
  })

  const svgPoints = layout.curvePoints.map((p) => ({ x: centerX + p.x, y: p.y }))
  const pathD = buildSmoothPath(svgPoints)

  const courseCompleted = layout.nodes.length > 0 && layout.nodes.every((n) => completedLessons.includes(n.lesson.id))
  const containerHeight = layout.totalHeight + (courseCompleted && onAddSubject && showAddSubject ? 112 : 0)

  return (
    <div ref={containerRef} className="relative px-4 pt-2" style={{ height: containerHeight }}>
      <svg
        className="absolute left-0 top-0 pointer-events-none"
        width="100%"
        height={layout.totalHeight}
        style={{ overflow: 'visible' }}
      >
        <path d={pathD} stroke="var(--border)" strokeWidth="6" strokeLinecap="round" fill="none" strokeDasharray="1,18" />
      </svg>

      {layout.sectionHeaders.map((h) => (
        <div
          key={h.id}
          className="absolute left-0 right-0 flex justify-center"
          style={{ top: h.y }}
        >
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false }}
            className="px-4 py-2 rounded-full font-display font-bold text-[13px] flex items-center gap-1.5"
            style={{ background: 'var(--surface)', color: 'var(--primary)', boxShadow: 'var(--shadow-card)' }}
          >
            <Icon name={h.icon || 'BookOpen'} size={15} /> {h.title}
          </motion.div>
        </div>
      ))}

      {layout.topicHeaders.map((h) => (
        <div key={h.id} className="absolute left-0 right-0 flex justify-center" style={{ top: h.y }}>
          <motion.div
            initial={{ opacity: 0, y: -5 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false }}
            className="px-4 py-2 rounded-2xl font-display font-bold text-[12px] flex items-center gap-1.5 border"
            style={{ background: 'var(--surface-muted)', color: 'var(--ink)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-card)', maxWidth: '90%' }}
          >
            <Icon name={h.icon || 'BookOpen'} size={14} /> <span className="truncate">{h.title}</span>
          </motion.div>
        </div>
      ))}

      {nodesWithStatus.map((n, i) => {
        // Картинка ставится ЗА пределами амплитуды дороги, с противоположной
        // стороны от того, куда указывает изгиб в этой точке — там гарантированно
        // нет ни одного урока (ни один узел дороги не заходит дальше амплитуды)
        const side = n.x >= 0 ? -1 : 1
        const badgeGap = 16
        const badgeCenterOffset = Math.min(104, PATH_AMPLITUDE + BADGE_SIZE / 2 + badgeGap)
        return (
          <div id={`lesson-path-node-${n.lesson.id}`} key={n.lesson.id} className="relative" style={{ position: 'absolute', top: n.y, left: 0, right: 0 }}>
            {n.showBadge && (
              <div
                className="absolute flex items-center justify-center pointer-events-none"
                style={{
                  left: `calc(50% + ${side * (badgeCenterOffset + 8)}px)`,
                  transform: 'translateX(-50%)',
                  top: 32 - BADGE_SIZE / 2 - 12,
                  width: BADGE_SIZE,
                  height: BADGE_SIZE,
                  zIndex: 2,
                  background: 'transparent',
                  border: 'none',
                  borderRadius: 0,
                  boxShadow: 'none',
                }}
                title={n.badgeTitle}
              >
                <Mascot pose={layout.sectionHeaders.find((h) => h.id === n.lesson.sectionId)?.mascotPose || 'thinking'} size={BADGE_SIZE} alt={n.badgeTitle ? `Квант — ${n.badgeTitle}` : 'Квант'} />
              </div>
            )}
            <LessonNode lesson={n.lesson} status={n.status} offsetX={n.x} index={i} onClick={onLessonClick} accuracy={user.lessonAccuracy[n.lesson.id] ?? 100} reason={n.reason} />
          </div>
        )
      })}

      {onAddSubject && showAddSubject && courseCompleted && (
        <div
          className="absolute left-4 right-4 flex justify-center"
          style={{ top: layout.totalHeight - 10 }}
        >
          <button
            onClick={onAddSubject}
            className="w-full max-w-[360px] rounded-3xl px-5 py-4 flex items-center gap-3 text-left border-2"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--primary)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'rgba(79,93,255,0.10)' }}>
              <Icon name="PlusCircle" size={23} style={{ color: 'var(--primary)' }} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display font-bold text-[14.5px]">Готов двигаться дальше?</p>
              <p className="text-[12px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>Выбери ещё один предмет и начни новый путь.</p>
            </div>
            <Icon name="ChevronRight" size={19} style={{ color: 'var(--primary)' }} className="shrink-0" />
          </button>
        </div>
      )}
    </div>
  )
}
