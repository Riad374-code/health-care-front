import { CalendarHeart, Check, ChevronRight, ClipboardList } from 'lucide-react'
import { Link } from 'react-router'
import { screeningDueDate } from '../domain/logic'
import type { PatientState, ScreeningPlan } from '../domain/types'
import { DateLabel } from './care'

const statuses = {
  overdue: { label: 'Vaxtı keçib', tone: 'overdue' },
  today: { label: 'Bu gün', tone: 'today' },
  upcoming: { label: 'Qarşıdadır', tone: 'upcoming' },
  unknown: { label: 'Tarix dəqiqləşdirilir', tone: 'unknown' },
  requested: { label: 'Əlaqə müraciəti qeyd edilib', tone: 'reported' },
  reported: { label: 'Həkim təsdiqi gözlənilir', tone: 'reported' },
  completed: { label: 'Təsdiqlənib', tone: 'verified' },
} as const

type JourneyStep = {
  title: string
  date?: string
  to: string
  status: keyof typeof statuses
  screening?: ScreeningPlan
  action?: string
}

function dateStatus(date: string | undefined, today: string) {
  if (!date) return 'unknown'
  return date < today ? 'overdue' : date === today ? 'today' : 'upcoming'
}

export function patientJourney(state: PatientState, screenings: ScreeningPlan[], today: string, examsPath: string) {
  const steps: JourneyStep[] = []
  for (const plan of screenings) {
    const date = screeningDueDate(plan)
    const requested = state.requests.some((request) => request.screeningId === plan.id && request.status === 'open')
    steps.push({
      title: plan.name, date, to: `${examsPath}#screening-${plan.id}`, screening: plan,
      status: requested ? 'requested' : dateStatus(date, today),
    })
  }
  for (const task of state.tasks) {
    if (task.status === 'cancelled') continue
    steps.push({
      title: task.title, date: task.dueAt, to: `${examsPath}#task-${task.id}`,
      action: task.kind === 'preparation' ? 'Hazırlıq siyahısını aç' : 'Tapşırığa bax',
      status: task.status === 'verified' ? 'completed' : task.status === 'reported_complete' ? 'reported' : dateStatus(task.dueAt, today),
    })
  }
  steps.sort((first, second) => (first.date ?? '9999-12-31').localeCompare(second.date ?? '9999-12-31'))
  const next = steps.find(({ status }) => status === 'overdue' || status === 'today' || status === 'upcoming' || status === 'unknown')
  const lastScreened = screenings[0]
  if (lastScreened?.lastCompletedDate) {
    steps.unshift({
      title: 'Son profilaktik müayinə', date: lastScreened.lastCompletedDate,
      to: `${examsPath}#screening-${lastScreened.id}`, status: 'completed',
    })
  }
  return { steps, next }
}

function StepStatus({ status }: { status: JourneyStep['status'] }) {
  const { label, tone } = statuses[status]
  return <span className={`patient-pill patient-pill--${tone}`}>{label}</span>
}

export function NextAction({ step, onContact }: { step?: JourneyStep; onContact: (plan: ScreeningPlan) => void }) {
  const plan = step?.screening
  return (
    <section className="patient-screening-feature" aria-labelledby="patient-next-action">
      <div className="patient-card-top">
        <p className="patient-feature-label"><CalendarHeart size={17} aria-hidden="true" /> Növbəti addım</p>
        {step && <StepStatus status={step.status} />}
      </div>
      <div className="patient-card-copy">
        <h2 id="patient-next-action">{step?.title ?? 'Gözləyən addım yoxdur'}</h2>
        {step && (step.date
          ? <p>Son tarix · <DateLabel value={step.date} /></p>
          : <p>Tarixi klinika ilə dəqiqləşdirin.</p>)}
      </div>
      {plan ? (
        <button type="button" className="patient-action patient-action--primary" onClick={() => onContact(plan)}>
          Müayinə üçün müraciət et
        </button>
      ) : step && (
        <Link className="patient-action patient-action--primary" to={step.to}>
          {step.action} <ChevronRight size={16} aria-hidden="true" />
        </Link>
      )}
    </section>
  )
}

export function CareJourney({ steps, next }: ReturnType<typeof patientJourney>) {
  return (
    <section className="patient-section" aria-labelledby="patient-journey-title">
      <div className="patient-section-title"><h2 id="patient-journey-title">Müayinə yol xəritəsi</h2></div>
      {steps.length ? (
        <ol className="patient-journey-list" role="list">
          {steps.map((step) => {
            const Icon = step.status === 'completed' ? Check : ClipboardList
            return (
              <li key={`${step.to}-${step.title}`} data-completed={step.status === 'completed' || undefined}>
                <Link to={step.to} aria-current={step === next ? 'step' : undefined} className="patient-journey-link">
                  <span className="patient-journey-marker"><Icon size={15} aria-hidden="true" /></span>
                  <span className="patient-journey-copy">
                    <strong>{step.title}</strong>
                    <DateLabel value={step.date} />
                    <StepStatus status={step.status} />
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </li>
            )
          })}
        </ol>
      ) : <div className="patient-empty"><p>Yol xəritəsində qeyd yoxdur.</p></div>}
    </section>
  )
}
