export function matchesMaterial(query, ...values) {
  const needle = query.trim().toLocaleLowerCase('ru')
  function includes(value) {
    if (Array.isArray(value)) return value.some(includes)
    if (value && typeof value === 'object') return Object.entries(value).some(([key, text]) => !['id', 'image', 'videoUrl', 'icon'].includes(key) && includes(text))
    return typeof value === 'string' && value.toLocaleLowerCase('ru').includes(needle)
  }
  return !needle || values.some(includes)
}
