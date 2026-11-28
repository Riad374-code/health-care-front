import {
  CalendarDays,
  CircleAlert,
  FlaskConical,
  House,
  Pill,
  RotateCcw,
  UsersRound,
} from 'lucide-react'
import { useEffect, useReducer, useState } from 'react'
import { Link, useLocation, useMatch, useParams } from 'react-router'
import { dailyDoses, localDate, newId, recordDose, screeningDueDate } from '../domain/logic'
import { PATIENT_TOKEN } from '../domain/seed'
import { usePatientStore } from '../domain/storage'
import type { AssistanceRequest, CareTask, DoseInstance, DoseLog, ScreeningPlan } from '../domain/types'
import { Brand } from '../shared/Brand'
import { DemoNotice, NotFound } from '../shared/DemoNotice'
import { DateLabel, ScreeningCard, TaskCard, taskKinds } from './care'
import { CourseCard, DoseCard } from './medications'
import { Reminders } from './reminders'
import './patient.css'

const homePath = `/patient/${PATIENT_TOKEN}`
const examsPath = `${homePath}?tab=exams`
const prescriptionPath = `${homePath}/prescription`

const tabs = [
  { key: 'home', label: 'Ana səhifə', to: homePath, icon: House },
  { key: 'exams', label: 'Müayinələr', to: examsPath, icon: CalendarDays },
  { key: 'meds', label: 'Dərmanlar', to: prescriptionPath, icon: Pill },
] as const

function sameDose(first: DoseInstance, second: DoseInstance) {
  return first.medication.id === second.medication.id && first.date === second.date && first.time === second.time
}

function nextClockRefresh(now: Date, doses: DoseInstance[]) {
  const tomorrow = new Date(now)
  tomorrow.setHours(24, 0, 0, 0)

  const nextMinute = new Date(now)
  nextMinute.setSeconds(60, 0)
  if (doses.some((dose) => dose.status === 'pending')) return nextMinute.getTime()

  const upcoming = doses.find((dose) => dose.status === 'upcoming')
  if (!upcoming) return tomorrow.getTime()

  const [hour, minute] = upcoming.time.split(':').map(Number)
  const due = new Date(now)
  due.setHours(hour, minute, 0, 0)
  if (due <= now) return nextMinute.getTime()
  return Math.min(due.getTime(), tomorrow.getTime())
}

function PatientWorkspace() {
  const { state, setState, reset, storageAvailable } = usePatientStore()
  const { search, hash, key } = useLocation()
  const prescriptionPage = useMatch('/patient/:demoToken/prescription')
  const tab = prescriptionPage ? 'meds' : new URLSearchParams(search).get('tab') === 'exams' ? 'exams' : 'home'
  const [clockRevision, refreshClock] = useReducer((value: number) => value + 1, 0)
  const [notice, setNotice] = useState('')
  const now = new Date()
  const today = localDate(now)
  const doses = dailyDoses(state.prescription.medications, today, state.doseLogs, now)
  const refreshAt = nextClockRefresh(now, doses)

  useEffect(() => {
    const refreshTimer = window.setTimeout(refreshClock, Math.max(0, refreshAt - Date.now()))
    return () => window.clearTimeout(refreshTimer)
  }, [clockRevision, refreshAt])

  useEffect(() => {
    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') refreshClock()
    }
    window.addEventListener('focus', refreshClock)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      window.removeEventListener('focus', refreshClock)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [])

  useEffect(() => {
    if (hash === '#main-content') return
    if (hash) {
      const target = document.getElementById(hash.slice(1))
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'start' })
    } else {
      window.scrollTo(0, 0)
    }
  }, [hash, key])

  const screenings = state.screenings
    .filter((plan) => plan.active)
    .sort((first, second) => (screeningDueDate(first) ?? '9999-12-31')
      .localeCompare(screeningDueDate(second) ?? '9999-12-31'))
  const tasks = [...state.tasks].sort((first, second) => first.dueAt.localeCompare(second.dueAt))
  const upcomingTasks = tasks.filter((task) => task.status === 'pending').slice(0, 2)
  const logged = doses.filter((dose) => dose.status === 'taken' || dose.status === 'missed').length
  const nameParts = state.patient.name.split(' ')
  const initials = nameParts.filter(Boolean).slice(0, 2).map((part) => part[0]).join('')

  function screeningRequested(plan: ScreeningPlan) {
    return state.requests.some((item) => item.screeningId === plan.id && item.status === 'open')
  }

  function taskHelpRequested(task: CareTask) {
    return state.requests.some((item) => item.taskId === task.id && item.status === 'open')
  }

  function requestHelp(kind: AssistanceRequest['kind'], targetId: string) {
    const isScreening = kind === 'screening_contact'
    const request: AssistanceRequest = {
      id: newId('patient-request'),
      patientId: state.patient.id,
      kind,
      ...(isScreening ? { screeningId: targetId } : { taskId: targetId }),
      message: isScreening ? 'Müayinə üçün əlaqə müraciəti' : 'Müayinə tapşırığı üzrə dəstək',
      status: 'open',
      createdAt: new Date().toISOString(),
    }

    setState((current) => {
      const exists = current.requests.some((item) => (
        item.kind === kind && item.status === 'open' && (isScreening ? item.screeningId : item.taskId) === targetId
      ))
      return exists ? current : { ...current, requests: [...current.requests, request] }
    })
    setNotice(isScreening
      ? 'Müayinə müraciəti yalnız bu brauzerdə qeyd edildi.'
      : 'Dəstək müraciəti yalnız bu brauzerdə qeyd edildi.')
  }

  function reportTask(taskId: string) {
    const reportedAt = new Date().toISOString()
    setState((current) => {
      if (!current.tasks.some((task) => task.id === taskId && task.status === 'pending')) return current
      return {
        ...current,
        tasks: current.tasks.map((task) => task.id === taskId
          ? { ...task, status: 'reported_complete', reportedAt }
          : task),
      }
    })
    setNotice('Tamamlanma qeyd edildi. Həkim təsdiqi gözlənilir.')
  }

  function logDose(dose: DoseInstance, status: DoseLog['status'] | 'undo') {
    const actionTime = new Date()
    setState((current) => {
      if (localDate(actionTime) !== dose.date) return current
      const activeDose = dailyDoses(current.prescription.medications, dose.date, current.doseLogs, actionTime)
        .find((item) => sameDose(item, dose))
      if (!activeDose || activeDose.status === 'upcoming') return current

      const isLogged = activeDose.status === 'taken' || activeDose.status === 'missed'
      if (status === 'undo') {
        if (!isLogged) return current
        const doseLogs = current.doseLogs.filter((log) => (
          log.medicationId !== dose.medication.id || log.date !== dose.date || log.time !== dose.time
        ))
        return { ...current, doseLogs }
      }
      if (isLogged) return current

      const doseLogs = recordDose(current.doseLogs, {
        medicationId: dose.medication.id,
        date: dose.date,
        time: dose.time,
        status,
      }, actionTime)
      return { ...current, doseLogs }
    })
    setNotice(status === 'undo' ? 'Qəbul qeydi geri alındı.' : 'Qəbul statusu yalnız bu brauzerdə yadda saxlanıldı.')
  }

  return (
    <div className="patient-viewport">
      <div className="patient-shell">
        <header className="patient-header">
          <Link className="patient-brand" to={homePath} aria-label="CareLoop ana səhifəsi"><Brand compact /></Link>
          <div className="patient-header-actions">
            <Reminders state={state} doses={doses} today={today} examsPath={examsPath} prescriptionPath={prescriptionPath} />
            <details className="patient-utilities">
              <summary aria-label="Demo ayarları">{initials}</summary>
              <div className="patient-utility-panel">
                <Link to="/">
                  <UsersRound size={17} aria-hidden="true" /> Demo seçiminə qayıt
                </Link>
                <button type="button" onClick={(event) => {
                  const details = event.currentTarget.closest('details')
                  details?.querySelector('summary')?.focus()
                  if (details) details.open = false
                  reset()
                  setNotice('Pasiyent demosu ilkin vəziyyətə qaytarıldı.')
                }}>
                  <RotateCcw size={17} aria-hidden="true" /> Demonu sıfırla
                </button>
              </div>
            </details>
          </div>
        </header>

        <main id="main-content" className="patient-page" tabIndex={-1}>
          <div className="patient-heading">
            <DemoNotice />
            <h1>{tab === 'home' ? `Salam, ${nameParts[0]}` : tab === 'exams' ? 'Müayinələr' : 'Dərmanlar'}</h1>
            {tab !== 'exams' && (
              <p className="patient-date-label"><CalendarDays size={15} aria-hidden="true" /> <DateLabel value={today} /></p>
            )}
          </div>

          <div className="patient-sr-status" role="status">{notice}</div>

          {!storageAvailable && (
            <div className="patient-alert">
              <CircleAlert size={17} aria-hidden="true" />
              <p>Brauzer yaddaşı əlçatan deyil. Demo qeydləri cari səhifə sessiyasında saxlanılır.</p>
            </div>
          )}

          {tab === 'home' && (
            <>
              {screenings[0] ? (
                <ScreeningCard plan={screenings[0]} today={today} requested={screeningRequested(screenings[0])}
                  onRequest={() => requestHelp('screening_contact', screenings[0].id)} featured />
              ) : (
                <section className="patient-empty">
                  <h2>Profilaktik müayinələr</h2>
                  <p>Aktiv müayinə planı yoxdur.</p>
                </section>
              )}

              <section className="patient-section" aria-labelledby="patient-upcoming">
                <div className="patient-section-title">
                  <h2 id="patient-upcoming">Növbəti addımlar</h2>
                  <Link className="patient-inline-link" to={examsPath}>Hamısına bax</Link>
                </div>
                {upcomingTasks.length ? (
                  <ul className="patient-stack" role="list">
                    {upcomingTasks.map((task) => (
                      <li key={task.id}>
                        <Link to={`${examsPath}#task-${task.id}`} className="patient-task-link">
                          <span className="patient-task-calendar"><CalendarDays size={21} aria-hidden="true" /></span>
                          <span className="patient-task-link-copy">
                            <strong>{task.title}</strong>
                            <small>{taskKinds[task.kind]} · <DateLabel value={task.dueAt} /></small>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : <div className="patient-empty"><p>Gözləyən müayinə tapşırığı yoxdur.</p></div>}
              </section>

              <Link to={prescriptionPath} className="patient-med-link">
                <span className="patient-med-mark"><Pill size={21} aria-hidden="true" /></span>
                <span className="patient-med-link-copy">
                  <strong>Dərman qəbulu</strong>
                  <small>{doses.length ? `Bu gün ${doses.length} doza · ${logged} qeyd` : 'Bu gün üçün doza planı yoxdur'}</small>
                </span>
              </Link>
            </>
          )}

          {tab === 'exams' && (
            <>
              <section className="patient-section" aria-labelledby="patient-screenings">
                <div className="patient-section-title"><h2 id="patient-screenings">Profilaktik müayinələr</h2></div>
                {screenings.length ? (
                  <ul className="patient-stack" role="list">
                    {screenings.map((plan) => (
                      <li key={plan.id}>
                        <ScreeningCard plan={plan} today={today} requested={screeningRequested(plan)}
                          onRequest={() => requestHelp('screening_contact', plan.id)} />
                      </li>
                    ))}
                  </ul>
                ) : <div className="patient-empty"><p>Aktiv müayinə planı yoxdur.</p></div>}
              </section>

              <section className="patient-section" aria-labelledby="patient-tasks">
                <div className="patient-section-title"><h2 id="patient-tasks">Diaqnostik yol xəritəsi</h2></div>
                {tasks.length ? (
                  <ol className="patient-stack patient-timeline" role="list">
                    {tasks.map((task) => (
                      <li key={task.id}>
                        <TaskCard task={task} today={today} helpRequested={taskHelpRequested(task)}
                          onReport={() => reportTask(task.id)} onHelp={() => requestHelp('assistance', task.id)} />
                      </li>
                    ))}
                  </ol>
                ) : <div className="patient-empty"><p>Müayinə tapşırığı yoxdur.</p></div>}
              </section>
            </>
          )}

          {tab === 'meds' && (
            <>
              <div className="patient-alert">
                <FlaskConical size={17} aria-hidden="true" />
                <p>Nümunə — tibbi tövsiyə deyil. Qəbul statusunu pasiyent bu brauzerdə qeyd edir.</p>
              </div>

              <section className="patient-section" aria-labelledby="patient-daily-doses">
                <div className="patient-section-title"><h2 id="patient-daily-doses">Bugünkü qəbul cədvəli</h2></div>
                {doses.length ? (
                  <>
                    <div className="patient-progress">
                      <div className="patient-progress-top">
                        <strong>Qəbul qeydləri</strong>
                        <span>{logged} / {doses.length} qeyd</span>
                      </div>
                      <progress aria-label="Bugünkü qəbul qeydləri" max={doses.length} value={logged} />
                    </div>
                    <ul className="patient-stack" role="list">
                      {doses.map((dose) => (
                        <li key={`${dose.medication.id}-${dose.date}-${dose.time}`}>
                          <DoseCard dose={dose} onLog={(status) => logDose(dose, status)} onUndo={() => logDose(dose, 'undo')} />
                        </li>
                      ))}
                    </ul>
                  </>
                ) : <div className="patient-empty"><p>Bu gün üçün doza planı yoxdur.</p></div>}
              </section>

              <section className="patient-section" aria-labelledby="patient-courses">
                <div className="patient-section-title"><h2 id="patient-courses">Rəqəmsal resept</h2></div>
                <p className="patient-course-note">{state.clinician.name} · <DateLabel value={state.prescription.issuedAt} /></p>
                {state.prescription.medications.length ? (
                  <ul className="patient-stack" role="list">
                    {state.prescription.medications.map((medication) => (
                      <li key={medication.id}><CourseCard medication={medication} today={today} /></li>
                    ))}
                  </ul>
                ) : <div className="patient-empty"><p>Reseptdə dərman qeyd edilməyib.</p></div>}
              </section>
            </>
          )}
        </main>

        <nav className="patient-nav" aria-label="Pasiyent menyusu">
          {tabs.map(({ key, label, to, icon: Icon }) => (
            <Link key={key} to={to} aria-current={key === tab ? 'page' : undefined}>
              <span className="patient-nav-icon"><Icon size={19} strokeWidth={2} aria-hidden="true" /></span>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  )
}

export function PatientPortal() {
  const { demoToken } = useParams()
  if (demoToken === PATIENT_TOKEN) return <PatientWorkspace />
  return (
    <main id="main-content" className="patient-viewport" tabIndex={-1}>
      <NotFound message="Bu demo pasiyenti tapılmadı." backTo={homePath} backLabel="Nümunə pasiyentə keç" />
    </main>
  )
}
