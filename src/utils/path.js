// Строит путь напрямую по плотному набору точек прямыми отрезками. Точки уже
// получены плотной выборкой синусоиды (каждые несколько пикселей), поэтому
// сегменты крошечные и глазом воспринимаются как идеально гладкая кривая —
// никакой дополнительной bezier-аппроксимации не нужно (она только могла
// давать заметные изломы на границах отрезков)
export function buildSmoothPath(points) {
  if (points.length < 2) return ''
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`
  }
  return d
}

const NODES_PER_HUMP = 2

export function getBendCount(lessonCount) {
  if (lessonCount < 2) return 0
  return Math.max(1, Math.round((lessonCount - 1) / (2 * NODES_PER_HUMP)))
}

// Integer positions are lesson nodes. Fractional positions trace the same curve.
export function getPathOffset(index, lessonCount, amplitude) {
  if (lessonCount < 2) return 0
  return amplitude * Math.sin(getBendCount(lessonCount) * Math.PI * index / (lessonCount - 1))
}

export function getBendMascots(lessonCount, amplitude, halfWidth, spacing) {
  const count = getBendCount(lessonCount)
  const mascots = []
  const gap = 12
  const extraSpace = Math.max(0, halfWidth - 260)
  const pathGap = gap + Math.min(28, extraSpace * 0.3)
  const labelHalfWidth = Math.min(66, halfWidth * 0.4)
  for (let bend = 0; bend < count; bend++) {
    // At the midpoint of each half-wave the pocket is at its deepest.
    const index = (bend + 0.5) * (lessonCount - 1) / count
    const y = 32 + index * spacing
    const size = Math.min(152, halfWidth * 0.58, 2 * (y - gap))
    const side = bend % 2 === 0 ? 1 : -1
    // Keep the entire image clear of lesson buttons and multi-line labels.
    const first = Math.max(0, Math.floor((y - size / 2 - gap) / spacing))
    const last = Math.min(lessonCount - 1, Math.floor((y + size / 2 + gap) / spacing))
    let innerEdge = amplitude
    for (let i = first; i <= last; i++) {
      innerEdge = Math.min(innerEdge, side * getPathOffset(i, lessonCount, amplitude) - labelHalfWidth)
    }
    const fittedSize = Math.min(size, halfWidth + innerEdge - gap - pathGap)
    if (fittedSize <= 0) continue
    const preferredX = amplitude * 0.1 - Math.min(halfWidth * 0.28, extraSpace * 0.75)
    const x = side * Math.min(preferredX, innerEdge - pathGap - fittedSize / 2)
    mascots.push({ x, y, size: fittedSize })
  }
  return mascots
}
