// Утилиты для работы с датами: стрик, недельная цель, лиги (перерасчёт по понедельникам)

export function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10) // YYYY-MM-DD
}

export const formatDay = day => day.split('-').reverse().join('.')

export function daysBetween(dateKeyA, dateKeyB) {
  const a = new Date(dateKeyA)
  const b = new Date(dateKeyB)
  const diff = Math.round((b - a) / (1000 * 60 * 60 * 24))
  return diff
}

// Понедельник текущей недели (для сброса недельной цели и перерасчёта лиги)
export function mondayOfWeek(date = new Date()) {
  const d = new Date(date)
  const day = d.getDay() // 0 = вс, 1 = пн ...
  const diff = (day === 0 ? -6 : 1) - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return todayKey(d)
}

// Расчёт количества уроков в неделю и в день на основании выбранного
// времени в день. Целимся в 3 урока/день как в базовый ориентир — при 15
// минутах в день (значение по умолчанию на слайдере) получаем ровно 3
// урока (при среднем уроке 3-5 минут). Меньше/больше времени —
// пропорционально меньше/больше уроков
export function calcWeeklyPlan(minutesPerDay) {
  const lessonsPerDay = Math.max(5, Math.min(20, Math.round(minutesPerDay / 5)))
  return {
    minutesPerDay,
    lessonsPerDay,
    lessonsPerWeek: lessonsPerDay * 7,
  }
}

// Цель "Повышение отметки в школе": чем больше разрыв между текущей и
// желаемой отметкой (10-балльная система), тем больше уроков в день.
// При типичном разрыве (например, с 5 до 8) рекомендация — 3 урока в день
export function calcGradeGoalPlan(currentGrade, desiredGrade) {
  const gap = Math.max(0, desiredGrade - currentGrade)
  const lessonsPerDay = Math.max(5, Math.min(20, Math.round(5 + gap * 0.75)))
  return { gap, lessonsPerDay, lessonsPerWeek: lessonsPerDay * 7 }
}

// Цель "Подготовка к ЦТ/ЦЭ": чем больше разрыв между стартовым и желаемым
// баллом (100-балльная шкала ЦТ), тем больше уроков в день. При типичном
// разрыве (например, с 40 до 70 баллов) рекомендация — 3 урока в день
export function calcExamGoalPlan(startingScore, expectedScore) {
  const gap = Math.max(0, expectedScore - startingScore)
  const lessonsPerDay = Math.max(5, Math.min(20, Math.round(5 + gap / 5)))
  return { gap, lessonsPerDay, lessonsPerWeek: lessonsPerDay * 7 }
}
