import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes, matchPath, useLocation } from 'react-router'
import '@fontsource-variable/inter'
import './styles.css'
import { ClinicDashboard, ClinicLayout, ClinicPatientDetails, ClinicPatients, ClinicPrint, ClinicSchedule } from './clinic'
import { PatientPortal } from './patient'
import { Home } from './Home'
import { NotFound } from './shared/DemoNotice'

const routeTitles = [
  ['/clinic/prescriptions/:id/print', 'Rəqəmsal resept'],
  ['/clinic/patients/:id', 'Pasiyent məlumatları'],
  ['/clinic/patients', 'Pasiyentlər'],
  ['/clinic/schedule', 'Təqvim'],
  ['/clinic', 'Klinika paneli'],
  ['/patient/:demoToken/prescription', 'Nümunə resept'],
  ['/patient/:demoToken', 'Pasiyent portalı'],
  ['/', 'Erkən diaqnoz demosu'],
]

function RouteTitle() {
  const { pathname } = useLocation()

  useEffect(() => {
    const title = routeTitles.find(([path]) => matchPath(path, pathname))?.[1] ?? 'Səhifə tapılmadı'
    document.title = `${title} | CareLoop`
  }, [pathname])

  return null
}

function App() {
  return (
    <BrowserRouter>
      <RouteTitle />
      <a className="skip-link" href="#main-content">Əsas məzmuna keç</a>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/clinic" element={<ClinicLayout />}>
          <Route index element={<ClinicDashboard />} />
          <Route path="schedule" element={<ClinicSchedule />} />
          <Route path="patients" element={<ClinicPatients />} />
          <Route path="patients/:id" element={<ClinicPatientDetails />} />
          <Route path="prescriptions/:id/print" element={<ClinicPrint />} />
        </Route>
        <Route path="/patient/:demoToken/prescription?" element={<PatientPortal />} />
        <Route path="*" element={<main id="main-content" tabIndex={-1}><NotFound /></main>} />
      </Routes>
    </BrowserRouter>
  )
}

const root = document.getElementById('root')

if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
