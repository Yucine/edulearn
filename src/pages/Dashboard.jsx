import Icon from '../components/Icon'
import ProgressBar from '../components/ProgressBar'
import { useEffect, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import { getCourseStructure } from '../utils/course'
import { getCachedCourse, getCourseOutline, primeCourseCache } from '../utils/courseCache'
import Mascot from '../components/Mascot'
import { getAllAchievements } from '../utils/allAchievements'
import TopStatsBar from '../components/TopStatsBar'
import SubjectSwitcher from '../components/SubjectSwitcher'
import LessonPath from '../components/LessonPath'
import LessonPreviewSheet from '../components/LessonPreviewSheet'
import SubjectOnboardingModal from '../components/SubjectOnboardingModal'
import AddSubjectPicker from '../components/AddSubjectPicker'

export default function Dashboard() {
  const user = useAppStore((s) => s.user)
  const subjects = useAppStore((s) => s.subjects)
  const catalog = useAppStore((s) => s.achievementCatalog)
  const byId = new Map(getAllAchievements(catalog).map((a) => [a.id, a.name]))
  const recent = user.achievementsUnlocked.filter((id) => byId.has(id)).slice(-3).reverse()
  const setSubject = useAppStore((s) => s.setSubject)
  const [visibleSection, setVisibleSection] = useState(null)
  const [selected, setSelected] = useState(null) // { lesson, status }
  const [newSubjectId, setNewSubjectId] = useState(null) // предмет, для которого сейчас идёт мини-онбординг
  const [showPicker, setShowPicker] = useState(false) // список предметов для добавления (по кнопке "+")
  const [loadResult, setLoadResult] = useState(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => { setSelected(null) }, [user.subject])

  // Сохраняем позицию дороги между уроками и даже после перезапуска приложения.
  // На длинном пути ученик возвращается к последним урокам, а не к самому верху.
  useEffect(() => {
    let targetLesson = null
    try { targetLesson = localStorage.getItem('eduquest-path-last-lesson') } catch {}
    const restore = () => {
      // Prefer the actual last lesson node. Browser/router scroll restoration can
      // reset scrollY during navigation, so a stored pixel offset alone is fragile.
      if (targetLesson) {
        const node = document.getElementById(`lesson-path-node-${targetLesson}`)
        if (node) {
          const headerHeight = document.querySelector('.dashboard-sticky-header')?.getBoundingClientRect().height || 0
          const top = node.getBoundingClientRect().top + window.scrollY - headerHeight - 16
          window.scrollTo({ top: Math.max(0, top), behavior: 'auto' })
          return true
        }
      }
      try {
        const saved = Number(localStorage.getItem(`eduquest-path-scroll:${user.subject}`) || 0)
        if (saved > 0) { window.scrollTo({ top: saved, behavior: 'auto' }); return true }
      } catch {}
      return false
    }
    const timers = [0, 80, 250, 600].map((delay) => setTimeout(restore, delay))
    const save = () => {
      try { localStorage.setItem(`eduquest-path-scroll:${user.subject}`, String(window.scrollY || 0)) } catch {}
    }
    window.addEventListener('scroll', save, { passive: true })
    window.addEventListener('pagehide', save)
    return () => { save(); window.removeEventListener('scroll', save); window.removeEventListener('pagehide', save); timers.forEach(clearTimeout) }
  }, [user.subject, user.completedLessons.length])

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
  const settled = loadResult?.subject === user.subject && loadResult.retry === retry
  const hasMoreSubjects = subjects.some((s) => !user.onboardedSubjects.includes(s.id))

  return (
    <div className="learning-home">
      {/* Шапка зафиксирована — видна при любой прокрутке дороги уроков */}
      <div className="dashboard-sticky-header sticky top-0 z-30" style={{ background: 'var(--bg)' }}>
        <TopStatsBar user={user} />
        <SubjectSwitcher
          activeSubject={user.subject}
          onSelect={setSubject}
          onboardedSubjects={user.onboardedSubjects}
          onAddNew={() => setShowPicker(true)}
        />

        <div className="daily-goal-card px-4 pt-2 pb-1">
          <div
            className="rounded-2xl px-4 py-3 flex items-center justify-between"
            style={{ background: 'var(--primary)' }}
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
        </div>
        {hasLessons && visibleSection && <div className="current-section-banner">
          <Icon name={visibleSection.icon || 'BookOpen'} size={18} />
          <span>{visibleSection.title}</span>
        </div>}
      </div>
      <section className="learning-path">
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
        onSectionChange={setVisibleSection}
        completedLessons={user.completedLessons}
        onLessonClick={(lesson, status, reason) => setSelected({ lesson, status, reason })}
        subjectId={user.subject}
        user={user}
        onAddSubject={() => setShowPicker(true)}
        showAddSubject={hasMoreSubjects}
      /> : (
        <p className="px-4 py-6 text-sm" style={{ color: 'var(--ink-soft)' }}>
          {subjects.length ? 'Добавь предмет, чтобы открыть уроки.' : 'Пока нет доступных предметов.'}
        </p>
      )}

      </section>
      <aside className="home-aside">
        <section className="panel quantum-tip"><Mascot pose="idea" size={76}/><h2>Совет Кванта</h2><p>Возвращайся к пройденным урокам, чтобы улучшить точность.</p></section>
        <section className="panel">
          <h2>Последние достижения</h2>
          {recent.length ? recent.map((id) => <p key={id}>{byId.get(id)}</p>) : <p>Здесь появятся твои достижения.</p>}
        </section>
      </aside>
      {selected && (
        <LessonPreviewSheet
          lesson={selected.lesson}
          status={selected.status}
          reason={selected.reason}
          accuracy={user.lessonAccuracy[selected.lesson.id]}
          onClose={() => setSelected(null)}
        />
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
