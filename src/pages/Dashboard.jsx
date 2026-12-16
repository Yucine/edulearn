import ProgressBar from '../components/ProgressBar'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import { getCourseStructure } from '../utils/course'
import { getCachedCourse, getCourseOutline, primeCourseCache } from '../utils/courseCache'
import Mascot from '../components/Mascot'
import Icon from '../components/Icon'
import { getAllAchievements } from '../utils/allAchievements'
import TopStatsBar from '../components/TopStatsBar'
import SubjectSwitcher from '../components/SubjectSwitcher'
import LessonPath from '../components/LessonPath'
import SubjectOnboardingModal from '../components/SubjectOnboardingModal'
import AddSubjectPicker from '../components/AddSubjectPicker'

const LessonPreviewSheet = lazy(() => import('../components/LessonPreviewSheet'))
const wideHome = '(min-width:1024px), (min-width:900px) and (orientation:landscape) and (pointer:fine)'

export default function Dashboard() {
  const user = useAppStore((s) => s.user)
  const subjects = useAppStore((s) => s.subjects)
  const catalog = useAppStore((s) => s.achievementCatalog)
  const byId = new Map(getAllAchievements(catalog).map((a) => [a.id, a]))
  const recent = user.achievementsUnlocked.map((id) => byId.get(id)).filter(Boolean).slice(-3).reverse()
  const setSubject = useAppStore((s) => s.setSubject)
  const headerRef = useRef(null)
  const pathRef = useRef(null)
  const previousSubject = useRef(user.subject)
  const [desktop, setDesktop] = useState(() => window.matchMedia(wideHome).matches)
  useLayoutEffect(() => {
    const media = window.matchMedia(wideHome)
    const update = () => setDesktop(media.matches)
    media.addEventListener('change', update)
    update()
    return () => media.removeEventListener('change', update)
  }, [])
  useLayoutEffect(() => {
    const header = headerRef.current
    const measure = () => header.parentElement.style.setProperty('--dashboard-header-height', header.offsetHeight + 'px')
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])
  const [selected, setSelected] = useState(null)
  const closePreview = useCallback(() => setSelected(null), [])
  const [newSubjectId, setNewSubjectId] = useState(null) // предмет, для которого сейчас идёт мини-онбординг
  const [showPicker, setShowPicker] = useState(false) // список предметов для добавления (по кнопке "+")
  const [loadResult, setLoadResult] = useState(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => { setSelected(null) }, [user.subject])

  // Если менеджер отредактировал курс через панель /admin, актуальная
  // версия подгружается из базы — как только пришла, перерисовываем дорогу
  useEffect(() => {
    let active = true
    primeCourseCache(user.subject).then((updated) => {
      if (active) setLoadResult({ subject: user.subject, retry, ok: Boolean(updated) })
    })
    return () => { active = false }
  }, [user.subject, retry])

  const course = getCachedCourse(user.subject) || getCourseOutline(user.subject) || getCourseStructure(user.subject)
  const hasLessons = course.sections.some((section) => section.topics.some((topic) => topic.lessons?.length))
  // При смене предмета сбрасываем прокрутку ещё до первого кадра. Если курс
  // загружается, восстанавливаем его позицию только после появления узлов.
  useLayoutEffect(() => {
    const scroller = desktop ? pathRef.current : window
    const scrollTop = () => desktop ? scroller.scrollTop : window.scrollY
    scroller.scrollTo(0, 0)
    if (!user.subject || !hasLessons) return
    const key = `eduquest-path:${user.telegramId || 'local'}:${user.subject}`
    try {
      const lessonId = localStorage.getItem(key + ':lesson')
      const node = lessonId && document.getElementById(`lesson-path-node-${lessonId}`)
      const offset = Number(localStorage.getItem(key + ':scroll')) || 0
      const top = desktop ? scroller.getBoundingClientRect().top : headerRef.current.offsetHeight
      scroller.scrollTo(0, node
        ? Math.max(0, node.getBoundingClientRect().top + scrollTop() - top - 64)
        : offset)
    } catch { /* Хранилище недоступно. */ }
    const save = () => {
      try { localStorage.setItem(key + ':scroll', String(scrollTop())) } catch {}
    }
    scroller.addEventListener('scroll', save, { passive: true })
    window.addEventListener('pagehide', save)
    return () => {
      scroller.removeEventListener('scroll', save)
      window.removeEventListener('pagehide', save)
    }
  }, [user.subject, user.telegramId, hasLessons, desktop])

  useLayoutEffect(() => {
    const previous = previousSubject.current
    previousSubject.current = user.subject
    if (!previous || !user.subject || previous === user.subject) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const transition = pathRef.current?.animate?.([
      { opacity: 0.65, transform: 'translateY(4px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
    return () => transition?.cancel()
  }, [user.subject])

  const settled = loadResult?.subject === user.subject && loadResult.retry === retry
  const hasMoreSubjects = subjects.some((s) => !user.onboardedSubjects.includes(s.id))

  return (
    <div className="section-page learning-home">
      {/* Шапка зафиксирована — видна при любой прокрутке дороги уроков */}
      <div ref={headerRef} className="dashboard-sticky-header sticky top-0 z-30" style={{ background: 'var(--bg)' }}>
        <TopStatsBar user={user} />
        <SubjectSwitcher
          activeSubject={user.subject}
          onSelect={setSubject}
          onboardedSubjects={user.onboardedSubjects}
          onAddNew={() => setShowPicker(true)}
        />
        {!desktop && <div className="daily-goal-card px-4 pt-2 pb-1">
          <div
            className="rounded-2xl px-4 py-3 flex items-center justify-between"
          >
            <div>
              <p className="text-white/80 text-[11px] font-semibold">Цель дня</p>
              <p className="text-white font-display font-bold text-[15px]">
                {user.lessonsDoneToday || 0} из {user.lessonsPerDay || 1} {(user.lessonsPerDay || 1) === 1 ? 'урока' : 'уроков'}
              </p>
              <p className="text-white/90 text-[11px] mt-1">
                Неделя: {user.lessonsDoneThisWeek} из {user.lessonsPerWeek}
              </p>
              <ProgressBar label="Цель дня" className="daily-progress" value={user.lessonsDoneToday} total={user.lessonsPerDay || 1}/>
            </div>
            <div className="w-14 h-14 relative shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="4" />
                <circle
                  cx="18" cy="18" r="15.5" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"
                  strokeDasharray={`${Math.min(100, ((user.lessonsDoneToday || 0) / (user.lessonsPerDay || 1)) * 97.4)} 97.4`}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-white font-bold text-[12px]">
                {Math.min(100, Math.round(((user.lessonsDoneToday || 0) / (user.lessonsPerDay || 1)) * 100))}%
              </span>
            </div>
          </div>
        </div>}
      </div>
      <section className="learning-path">
      <div className="path-scroll" ref={pathRef} role="region" aria-label="Путь уроков" tabIndex={desktop ? 0 : undefined}>
      {user.subject && !hasLessons ? (
        <div role="status" className="p-6 text-center text-sm">
          {!settled ? 'Загружаем уроки…' : loadResult.ok ? 'В этом предмете пока нет уроков.' : <>
            <p>Не удалось загрузить уроки.</p>
            <button className="mt-2 font-bold" onClick={() => setRetry((n) => n + 1)}>Повторить</button>
          </>}
        </div>
      ) : user.subject ? <LessonPath
        key={user.subject}
        course={course}
        completedLessons={user.completedLessons}
        onLessonClick={(lesson, status, reason, anchor) => setSelected(current =>
          current?.anchor === anchor ? null : { lesson, status, reason, anchor })}
        subjectId={user.subject}
        user={user}
        onAddSubject={() => setShowPicker(true)}
        showAddSubject={hasMoreSubjects}
      /> : (
        <p className="px-4 py-6 text-sm" style={{ color: 'var(--ink-soft)' }}>
          {subjects.length ? 'Добавь предмет, чтобы открыть уроки.' : 'Пока нет доступных предметов.'}
        </p>
      )}

      </div>
      </section>
      <aside className="home-aside">
        <section className="panel desktop-daily-goal">
          <h2>Цель дня</h2>
          <strong>{user.lessonsDoneToday || 0} из {user.lessonsPerDay || 1} {(user.lessonsPerDay || 1) === 1 ? 'урока' : 'уроков'}</strong>
          <ProgressBar label="Цель дня" className="daily-progress" value={user.lessonsDoneToday} total={user.lessonsPerDay || 1}/>
          <div className="flex items-center justify-between gap-2">
            <p>Неделя: {user.lessonsDoneThisWeek} из {user.lessonsPerWeek}</p>
            <Mascot pose="happy" size={76} alt="Квант" />
          </div>
        </section>
        <section className="panel quantum-tip"><h2>Совет Кванта</h2><p>Возвращайся к пройденным урокам, чтобы улучшить точность.</p></section>
        <section className="panel">
          <h2>Последние достижения</h2>
          {recent.length ? recent.map((achievement) => (
            <p className="recent-achievement" key={achievement.id}>
              <Icon name={achievement.icon} size={28} />{achievement.name}
            </p>
          )) : <p>Здесь появятся твои достижения.</p>}
        </section>
      </aside>
      {selected && (
        <Suspense fallback={null}>
        <LessonPreviewSheet
          lesson={selected.lesson}
          anchor={desktop ? selected.anchor : null}
          status={selected.status}
          reason={selected.reason}
          accuracy={user.lessonAccuracy[selected.lesson.id]}
          onClose={closePreview}
        />
        </Suspense>
      )}

      {newSubjectId && subjects.some(({ id }) => id === newSubjectId) && (
        <SubjectOnboardingModal subjectId={newSubjectId} onClose={() => setNewSubjectId(null)} />
      )}

      {showPicker && hasMoreSubjects && (
        <AddSubjectPicker
          onboardedSubjects={user.onboardedSubjects}
          onClose={() => setShowPicker(false)}
          onPick={(id) => {
            setShowPicker(false)
            setNewSubjectId(id)
          }}
        />
      )}
    </div>
  )
}
