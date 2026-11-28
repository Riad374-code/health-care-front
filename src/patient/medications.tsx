import { Check, Clock3, Info, Pill, RotateCcw } from 'lucide-react'
import { useId, useRef } from 'react'
import type { MouseEvent } from 'react'
import { courseDay, courseEnd } from '../domain/logic'
import type { DoseInstance, DoseLog, MedicationOrder } from '../domain/types'
import { DateLabel } from './care'

const statuses: Record<DoseInstance['status'], string> = {
  upcoming: 'Gözlənilir',
  pending: 'İndi',
  overdue: 'Qeyd gözlənilir',
  taken: 'Qəbul edilib',
  missed: 'Buraxılıb',
}

const amount = new Intl.NumberFormat('az-Latn-AZ', { maximumFractionDigits: 20 })

export function doseAmount(medication: MedicationOrder) {
  return `${amount.format(medication.doseAmount)} ${medication.doseUnit}`
}

export function DoseCard({
  dose,
  onLog,
  onUndo,
}: {
  dose: DoseInstance
  onLog: (status: DoseLog['status']) => void
  onUndo: () => void
}) {
  const titleId = useId()
  const timeId = useId()
  const card = useRef<HTMLElement>(null)
  const canLog = dose.status === 'pending' || dose.status === 'overdue'
  const canUndo = dose.status === 'taken' || dose.status === 'missed'

  function handleAction(event: MouseEvent<HTMLButtonElement>, action: () => void) {
    if (event.detail === 0) card.current?.focus({ preventScroll: true })
    action()
  }

  return (
    <article
      id={`dose-${dose.medication.id}-${dose.date}-${dose.time}`}
      className="patient-dose-card"
      aria-labelledby={titleId}
      tabIndex={-1}
      ref={card}
    >
      <div className="patient-card-top">
        <span id={timeId} className="patient-dose-time">
          <Clock3 size={15} aria-hidden="true" />
          <time dateTime={dose.time}>{dose.time}</time>
        </span>
        <span className={`patient-pill patient-pill--${dose.status}`}>{statuses[dose.status]}</span>
      </div>
      <div className="patient-card-copy">
        <h3 id={titleId}>{dose.medication.name}</h3>
        <p className="patient-dose-summary">{doseAmount(dose.medication)}</p>
      </div>
      {canLog && (
        <div className="patient-card-actions">
          <button type="button" className="patient-action patient-action--primary" onClick={(event) => handleAction(event, () => onLog('taken'))} aria-describedby={`${titleId} ${timeId}`}>
            <Check size={17} aria-hidden="true" /> Qəbul etdim
          </button>
          <button type="button" className="patient-action patient-action--secondary" onClick={(event) => handleAction(event, () => onLog('missed'))} aria-describedby={`${titleId} ${timeId}`}>
            Buraxdım
          </button>
        </div>
      )}
      {canUndo && (
        <div className="patient-card-actions">
          <button type="button" className="patient-action patient-action--secondary" onClick={(event) => handleAction(event, onUndo)} aria-describedby={`${titleId} ${timeId}`}>
            <RotateCcw size={15} aria-hidden="true" /> Qeydi geri al
          </button>
        </div>
      )}
      {dose.status === 'missed' && (
        <div className="patient-alert">
          <Info size={16} aria-hidden="true" />
          <p>Həkiminizin təlimatına əməl edin və ya klinika ilə əlaqə saxlayın.</p>
        </div>
      )}
    </article>
  )
}

export function CourseCard({ medication, today }: { medication: MedicationOrder; today: string }) {
  const day = courseDay(medication, today)
  const end = courseEnd(medication)
  const status = day !== null ? `${day} / ${medication.durationDays} gün` : end && end < today ? 'Kurs bitib' : 'Başlanğıc gözlənilir'

  return (
    <article className="patient-course-card">
      <div className="patient-card-top">
        <div className="patient-card-title">
          <span className="patient-med-mark"><Pill size={20} aria-hidden="true" /></span>
          <div className="patient-card-copy">
            <h3>{medication.name}</h3>
            <p className="patient-dose-summary">{doseAmount(medication)} · {medication.durationDays} gün</p>
          </div>
        </div>
        <span className={`patient-pill patient-pill--${day !== null ? 'soon' : 'upcoming'}`}>{status}</span>
      </div>
      <dl className="patient-course-details">
        <div>
          <dt>Başlanğıc</dt>
          <dd><DateLabel value={medication.startDate} /></dd>
        </div>
        <div>
          <dt>Bitmə</dt>
          <dd><DateLabel value={end} /></dd>
        </div>
        <div>
          <dt>Qəbul saatları</dt>
          <dd>{[...medication.times].sort().join(', ')}</dd>
        </div>
        {medication.route && <div><dt>Qəbul yolu</dt><dd>{medication.route}</dd></div>}
      </dl>
      {medication.instructions && <p className="patient-course-note">{medication.instructions}</p>}
    </article>
  )
}
