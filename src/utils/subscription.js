// Два уровня доступа: бесплатная и «Фанат».
// Подписка хранится отдельно для каждого предмета и может иметь дату окончания.
export const SUBSCRIPTION_LABELS = {
  free: 'Бесплатная',
  fan: 'Фанат',
  // backward compatibility with старых записей в базе
  premium: 'Фанат',
}

export const SUBSCRIPTION_TIERS = ['free', 'fan']
export const ENERGY_MAX = 5
export const ENERGY_REGEN_HOURS = 0.5
export const DONATION_PROMPT_EVERY_N_LESSONS = 3
export const SOCIAL_PROMPT_EVERY_N_LESSONS = 10

export function normalizeSubscriptionTier(tier) {
  return tier === 'premium' ? 'fan' : tier === 'fan' ? 'fan' : 'free'
}

function isNotExpired(expiresAt) {
  if (!expiresAt) return true
  // Date-only values are interpreted as the whole local calendar day.
  const end = new Date(`${expiresAt}T23:59:59`)
  return Number.isFinite(end.getTime()) && end.getTime() >= Date.now()
}

// Возвращает фактический тариф для конкретного предмета.
// Старое поле user.subscription оставлено как fallback для уже существующих
// пользователей, которым ещё не выдали предметную подписку.
export function getSubscriptionForSubject(user, subjectId = user?.subject) {
  const subscriptions = user?.subjectSubscriptions || {}
  const entry = subjectId ? subscriptions[subjectId] : null
  if (entry) {
    const tier = normalizeSubscriptionTier(entry.tier)
    return tier === 'fan' && isNotExpired(entry.expiresAt) ? 'fan' : 'free'
  }

  // Legacy accounts may still have the old global subscription field. Do not
  // let it accidentally grant Fan access to every subject: legacy access is
  // scoped to the user's primary/active subject until an admin assigns the
  // new per-subject subscription explicitly.
  const legacySubject = user?.primarySubject || user?.subject
  return subjectId && legacySubject === subjectId ? normalizeSubscriptionTier(user?.subscription) : 'free'
}

export function isFan(user, subjectId = user?.subject) {
  return getSubscriptionForSubject(user, subjectId) === 'fan'
}

export function isLessonAllowedBySubscription() { return true }

// Все материалы и уроки Gamma.exe доступны каждому пользователю.
export function hasFullAccess() { return true }
