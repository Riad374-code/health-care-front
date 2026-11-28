import { Bell, CalendarDays, ClipboardList, Pill, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { Link } from 'react-router'
import { addDays, formatDate, screeningDueDate } from '../domain/logic'
import type { DoseInstance, PatientState } from '../domain/types'

type Reminder = {
  id: string
  kind: 'screening' | 'task' | 'dose'
  title: string
  details: string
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
    const status = due < today ? 'Vaxtı keçib' : due === today ? 'Bu gün' : 'Yaxınlaşır'
    reminders.push({
      id: plan.id,
      kind: 'screening',
      title: plan.name,
      details: `${status} · ${formatDate(due)}`,
      to: `${examsPath}#screening-${plan.id}`,
    })
  }

  for (const task of state.tasks) {
    if (task.status !== 'pending' || task.dueAt > taskLimit) continue
    reminders.push({
      id: task.id,
      kind: 'task',
      title: task.title,
      details: `${task.dueAt < today ? 'Vaxtı keçib' : 'Son tarix'} · ${formatDate(task.dueAt)}`,
      to: `${examsPath}#task-${task.id}`,
    })
  }

  for (const dose of doses) {
    if (dose.status === 'taken' || dose.status === 'missed') continue
    reminders.push({
      id: `${dose.medication.id}-${dose.date}-${dose.time}`,
      kind: 'dose',
      title: dose.medication.name,
      details: `Bugünkü qəbul · ${dose.time}`,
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
        <div className="patient-inbox-content">
          <div className="patient-inbox-heading">
            <div>
              <h2 id={heading}>Xatırlatmalar</h2>
              <p>Xatırlatmalar bu demo portalında göstərilir.</p>
            </div>
            <button
              type="button"
              className="patient-header-icon"
              aria-label="Xatırlatmaları bağla"
              onClick={() => dialog.current?.close()}
            >
              <X size={21} aria-hidden="true" />
            </button>
          </div>
          {reminders.length ? (
            <ul className="patient-stack" role="list">
              {reminders.map(({ id, kind, title, details, to }) => {
                const Icon = icons[kind]
                return (
                  <li key={`${kind}-${id}`}>
                    <Link to={to} className="patient-task-link" onClick={() => dialog.current?.close()}>
                      <span className="patient-task-calendar"><Icon size={20} aria-hidden="true" /></span>
                      <span className="patient-task-link-copy">
                        <strong>{title}</strong>
                        <small>{details}</small>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="patient-empty"><p>Hazırda xatırlatma yoxdur.</p></div>
          )}
        </div>
      </dialog>
    </>
  )
}
