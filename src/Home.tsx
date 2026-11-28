import { CalendarCheck2, ClipboardList, HeartPulse, Monitor, Smartphone } from 'lucide-react'
import { Link } from 'react-router'
import { PATIENT_TOKEN } from './domain/seed'
import { Brand } from './shared/Brand'
import { DemoNotice } from './shared/DemoNotice'

export function Home() {
  return (
    <div className="role-page">
      <header className="role-header">
        <Brand />
        <DemoNotice />
      </header>
      <main id="main-content" tabIndex={-1} className="role-main">
        <div className="role-intro">
          <span className="role-category">Erkən diaqnoz</span>
          <h1>Demo interfeysini seçin</h1>
          <p>Aysel Məmmədovanın profilaktik müayinədən təkrar müayinəyə qədər yolunu izləyin.</p>
        </div>
        <div className="role-options">
          <Link className="role-card role-card-clinic" to="/clinic">
            <Monitor className="role-card-watermark" aria-hidden="true" />
            <span className="role-card-icon"><Monitor size={24} aria-hidden="true" /></span>
            <h2>Klinika paneli</h2>
            <p>Gecikən müayinələrə baxın, diaqnostik tapşırıqlar təyin edin və nümunə resept hazırlayın.</p>
            <span className="role-open">Paneli aç</span>
          </Link>
          <Link className="role-card role-card-patient" to={`/patient/${PATIENT_TOKEN}`}>
            <Smartphone className="role-card-watermark" aria-hidden="true" />
            <span className="role-card-icon"><Smartphone size={24} aria-hidden="true" /></span>
            <h2>Pasiyent portalı</h2>
            <p>Müayinə tarixlərini və hazırlıq təlimatlarını görün, dərman qəbulunu qeyd edin.</p>
            <span className="role-open">Portalı aç</span>
          </Link>
        </div>
        <ul className="role-journey" aria-label="Demo mərhələləri">
          <li><CalendarCheck2 size={17} aria-hidden="true" /> Profilaktik müayinə</li>
          <li><ClipboardList size={17} aria-hidden="true" /> Diaqnostik izləmə</li>
          <li><HeartPulse size={17} aria-hidden="true" /> Rəqəmsal resept</li>
        </ul>
      </main>
    </div>
  )
}
