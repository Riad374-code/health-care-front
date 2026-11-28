import { CalendarDays, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { formatDate } from '../domain/logic'
import { Panel, useClinic } from './clinic-ui'
import { clinicOverview } from './overview'

export function ClinicSchedule() {
  const { state, today } = useClinic()
  const { upcoming, end } = clinicOverview(state, today)
  const days = new Map<string, typeof upcoming>()
  for (const item of upcoming) {
    const day = days.get(item.date)
    if (day) day.push(item)
    else days.set(item.date, [item])
  }

  return (
    <>
      <header className="cl-page-heading">
        <div>
          <h1>Təqvim</h1>
          <p>Planlaşdırılmış müayinələr və tapşırıqların son tarixləri.</p>
        </div>
      </header>

      <Panel title="Növbəti 7 gün" description={`${formatDate(today)} – ${formatDate(end)}`}
        action={<CalendarDays className="cl-agenda-icon" size={20} aria-hidden="true" />}>
        {days.size ? (
          <div className="cl-schedule">
            {[...days].map(([date, items]) => (
              <section className="cl-schedule-day" key={date} aria-labelledby={`schedule-${date}`}>
                <h3 id={`schedule-${date}`}>
                  <time className="cl-agenda-date" dateTime={date}>
                    {date === today ? 'Bu gün' : formatDate(date)}
                  </time>
                </h3>
                <ul className="cl-agenda">
                  {items.map((item) => (
                    <li key={item.id}>
                      <Link to={item.to} className="cl-agenda-link">
                        <span className="cl-work-copy"><strong>{item.title}</strong><span>{item.patientName}</span></span>
                        <ChevronRight size={14} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : <p className="cl-empty">Bu tarixlər üçün müayinə və ya tapşırıq yoxdur.</p>}
      </Panel>
    </>
  )
}
