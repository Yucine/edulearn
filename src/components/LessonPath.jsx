import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import LessonNode from './LessonNode'
import { buildSmoothPath, computeNodeOffset, computeContinuousOffset, isExtremum, PATH_AMPLITUDE } from '../utils/path'
import { isLessonAllowedBySubscription } from '../utils/subscription'

const NODE_SPACING = 122
const SECTION_HEADER_HEIGHT = 64
const BADGE_SIZE = 58
const CURVE_SAMPLE_STEP = 6 // px — шаг дискретизации самой линии дороги, для гладкости

export default function LessonPath({ course, completedLessons, onLessonClick, subjectId, user }) {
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
    const sectionHeaders = [] // { title, emoji, y }
    const curvePoints = [] // плотные точки для гладкой линии дороги
    let y = 20

    course.sections.forEach((section, sectionIdx) => {
      if (section.topics.length === 0) return
      sectionHeaders.push({ id: section.id, title: section.title, emoji: section.emoji, y })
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
          const showBadge = atExtremum && !badgeAssignedForSection
          if (showBadge) badgeAssignedForSection = true

          nodes.push({
            lesson: { ...lesson, sectionId: section.id, topicId: topic.id, topicEmoji: topic.emoji, topicTitle: topic.title },
            x: offsetX,
            y,
            showBadge,
            badgeEmoji: section.emoji,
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

    return { nodes, sectionHeaders, curvePoints, totalHeight: y + 40 }
  }, [course])

  // Статусы: done / locked (жди прохождения предыдущего урока ЭТОГО раздела) /
  // subscription-locked / current (первый доступный урок — с пульсацией) /
  // available (тоже доступен, но не "главный" следующий). Первый урок КАЖДОГО
  // раздела всегда доступен — можно начать с любого раздела, не завершив
  // предыдущий. А вот ВНУТРИ раздела уроки (и темы) идут строго по порядку
  let currentAssigned = false
  const nodesWithStatus = layout.nodes.map((n, idx) => {
    const done = completedLessons.includes(n.lesson.id)
    if (done) return { ...n, status: 'done' }

    const prevInSection = !n.isFirstInSection ? layout.nodes[idx - 1] : null
    const availableBySection = n.isFirstInSection || (prevInSection && completedLessons.includes(prevInSection.lesson.id))

    if (!availableBySection) return { ...n, status: 'locked' }

    // Итоговое занятие ТЕМЫ открывается, только если КАЖДЫЙ урок именно
    // этой темы (не всего раздела — см. nonFinalLessonIds выше) пройден с
    // точностью не ниже 80% — иначе просто "прошёл и забыл" не даёт
    // закрыть тему
    if (n.lesson.type === 'final') {
      const allGoodEnough = n.nonFinalLessonIds.every((id) => (user.lessonAccuracy[id] || 0) >= 80)
      if (!allGoodEnough) return { ...n, status: 'locked', reason: 'accuracy' }
    }

    // На бесплатном тарифе уроки больше НЕ ограничиваются подпиской —
    // единственное ограничение бесплатного тарифа на прохождение уроков —
    // энергия (см. spendEnergy в сторе). isLessonAllowedBySubscription
    // сейчас всегда true — оставлено как точка расширения, если в будущем
    // понадобится другая логика
    if (!isLessonAllowedBySubscription(n.lesson, subjectId, user)) {
      return { ...n, status: 'subscription-locked' }
    }

    if (!currentAssigned) {
      currentAssigned = true
      return { ...n, status: 'current' }
    }
    return { ...n, status: 'available' }
  })

  const svgPoints = layout.curvePoints.map((p) => ({ x: centerX + p.x, y: p.y }))
  const pathD = buildSmoothPath(svgPoints)

  return (
    <div ref={containerRef} className="relative px-4 pt-2" style={{ height: layout.totalHeight }}>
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
            <span>{h.emoji}</span> {h.title}
          </motion.div>
        </div>
      ))}

      {nodesWithStatus.map((n, i) => {
        // Картинка ставится ЗА пределами амплитуды дороги, с противоположной
        // стороны от того, куда указывает изгиб в этой точке — там гарантированно
        // нет ни одного урока (ни один узел дороги не заходит дальше амплитуды)
        const side = n.x >= 0 ? -1 : 1
        const badgeGap = 16
        const badgeCenterOffset = PATH_AMPLITUDE + BADGE_SIZE / 2 + badgeGap
        return (
          <div key={n.lesson.id} className="relative" style={{ position: 'absolute', top: n.y, left: 0, right: 0 }}>
            {n.showBadge && (
              <div
                className="absolute rounded-full flex items-center justify-center overflow-hidden"
                style={{
                  left: `calc(50% + ${side * badgeCenterOffset}px)`,
                  transform: 'translateX(-50%)',
                  top: 32 - BADGE_SIZE / 2,
                  width: BADGE_SIZE,
                  height: BADGE_SIZE,
                  background: 'var(--surface)',
                  boxShadow: 'var(--shadow-card)',
                  border: '3px solid var(--surface)',
                  fontSize: 28,
                  zIndex: 2,
                }}
                title={n.badgeTitle}
              >
                {n.badgeEmoji}
              </div>
            )}
            <LessonNode lesson={n.lesson} status={n.status} offsetX={n.x} index={i} onClick={onLessonClick} accuracy={user.lessonAccuracy[n.lesson.id] ?? 100} reason={n.reason} />
          </div>
        )
      })}
    </div>
  )
}
