import { useEffect, useState } from 'react'
import {
  CalendarDays, ChevronRight, LayoutDashboard, Repeat2, RotateCcw, Search, UsersRound,
} from 'lucide-react'
import { Link, Outlet, useLocation, useMatch } from 'react-router'
import { Brand } from '../shared/Brand'
import { formatDate, localDate, screeningDueDate, screeningStatus } from '../domain/logic'
import { useClinicStore } from '../domain/storage'
import type { ClinicState, Patient, ScreeningStatus } from '../domain/types'
import { Avatar, ScreeningBadge, Status, useClinic } from './clinic-ui'
import { clinicOverview, clinicRecordId } from './overview'
import { ClinicOverviewPanels } from './overview-panels'
import './clinic.css'

export { ClinicPatientDetails } from './details'
export { ClinicPrint } from './prescription'

export function ClinicLayout() {
  const store = useClinicStore()
  const { state, storageAvailable, reset } = store
  const [today, setToday] = useState(() => localDate())
  const [resetMessage, setResetMessage] = useState('')
  const location = useLocation()
  const printMatch = useMatch('/clinic/prescriptions/:id/print')
  const detailMatch = useMatch('/clinic/patients/:id')
  const selectedPatient = state.patients.find(({ id }) => id === detailMatch?.params.id)
  const clinician = state.clinicians[0]
  const patientQueue = location.hash === '#patients'
  const outlet = <Outlet context={{ ...store, today }} />

  useEffect(() => {
    const updateDate = () => setToday(localDate())
    window.addEventListener('focus', updateDate)
    document.addEventListener('visibilitychange', updateDate)
    return () => {
      window.removeEventListener('focus', updateDate)
      document.removeEventListener('visibilitychange', updateDate)
    }
  }, [])

  useEffect(() => {
    if (patientQueue && !detailMatch && !printMatch) document.getElementById('patients')?.scrollIntoView()
  }, [patientQueue, location.key, detailMatch, printMatch])

  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0)
    if (detailMatch && location.hash.startsWith('#cl-')) {
      const target = document.getElementById(location.hash.slice(1))
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'center' })
    }
  }, [location.pathname, location.hash, detailMatch])

  if (printMatch) return outlet

  return (
    <div className="cl-shell">
      <aside className="cl-sidebar">
        <Link to="/clinic" className="cl-brand" aria-label="CareLoop klinika icmalı">
          <Brand />
        </Link>
        <p className="cl-nav-label">Klinika paneli</p>
        <nav className="cl-nav" aria-label="Klinika naviqasiyası">
          <Link to="/clinic" className="cl-nav-link" aria-current={!detailMatch && !patientQueue ? 'page' : undefined}>
            <LayoutDashboard size={18} aria-hidden="true" /> İcmal
          </Link>
          <Link to="/clinic#patients" className="cl-nav-link" aria-current={detailMatch || patientQueue ? 'page' : undefined}>
            <UsersRound size={18} aria-hidden="true" /> Pasiyentlər
          </Link>
        </nav>
        <div className="cl-sidebar-footer">
          <Link to="/" className="cl-nav-link cl-switch">
            <Repeat2 size={17} aria-hidden="true" /> Rolu dəyiş
          </Link>
          {clinician && (
            <div className="cl-clinician">
              <Avatar name={clinician.name} />
              <span><strong>{clinician.name}</strong><small>{clinician.specialty}</small></span>
            </div>
          )}
        </div>
      </aside>
      <div className="cl-workspace">
        <header className="cl-topbar">
          <nav className="cl-crumbs" aria-label="Səhifə yolu">
            <Link to="/">İş sahəsi</Link>
            <ChevronRight size={14} aria-hidden="true" />
            {detailMatch ? (
              <>
                <Link to="/clinic">Klinika icmalı</Link>
                <ChevronRight size={14} aria-hidden="true" />
                <span aria-current="page">{selectedPatient?.name ?? 'Pasiyent'}</span>
              </>
            ) : <span aria-current="page">Klinika icmalı</span>}
          </nav>
          <div className="cl-toolgroup">
            <span className="cl-demo-label">Demo · sintetik məlumatlar</span>
            <button
              className="cl-button"
              data-small
              data-quiet
              type="button"
              onClick={() => {
                reset()
                setToday(localDate())
                setResetMessage('Klinikanın demo məlumatları bərpa edildi.')
              }}
            >
              <RotateCcw size={15} aria-hidden="true" /> Demo məlumatlarını sıfırla
            </button>
          </div>
        </header>
        <main className="cl-content" id="main-content" tabIndex={-1}>
          {resetMessage && <p className="cl-feedback" role="status">{resetMessage}</p>}
          {!storageAvailable && <p className="cl-feedback cl-storage" role="status">Brauzer yaddaşı əlçatan deyil. Dəyişikliklər açıq səhifədə saxlanılır.</p>}
          {outlet}
        </main>
      </div>
    </div>
  )
}

const filters = [
  { id: 'all', label: 'Hamısı' },
  { id: 'overdue', label: 'Vaxtı keçib' },
  { id: 'review', label: 'Baxış gözləyir' },
  { id: 'assistance', label: 'Dəstək tələb olunur' },
] as const

type Filter = (typeof filters)[number]['id']

function queueRow(patient: Patient, state: ClinicState, today: string) {
  const isPatient = (item: { patientId: string }) => item.patientId === patient.id
  const plans = state.screenings.filter((plan) => isPatient(plan) && plan.active)
    .map((plan) => ({ title: plan.name, date: screeningDueDate(plan), ownerId: plan.clinicianId, status: screeningStatus(plan, today) }))
  const tasks = state.tasks.filter((task) => isPatient(task) && (task.status === 'pending' || task.status === 'reported_complete'))
  const requests = state.requests.filter((request) => isPatient(request) && request.status === 'open')
  const overduePlans = plans.filter((plan) => plan.status === 'overdue')
  const overdueTasks = tasks.filter((task) => task.status === 'pending' && task.dueAt < today)
  const awaitingReview = tasks.filter((task) => task.status === 'reported_complete')
  const taskItems = tasks.map((task) => ({ title: task.title, date: task.dueAt, ownerId: task.ownerId }))
  const candidates = [...plans, ...taskItems].sort((first, second) => (first.date ?? '9999').localeCompare(second.date ?? '9999'))
  const overdue = overduePlans.length > 0 || overdueTasks.length > 0
  const review = awaitingReview.length > 0
  const assistance = requests.find(({ kind }) => kind === 'assistance')
  const screeningContact = requests.some(({ kind }) => kind === 'screening_contact')
  const next = candidates[0]
  const earliestReported = awaitingReview[0]
  const nextStatus: ScreeningStatus = next?.date ? (next.date === today ? 'today' : 'upcoming') : 'unknown'
  return {
    patient, next, earliestReported, overdue, review, assistance, screeningContact,
    priority: overdue ? 0 : review ? 1 : assistance || screeningContact ? 2 : 3,
    nextStatus,
  }
}

export function ClinicDashboard() {
  const { state, today } = useClinic()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const overview = clinicOverview(state, today)
  const rows = state.patients.map((patient) => queueRow(patient, state, today))
    .sort((first, second) => first.priority - second.priority || (first.next?.date ?? '9999').localeCompare(second.next?.date ?? '9999'))
  const normalizedQuery = query.trim().normalize().toLocaleLowerCase('az')
  const matching = rows.filter(({ patient }) => patient.name.normalize().toLocaleLowerCase('az').includes(normalizedQuery))
  const shown = filter === 'all' ? matching : matching.filter((row) => row[filter])

  return (
    <>
      <header className="cl-page-heading">
        <div>
          <h1>Klinika icmalı</h1>
          <p>Profilaktik müayinələri və diaqnostik izləmələri bir yerdə görün.</p>
        </div>
        <time className="cl-date-chip" dateTime={today}>
          <CalendarDays size={16} aria-hidden="true" /> {formatDate(today)}
        </time>
      </header>

      <ClinicOverviewPanels overview={overview} today={today} />

      <section className="cl-panel" id="patients" aria-labelledby="clinic-queue-heading">
        <header className="cl-panel-heading cl-queue-heading">
          <div>
            <h2 id="clinic-queue-heading">Pasiyent növbəsi</h2>
            <p>Müayinə, həkim baxışı və dəstək tələb edən pasiyentlər.</p>
          </div>
          <search className="cl-patient-search">
            <label htmlFor="clinic-patient-search" className="cl-sr-only">Pasiyent axtar</label>
            <Search size={17} aria-hidden="true" />
            <input id="clinic-patient-search" type="search" placeholder="Pasiyent axtar" value={query}
              onChange={(event) => setQuery(event.target.value)} />
          </search>
        </header>
        <div className="cl-filters cl-table-filters" role="group" aria-label="Pasiyent növbəsi filtrləri">
          {filters.map(({ id, label }) => (
            <button key={id} className="cl-filter" type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {label}<span className="cl-filter-count">{id === 'all' ? matching.length : matching.filter((row) => row[id]).length}</span>
            </button>
          ))}
        </div>
        {shown.length ? (
          <div className="cl-table-wrap" role="region" aria-labelledby="clinic-queue-heading" tabIndex={0}>
            <table className="cl-table" aria-labelledby="clinic-queue-heading">
              <thead>
                <tr>
                  <th scope="col">Pasiyent</th>
                  <th scope="col">Növbəti müayinə</th>
                  <th scope="col">Son tarix</th>
                  <th className="cl-status-column" scope="col">Vəziyyət</th>
                  <th scope="col">Məsul həkim</th>
                  <th scope="col">Əməliyyat</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => {
                  const item = filter === 'review' && row.earliestReported
                    ? { title: row.earliestReported.title, date: row.earliestReported.dueAt, ownerId: row.earliestReported.ownerId }
                    : row.next
                  const clinician = state.clinicians.find(({ id }) => id === (item?.ownerId ?? row.patient.clinicianId))
                  const work = overview.worklist.find((entry) => entry.patientId === row.patient.id
                    && (filter === 'all' || entry.kind === filter
                      || (filter === 'assistance' && row.assistance && entry.id === clinicRecordId('request', row.assistance.id))))
                  const action = work ? { overdue: 'Bax', review: 'Yoxla', requests: 'Cavab ver' }[work.kind] : 'Ətraflı'
                  return (
                    <tr key={row.patient.id}>
                      <th scope="row">
                        <div className="cl-name-cell">
                          <Avatar name={row.patient.name} />
                          <span>{row.patient.name}<span className="cl-row-detail">{row.patient.age} yaş</span></span>
                        </div>
                      </th>
                      <td>{item?.title ?? '—'}</td>
                      <td className="cl-nowrap">{item?.date ? formatDate(item.date) : '—'}</td>
                      <td>
                        <div className="cl-statuses">
                          {row.overdue && <Status tone="attention">Vaxtı keçib</Status>}
                          {row.review && <Status tone="pending">Baxış gözləyir</Status>}
                          {row.assistance && <Status tone="info">Dəstək tələb olunur</Status>}
                          {row.screeningContact && <Status tone="info">Əlaqə müraciəti</Status>}
                          {!row.overdue && !row.review && !row.assistance && !row.screeningContact && <ScreeningBadge status={row.nextStatus} />}
                        </div>
                      </td>
                      <td className="cl-nowrap">{clinician?.name ?? '—'}</td>
                      <td>
                        <Link className="cl-row-link" to={work?.to ?? `/clinic/patients/${row.patient.id}`}
                          aria-label={[action, row.patient.name, work?.title].filter(Boolean).join(' · ')}>
                          {action} <ChevronRight size={14} aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="cl-empty"><strong>Pasiyent tapılmadı</strong><p>Axtarışı və ya seçilmiş filtri dəyişin.</p></div>
        )}
        <footer className="cl-table-footer" role="status">{shown.length} / {state.patients.length} pasiyent göstərilir</footer>
      </section>
    </>
  )
}
