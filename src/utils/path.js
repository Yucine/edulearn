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

export const PATH_AMPLITUDE = 68
const NODES_PER_HUMP = 2 // примерно столько узлов уходит на один "горб" волны

// Синусоида, у которой ЧАСТОТА подстраивается под длину конкретного раздела
// (sectionLength — число уроков в нём), а не фиксирована глобально. Формула
// A·sin(k·π·x/(N-1)) при ЛЮБОМ целом k математически равна нулю и в начале
// (x=0), и в конце (x=N-1) — то есть раздел ВСЕГДА начинается и
// заканчивается строго по центру, какой бы ни была его длина. Раньше при
// фиксированном периоде секции, чья длина была кратна периоду, заканчивались
// не в нуле — линия к следующему разделу выглядела как "продолжение" волны,
// а не как новый её виток
function harmonicFor(sectionLength) {
  if (sectionLength <= 1) return 0
  return Math.max(1, Math.round((sectionLength - 1) / (2 * NODES_PER_HUMP)))
}

// offset для конкретного урока (index — позиция урока внутри ЕГО раздела,
// sectionLength — общее число уроков в этом разделе)
export function computeNodeOffset(index, sectionLength) {
  if (sectionLength <= 1) return 0
  const k = harmonicFor(sectionLength)
  return PATH_AMPLITUDE * Math.sin((k * Math.PI * index) / (sectionLength - 1))
}

// То же самое, но для дробного индекса — используется, чтобы нарисовать
// саму линию дороги гораздо более гладкой, чем расстояние между уроками
// (частота дискретизации линии не привязана к количеству уроков)
export function computeContinuousOffset(fractionalIndex, sectionLength) {
  if (sectionLength <= 1) return 0
  const k = harmonicFor(sectionLength)
  return PATH_AMPLITUDE * Math.sin((k * Math.PI * fractionalIndex) / (sectionLength - 1))
}

// Узел находится в экстремуме (на самом изгибе дороги), если его смещение
// близко к максимальной амплитуде — именно тут за пределами дороги есть
// гарантированно свободное место для тематической картинки
export function isExtremum(index, sectionLength) {
  const offset = computeNodeOffset(index, sectionLength)
  return Math.abs(offset) >= PATH_AMPLITUDE * 0.7
}
