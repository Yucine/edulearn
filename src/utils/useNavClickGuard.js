import { useLocation } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'

// Общая логика для клика по вкладке навигации (используется и в BottomNav,
// и в Sidebar): если сейчас идёт "живая" сессия карточек/теста — сначала
// спрашиваем подтверждение, а не сразу уходим. Повторный клик по уже
// открытой вкладке "Материалы" сбрасывает её на стартовый экран
export function useNavClickGuard() {
  const location = useLocation()
  const activeGameSession = useAppStore((s) => s.activeGameSession)
  const requestNavigation = useAppStore((s) => s.requestNavigation)
  const triggerMaterialsReset = useAppStore((s) => s.triggerMaterialsReset)

  return (e, to) => {
    if (activeGameSession) {
      e.preventDefault()
      requestNavigation(to)
      return
    }
    if (to === '/materials' && location.pathname === '/materials') {
      triggerMaterialsReset()
    }
  }
}
