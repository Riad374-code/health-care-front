import { CalendarDays, CalendarX2, ChevronRight, ClipboardCheck, LifeBuoy, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { formatDate } from '../domain/logic'
import { Panel, Status } from './clinic-ui'
import type { clinicOverview, WorkFilter } from './overview'

const filters = [
  { id: 'all', label: 'Prioritetli işlər', icon: ListChecks },
  { id: 'overdue', label: 'Vaxtı keçmiş müayinələr', icon: CalendarX2 },
  { id: 'review', label: 'Yoxlanacaq tamamlanmalar', icon: ClipboardCheck },
  { id: 'requests', label: 'Açıq pasiyent müraciətləri', icon: LifeBuoy },
] as const

const workStatus = {
  overdue: { label: 'Vaxtı keçib', tone: 'attention' },
  review: { label: 'Baxış gözləyir', tone: 'pending' },
  requests: { label: 'Açıq müraciət', tone: 'info' },
} as const
const previewSize = 5

export function ClinicOverviewPanels({ overview, today }: { overview: ReturnType<typeof clinicOverview>; today: string }) {
  const { worklist, upcoming, end } = overview
  const [filter, setFilter] = useState<WorkFilter>('all')
  const [expanded, setExpanded] = useState(false)
  const filtered = filter === 'all' ? worklist : worklist.filter(({ kind }) => kind === filter)

  return (
    <>
      <div className="cl-kpis" role="group" aria-label="Prioritetli iş filtrləri">
        {filters.map(({ id, label, icon: Icon }) => {
          const count = id === 'all' ? worklist.length : worklist.filter(({ kind }) => kind === id).length
          return (
            <button
              className="cl-kpi"
              type="button"
              key={id}
              aria-pressed={filter === id}
              aria-controls="clinic-worklist"
              onClick={() => { setExpanded(false); setFilter(id) }}
            >
              <span className="cl-kpi-icon" data-overdue={id === 'overdue' && count > 0 || undefined}>
                <Icon size={19} aria-hidden="true" />
              </span>
              <strong className="cl-kpi-count">{count}</strong>
              <span className="cl-kpi-label">{label}</span>
            </button>
          )
        })}
      </div>

      <div className="cl-overview-grid">
        <Panel title="İş siyahısı" description="Klinikanın diqqətini tələb edən qeydlər">
          <div id="clinic-worklist">
            <p className="cl-sr-only" role="status">{filtered.length} iş göstərilir</p>
            {filtered.length ? (
              <ul id="clinic-work-items" className="cl-work-items">
                {(expanded ? filtered : filtered.slice(0, previewSize)).map((item) => (
                  <li key={item.id} className="cl-work-item">
                    <div className="cl-work-copy">
                      <strong>{item.patientName}</strong>
                      <span>{item.title} · <time dateTime={item.date}>{formatDate(item.date)}</time></span>
                    </div>
                    <Status tone={workStatus[item.kind].tone}>{workStatus[item.kind].label}</Status>
                    <Link className="cl-row-link" to={item.to} aria-label={`${item.action} · ${item.patientName} · ${item.title}`}>
                      {item.action} <ChevronRight size={14} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="cl-empty">Bu filtr üzrə görüləcək iş yoxdur.</p>}
            {filtered.length > previewSize && (
              <div className="cl-work-footer">
                <button className="cl-button" data-small data-quiet type="button" aria-expanded={expanded} aria-controls="clinic-work-items"
                  onClick={() => setExpanded(!expanded)}>
                  {expanded ? 'Daha az göstər' : `Bütün işləri göstər (${filtered.length})`}
                </button>
              </div>
            )}
          </div>
        </Panel>

        <Panel title="Növbəti 7 gün" description={`${formatDate(today)} – ${formatDate(end)}`}
          action={<CalendarDays className="cl-agenda-icon" size={20} aria-hidden="true" />}>
          {upcoming.length ? (
            <ul className="cl-agenda">
              {upcoming.map((item) => (
                <li key={item.id}>
                  <Link to={item.to} className="cl-agenda-link">
                    <time className="cl-agenda-date" dateTime={item.date}>
                      {item.date === today ? 'Bu gün' : formatDate(item.date)}
                    </time>
                    <span className="cl-work-copy"><strong>{item.title}</strong><span>{item.patientName}</span></span>
                    <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="cl-empty">Bu tarixlər üçün müayinə və ya tapşırıq yoxdur.</p>}
        </Panel>
      </div>
    </>
  )
}
