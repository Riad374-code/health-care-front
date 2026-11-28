import { useEffect, useRef, useState } from 'react'
import {
  CalendarDays, ChevronRight, LayoutDashboard, Repeat2, RotateCcw, UsersRound,
} from 'lucide-react'
import { Link, NavLink, Navigate, Outlet, useLocation, useMatch } from 'react-router'
import { Brand } from '../shared/Brand'
import { formatDate, localDate } from '../domain/logic'
import { useClinicStore } from '../domain/storage'
import { Avatar, useClinic } from './clinic-ui'
import { clinicOverview } from './overview'
import { ClinicOverviewPanels } from './overview-panels'
import './clinic.css'

export { ClinicPatientDetails } from './details'
export { ClinicPatients } from './patients'
export { ClinicSchedule } from './schedule'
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
  const patientList = useMatch('/clinic/patients')
  const schedule = useMatch('/clinic/schedule')
  const previousPath = useRef(location.pathname)
  const currentTitle = schedule ? 'Təqvim' : patientList ? 'Pasiyentlər' : 'Klinika icmalı'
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
    const pathChanged = previousPath.current !== location.pathname
    previousPath.current = location.pathname

    if (detailMatch && location.hash.startsWith('#cl-')) {
      const target = document.getElementById(location.hash.slice(1))
      if (target) {
        target.focus({ preventScroll: true })
        target.scrollIntoView({ block: 'center' })
        return
      }
    }

    if (pathChanged) document.getElementById('main-content')?.focus({ preventScroll: true })
    if (pathChanged || !location.hash) window.scrollTo(0, 0)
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
          <NavLink to="/clinic" end className="cl-nav-link">
            <LayoutDashboard size={18} aria-hidden="true" /> İcmal
          </NavLink>
          <NavLink to="/clinic/schedule" className="cl-nav-link">
            <CalendarDays size={18} aria-hidden="true" /> Təqvim
          </NavLink>
          <NavLink to="/clinic/patients" end className="cl-nav-link" data-current={detailMatch ? true : undefined}>
            <UsersRound size={18} aria-hidden="true" /> Pasiyentlər
          </NavLink>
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
                <Link to="/clinic/patients">Pasiyentlər</Link>
                <ChevronRight size={14} aria-hidden="true" />
                <span aria-current="page">{selectedPatient?.name ?? 'Pasiyent'}</span>
              </>
            ) : <span aria-current="page">{currentTitle}</span>}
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

export function ClinicDashboard() {
  const { state, today } = useClinic()
  const { hash } = useLocation()

  if (hash === '#patients') return <Navigate to="/clinic/patients" replace />

  return (
    <>
      <header className="cl-page-heading">
        <div>
          <h1>Klinika icmalı</h1>
          <p>Vaxtı keçmiş müayinələrə, tamamlanmalara və müraciətlərə baxın.</p>
        </div>
        <time className="cl-date-chip" dateTime={today}>
          <CalendarDays size={16} aria-hidden="true" /> {formatDate(today)}
        </time>
      </header>
      <ClinicOverviewPanels worklist={clinicOverview(state, today).worklist} />
    </>
  )
}
