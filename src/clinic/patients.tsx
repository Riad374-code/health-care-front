import { useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'
import { Link } from 'react-router'
import { formatDate, screeningDueDate, screeningStatus } from '../domain/logic'
import type { ClinicState, Patient, ScreeningStatus } from '../domain/types'
import { Avatar, ScreeningBadge, Status, useClinic } from './clinic-ui'
import { clinicOverview, clinicRecordId } from './overview'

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

export function ClinicPatients() {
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
          <h1>Pasiyentlər</h1>
          <p>Pasiyentləri axtarın və müayinə qeydlərinə keçin.</p>
        </div>
      </header>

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
