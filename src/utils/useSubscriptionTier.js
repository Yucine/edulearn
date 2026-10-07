import { useEffect, useState } from 'react'
import { getSubscriptionForSubject } from './subscription'

// Subscription expiry is date/time based. Re-render periodically and when the
// page becomes visible so an expired Fan pass is reflected without a reload.
export function useSubscriptionTier(user, subjectId = user?.subject) {
  const [, tick] = useState(0)
  useEffect(() => {
    const refresh = () => tick((v) => v + 1)
    const timer = window.setInterval(refresh, 30_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [subjectId, user?.subjectSubscriptions, user?.subscription])
  return getSubscriptionForSubject(user, subjectId)
}
