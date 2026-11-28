import { Bell, CalendarDays, ChevronRight, ClipboardList, Pill, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { Link } from 'react-router'
import { addDays, formatDate, screeningDueDate } from '../domain/logic'
import type { DoseInstance, PatientState } from '../domain/types'

type Reminder = {
  id: string
  kind: 'screening' | 'task' | 'dose'
  title: string
  due: string
  overdue?: boolean
  to: string
}

const icons = { screening: CalendarDays, task: ClipboardList, dose: Pill }

function getReminders(state: PatientState, doses: DoseInstance[], today: string, examsPath: string, prescriptionPath: string) {
  const screeningLimit = addDays(today, 30)
  const taskLimit = addDays(today, 14)
  const reminders: Reminder[] = []

  for (const plan of state.screenings) {
    const due = screeningDueDate(plan)
    if (!due || due > screeningLimit) continue
    reminders.push({
      id: plan.id,
      kind: 'screening',
      title: plan.name,
      due,
      overdue: due < today,
      to: `${examsPath}#screening-${plan.id}`,
    })
  }

  for (const task of state.tasks) {
    if (task.status !== 'pending' || task.dueAt > taskLimit) continue
    reminders.push({
      id: task.id,
      kind: 'task',
      title: task.title,
      due: task.dueAt,
      overdue: task.dueAt < today,
      to: `${examsPath}#task-${task.id}`,
    })
  }

  for (const dose of doses) {
    if (dose.status === 'taken' || dose.status === 'missed') continue
    reminders.push({
      id: `${dose.medication.id}-${dose.date}-${dose.time}`,
      kind: 'dose',
      title: dose.medication.name,
      due: dose.time,
      to: `${prescriptionPath}#dose-${dose.medication.id}-${dose.date}-${dose.time}`,
    })
  }

  return reminders
}

export function Reminders({
  state,
  doses,
  today,
  examsPath,
  prescriptionPath,
}: {
  state: PatientState
  doses: DoseInstance[]
  today: string
  examsPath: string
  prescriptionPath: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const reminders = getReminders(state, doses, today, examsPath, prescriptionPath)
  const groups = [
    {
      id: `${heading}-exams`,
      title: 'Müayinələr',
      items: reminders.filter(({ kind }) => kind !== 'dose').sort((a, b) => a.due.localeCompare(b.due)),
    },
    {
      id: `${heading}-medications`,
      title: 'Dərmanlar',
      items: reminders.filter(({ kind }) => kind === 'dose'),
    },
  ]

  return (
    <>
      <button
        type="button"
        className="patient-header-icon"
        aria-label="Xatırlatmalar"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Bell size={20} aria-hidden="true" />
        {reminders.length > 0 && <span className="patient-reminder-count" aria-hidden="true">{reminders.length}</span>}
      </button>

      <dialog ref={dialog} className="patient-inbox" aria-labelledby={heading}>
        <header className="patient-inbox-heading">
          <div>
            <h2 id={heading}>Xatırlatmalar</h2>
            <p>Xatırlatmalar bu demo portalında göstərilir.</p>
          </div>
          <button
            type="button"
            className="patient-header-icon patient-inbox-close"
            aria-label="Xatırlatmaları bağla"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <div className="patient-inbox-content">
          {reminders.length ? (
            groups.filter(({ items }) => items.length).map(({ id, title, items }) => (
              <section className="patient-inbox-group" key={id} aria-labelledby={id}>
                <h3 id={id}>{title}</h3>
                <ul className="patient-inbox-list" role="list">
                  {items.map(({ id, kind, title, due, overdue, to }) => {
                    const Icon = icons[kind]
                    return (
                      <li key={`${kind}-${id}`}>
                        <Link to={to} className="patient-inbox-row" onClick={() => dialog.current?.close()}>
                          <Icon size={17} className="patient-inbox-icon" aria-hidden="true" />
                          <span className="patient-inbox-item">
                            <strong>{title}</strong>
                            <time dateTime={due}>{kind === 'dose' ? due : formatDate(due)}</time>
                          </span>
                          {overdue && <span className="patient-inbox-overdue">Vaxtı keçib</span>}
                          <ChevronRight size={15} className="patient-inbox-chevron" aria-hidden="true" />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))
          ) : (
            <p className="patient-inbox-empty">Hazırda xatırlatma yoxdur.</p>
          )}
        </div>
      </dialog>
    </>
  )
}
