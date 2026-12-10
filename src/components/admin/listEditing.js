// Небольшой помощник для типовых операций со списком (массивом объектов) в
// сторе редактора: обновить элемент по индексу, удалить, вставить копию
// сразу после. Возвращает функции, которые сразу вызывают переданный
// onChange с новым массивом — компонентам-редакторам не нужно писать один
// и тот же спред-код на каждый список
export function listOps(items, onChange) {
  return {
    update: (i, updater) => {
      const next = [...items]
      next[i] = typeof updater === 'function' ? updater(next[i]) : updater
      onChange(next)
    },
    remove: (i) => onChange(items.filter((_, idx) => idx !== i)),
    duplicate: (i, transform) => {
      const copy = JSON.parse(JSON.stringify(items[i]))
      const next = [...items]
      next.splice(i + 1, 0, transform ? transform(copy) : copy)
      onChange(next)
    },
    add: (item) => onChange([...items, item]),
  }
}

// Генерирует новый уникальный id в стиле уже существующих в списке
// (общий префикс + порядковый номер)
export function makeId(items, fallbackPrefix = 'item-') {
  const ids = items.map((it) => it?.id).filter(Boolean)
  const prefix = ids.length && typeof ids[0] === 'string' ? ids[0].replace(/[0-9]+$/, '') : fallbackPrefix
  let n = ids.length + 1
  let candidate = `${prefix}${n}`
  const idSet = new Set(ids)
  while (idSet.has(candidate)) {
    n += 1
    candidate = `${prefix}${n}`
  }
  return candidate
}
