import { useEffect, useSyncExternalStore } from 'react'
import { contentLoadFailed, getCachedContent, primeContent, subscribeContent } from './courseCache'

export function useMaterialContent(subject, kind) {
  useSyncExternalStore(subscribeContent, () => getCachedContent(subject, kind) || contentLoadFailed(subject, kind))
  useEffect(() => { void primeContent(subject, kind) }, [subject, kind])
}

