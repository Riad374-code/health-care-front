import {
  CalendarDays,
  CalendarHeart,
  Check,
  CircleCheck,
  ClipboardList,
  HandHeart,
  MessageCircle,
} from 'lucide-react'
import { useId } from 'react'
import { addDays, formatDate, screeningDueDate, screeningStatus } from '../domain/logic'
import type { CareTask, ScreeningPlan } from '../domain/types'

export const taskKinds: Record<CareTask['kind'], string> = {
  screening: 'Profilaktik müayinə',
  preparation: 'Hazırlıq',
  diagnostic: 'Diaqnostika',
  followup: 'Təkrar müayinə',
}

export function DateLabel({ value, empty = 'Qeyd edilməyib' }: { value?: string; empty?: string }) {
  return value ? <time dateTime={value}>{formatDate(value)}</time> : <>{empty}</>
}

function screeningLabel(plan: ScreeningPlan, today: string) {
  const status = screeningStatus(plan, today)
  if (status === 'overdue') return { style: 'overdue', label: 'Vaxtı keçib' }
  if (status === 'today') return { style: 'today', label: 'Bu gün' }
  if (status === 'unknown') return { style: 'unknown', label: 'Tarix göstərilməyib' }
  const due = screeningDueDate(plan)
  return due && due <= addDays(today, 30)
    ? { style: 'soon', label: 'Yaxınlaşır' }
    : { style: 'upcoming', label: 'Gözlənilir' }
}

export function ScreeningCard({
  plan,
  today,
  requested,
  onRequest,
  featured = false,
}: {
  plan: ScreeningPlan
  today: string
  requested: boolean
  onRequest: () => void
  featured?: boolean
}) {
  const status = screeningLabel(plan, today)
  const due = screeningDueDate(plan)
  const Heading = featured ? 'h2' : 'h3'
  const headingId = useId()

  return (
    <article
      className={featured ? 'patient-screening-feature' : 'patient-card'}
      id={`screening-${plan.id}`}
      aria-labelledby={headingId}
      tabIndex={-1}
    >
      <div className="patient-card-top">
        {featured && (
          <p className="patient-feature-label">
            <CalendarHeart size={17} aria-hidden="true" />
            Profilaktik müayinə
          </p>
        )}
        <span className={`patient-pill patient-pill--${status.style}`}>{status.label}</span>
      </div>
      <div className="patient-card-copy">
        <Heading id={headingId}>{plan.name}</Heading>
        <p>Həkiminizin profilaktik müayinə planına əsasən.</p>
      </div>
      <dl className="patient-screening-dates">
        <div>
          <dt>Son müayinə</dt>
          <dd><DateLabel value={plan.lastCompletedDate} /></dd>
        </div>
        <div>
          <dt>Növbəti tarix</dt>
          <dd><DateLabel value={due} empty="Həkimlə dəqiqləşdirin" /></dd>
        </div>
      </dl>
      <button
        type="button"
        className="patient-action patient-action--primary"
        aria-disabled={requested || undefined}
        onClick={() => { if (!requested) onRequest() }}
      >
        {requested ? <Check size={17} aria-hidden="true" /> : <MessageCircle size={17} aria-hidden="true" />}
        {requested ? 'Müraciət qeyd edildi' : 'Müayinə üçün müraciət et'}
      </button>
      {requested && (
        <p className="patient-action-feedback">
          Müraciət yalnız bu brauzerdə demo qeydi kimi saxlanıldı.
        </p>
      )}
    </article>
  )
}

function taskLabel(task: CareTask, today: string) {
  if (task.status === 'reported_complete') return { style: 'reported', label: 'Pasiyent tamamladığını bildirib' }
  if (task.status === 'verified') return { style: 'verified', label: 'Həkim təsdiqləyib' }
  if (task.status === 'cancelled') return { style: 'cancelled', label: 'Ləğv edilib' }
  if (task.dueAt < today) return { style: 'overdue', label: 'Vaxtı keçib' }
  if (task.dueAt === today) return { style: 'today', label: 'Bu gün' }
  return { style: 'upcoming', label: 'Gözlənilir' }
}

export function TaskCard({
  task,
  today,
  helpRequested,
  onReport,
  onHelp,
}: {
  task: CareTask
  today: string
  helpRequested: boolean
  onReport: () => void
  onHelp: () => void
}) {
  const status = taskLabel(task, today)
  const canReport = task.status === 'pending'
  const isReported = task.status === 'reported_complete'
  const headingId = useId()

  return (
    <article className="patient-card patient-task-card" id={`task-${task.id}`} aria-labelledby={headingId} tabIndex={-1}>
      <div className="patient-card-top">
        <span className="patient-task-date">
          <ClipboardList size={14} aria-hidden="true" />
          {taskKinds[task.kind]}
        </span>
        <span className={`patient-pill patient-pill--${status.style}`}>{status.label}</span>
      </div>
      <div className="patient-card-copy">
        <h3 id={headingId}>{task.title}</h3>
        <p className="patient-task-date">
          <CalendarDays size={15} aria-hidden="true" />
          Son tarix <DateLabel value={task.dueAt} />
        </p>
      </div>
      {task.instructions && <p className="patient-instructions">{task.instructions}</p>}
      {(canReport || isReported) && (
        <div className="patient-card-actions">
          <button
            type="button"
            className="patient-action patient-action--primary"
            aria-disabled={isReported || undefined}
            aria-describedby={headingId}
            onClick={() => { if (canReport) onReport() }}
          >
            <Check size={17} aria-hidden="true" />
            {isReported ? 'Yerli qeyd saxlanıldı' : 'Tamamladım'}
          </button>
          <button
            type="button"
            className="patient-action patient-action--secondary"
            aria-disabled={helpRequested || undefined}
            aria-describedby={headingId}
            onClick={() => { if (!helpRequested) onHelp() }}
          >
            <HandHeart size={17} aria-hidden="true" />
            {helpRequested ? 'Dəstək qeydə alındı' : 'Dəstək lazımdır'}
          </button>
        </div>
      )}
      {isReported && (
        <p className="patient-inline-feedback">
          <CircleCheck size={16} aria-hidden="true" />
          Həkim təsdiqi gözlənilir. Tamamlanma yalnız bu demoda qeydə alınıb.
        </p>
      )}
      {helpRequested && (
        <p className="patient-inline-feedback">
          <CircleCheck size={16} aria-hidden="true" />
          Dəstək müraciəti yalnız bu brauzerdə saxlanıldı.
        </p>
      )}
    </article>
  )
}
