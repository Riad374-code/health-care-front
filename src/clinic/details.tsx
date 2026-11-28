import { useRef, useState, type FormEvent } from 'react'
import {
  CalendarDays, CircleCheck, History, MessageCircle, Pencil, Plus,
} from 'lucide-react'
import { Link, useParams } from 'react-router'
import { formatDate, formatTimestamp, isCalendarDate, newId, screeningDueDate, screeningStatus } from '../domain/logic'
import { callbackWindows } from '../domain/types'
import type { AssistanceRequest, CareTask, Clinician, ClinicState, ScreeningPlan } from '../domain/types'
import { Avatar, ClinicDialog, Panel, ScreeningBadge, Status, TaskBadge, useClinic } from './clinic-ui'
import { clinicRecordId } from './overview'
import { ClinicPrescriptionSection, PrescriptionForm } from './prescription'

type Dialog = { kind: 'task'; taskKind: 'diagnostic' | 'followup' }
  | { kind: 'screening'; plan: ScreeningPlan }
  | { kind: 'verify' | 'clarify'; task: CareTask }
  | { kind: 'request'; request: AssistanceRequest }
  | { kind: 'prescription' }

function formValue(data: FormData, name: string) {
  return String(data.get(name) ?? '').trim()
}

function addEvent(state: ClinicState, patientId: string, title: string, description?: string): ClinicState {
  return {
    ...state,
    events: [
      { id: newId('event'), patientId, title, description, occurredAt: new Date().toISOString() },
      ...state.events,
    ],
  }
}

export function ClinicPatientDetails() {
  const { id } = useParams()
  const { state, setState, today } = useClinic()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [feedback, setFeedback] = useState('')
  const patient = state.patients.find((record) => record.id === id)

  if (!patient) {
    return (
      <div className="cl-panel cl-empty">
        <h1>Pasiyent tapılmadı</h1>
        <p>Bu identifikator üzrə klinika qeydi yoxdur.</p>
        <Link className="cl-link cl-below" to="/clinic/patients">Pasiyent növbəsinə qayıt</Link>
      </div>
    )
  }

  const clinician = state.clinicians.find(({ id }) => id === patient.clinicianId)
  const patientRecords = (record: { patientId: string }) => record.patientId === patient.id
  const screenings = state.screenings.filter((plan) => patientRecords(plan) && plan.active)
  const tasks = state.tasks.filter(patientRecords).sort((first, second) => {
    const priority = { reported_complete: 0, pending: 1, verified: 2, cancelled: 3 }
    return priority[first.status] - priority[second.status] || first.dueAt.localeCompare(second.dueAt)
  })
  const requests = state.requests.filter(patientRecords)
    .sort((first, second) => (first.status === second.status ? second.createdAt.localeCompare(first.createdAt) : first.status === 'open' ? -1 : 1))
  const events = state.events.filter(patientRecords).sort((first, second) => second.occurredAt.localeCompare(first.occurredAt))
  const prescriptions = state.prescriptions.filter(patientRecords)
  const activePrescription = prescriptions.find(({ status }) => status === 'active')

  function done(message: string) {
    setDialog(null)
    setFeedback(message)
  }

  return (
    <>
      <Link to="/clinic/patients" className="cl-back">Pasiyent növbəsinə qayıt</Link>
      <header className="cl-page-heading">
        <div className="cl-patient-heading">
          <Avatar name={patient.name} />
          <div>
            <h1>{patient.name}</h1>
            <p>{patient.age} yaş{clinician && ` · ${clinician.name}`}</p>
          </div>
        </div>
        <button type="button" className="cl-button" data-primary onClick={() => setDialog({ kind: 'task', taskKind: 'diagnostic' })}>
          <Plus size={17} aria-hidden="true" /> Müayinə əlavə et
        </button>
      </header>

      {feedback && <p className="cl-feedback" role="status">{feedback}</p>}
      <div className="cl-detail-grid">
        <div className="cl-detail-column">
          <Panel title="Profilaktik müayinələr">
            {screenings.length === 0 ? <div className="cl-empty">Aktiv profilaktik plan yoxdur.</div> : (
              <ul className="cl-inner-list">
                {screenings.map((plan) => {
                  const due = screeningDueDate(plan)
                  return (
                    <li className="cl-item" key={plan.id} id={clinicRecordId('screening', plan.id)} tabIndex={-1}>
                      <div className="cl-item-top"><h3>{plan.name}</h3><ScreeningBadge status={screeningStatus(plan, today)} /></div>
                      <div className="cl-meta">{plan.source}</div>
                      <dl className="cl-data-pair">
                        <div><dt>Son təsdiqlənmiş müayinə</dt><dd>{plan.lastCompletedDate ? formatDate(plan.lastCompletedDate) : 'Qeyd edilməyib'}</dd></div>
                        <div><dt>Növbəti tarix</dt><dd>{due ? formatDate(due) : 'Həkimlə dəqiqləşdirin'}</dd></div>
                      </dl>
                      <div className="cl-actions">
                        <button type="button" className="cl-button" data-small onClick={() => setDialog({ kind: 'screening', plan })}
                          aria-label={`${plan.name} · Planı yenilə`}>
                          <Pencil size={14} aria-hidden="true" /> Planı yenilə
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Diaqnostika" action={(
            <button type="button" className="cl-button" data-small onClick={() => setDialog({ kind: 'task', taskKind: 'followup' })}>
              <Plus size={15} aria-hidden="true" /> Təkrar müayinə əlavə et
            </button>
          )}>
            {tasks.length === 0 ? <div className="cl-empty">Müayinə və ya təkrar müayinə təyin edilməyib.</div> : (
              <ul className="cl-inner-list">
                {tasks.map((task) => {
                  const owner = state.clinicians.find(({ id }) => id === task.ownerId)
                  return (
                    <li className="cl-item" key={task.id} id={clinicRecordId('task', task.id)} tabIndex={-1}>
                      <div className="cl-item-top"><h3>{task.title}</h3><TaskBadge task={task} today={today} /></div>
                      <div className="cl-meta">
                        <span><CalendarDays size={13} aria-hidden="true" /> Son tarix {formatDate(task.dueAt)}</span>
                        {owner && <span>{owner.name}</span>}
                      </div>
                      <p>{task.instructions}</p>
                      {task.reportedAt && (
                        <div className="cl-meta">Pasiyentin bildirişi {formatTimestamp(task.reportedAt)}</div>
                      )}
                      {task.reviewNote && (
                        <div className="cl-alert-message"><strong>{task.status === 'verified' ? 'Həkim qeydi' : 'Dəqiqləşdirmə qeydi'}</strong><p>{task.reviewNote}</p></div>
                      )}
                      {task.status === 'reported_complete' && (
                        <div className="cl-actions">
                          <button className="cl-button" data-small data-primary type="button" onClick={() => setDialog({ kind: 'verify', task })}>
                            <CircleCheck size={15} aria-hidden="true" /> Tamamlanmanı təsdiqlə
                          </button>
                          <button className="cl-button" data-small type="button" onClick={() => setDialog({ kind: 'clarify', task })}>
                            Dəqiqləşdirməyə qaytar
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Son hadisələr">
            {events.length === 0 ? <div className="cl-empty">Hadisə qeydə alınmayıb.</div> : (
              <ol className="cl-history">
                {events.slice(0, 8).map((event) => (
                  <li key={event.id}>
                    <History className="cl-history-icon" size={16} aria-hidden="true" />
                    <div>
                      <strong className="cl-history-label">{event.title}</strong>
                      <time className="cl-history-date" dateTime={event.occurredAt}>{formatTimestamp(event.occurredAt)}</time>
                      {event.description && <span className="cl-history-date">{event.description}</span>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="cl-detail-column">
          <Panel title="Rəqəmsal resept" action={(
            <button type="button" className="cl-button" data-small onClick={() => setDialog({ kind: 'prescription' })}>
              {activePrescription ? <Pencil size={14} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
              {activePrescription ? 'Yeni versiya' : 'Resept yarat'}
            </button>
          )}>
            <ClinicPrescriptionSection prescriptions={prescriptions} adherence={state.adherence} />
          </Panel>

          <Panel title="Dəstək müraciətləri">
            {requests.length === 0 ? <div className="cl-empty">Dəstək müraciəti yoxdur.</div> : (
              <ul className="cl-inner-list">
                {requests.map((request) => (
                  <li className="cl-item" key={request.id} id={clinicRecordId('request', request.id)} tabIndex={-1}>
                    <div className="cl-item-top">
                      <h3>{request.kind === 'screening_contact' ? 'Müayinə üçün əlaqə' : 'Müayinə dəstəyi'}</h3>
                      <Status tone={request.status === 'open' ? 'pending' : 'success'}>{request.status === 'open' ? 'Açıq' : 'Bağlanıb'}</Status>
                    </div>
                    <time className="cl-meta" dateTime={request.createdAt}>{formatTimestamp(request.createdAt)} · Əvvəlcədən yüklənmiş demo sorğu</time>
                    <p>{request.message}</p>
                    {request.callbackWindow && (
                      <div className="cl-meta">
                        Uyğun əlaqə vaxtı · {callbackWindows.find(({ value }) => value === request.callbackWindow)?.label}
                      </div>
                    )}
                    {request.response && <div className="cl-alert-message"><strong>Klinika cavabı</strong><p>{request.response}</p></div>}
                    {request.status === 'open' && (
                      <div className="cl-actions">
                        <button type="button" className="cl-button" data-small onClick={() => setDialog({ kind: 'request', request })}>
                          <MessageCircle size={14} aria-hidden="true" /> Cavabı qeyd et
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      {dialog?.kind === 'task' && (
        <ClinicDialog title={dialog.taskKind === 'followup' ? 'Təkrar müayinə təyin et' : 'Müayinə təyin et'} onClose={() => setDialog(null)}>
          <TaskForm
            clinicians={state.clinicians}
            defaultOwner={patient.clinicianId}
            tasks={tasks}
            kind={dialog.taskKind}
            submit={(task) => {
              const item: CareTask = { ...task, id: newId('task'), patientId: patient.id, kind: dialog.taskKind, status: 'pending' }
              setState((current) => addEvent({ ...current, tasks: [...current.tasks, item] }, patient.id, 'Müayinə təyin edildi', item.title))
              done('Müayinə klinikanın demo məlumatlarında saxlanıldı.')
            }}
          />
        </ClinicDialog>
      )}

      {dialog?.kind === 'screening' && (
        <ClinicDialog title="Profilaktik planı yenilə" onClose={() => setDialog(null)}>
          <ScreeningForm plan={dialog.plan} today={today} submit={(updated) => {
            setState((current) => addEvent({
              ...current, screenings: current.screenings.map((plan) => plan.id === updated.id ? updated : plan),
            }, patient.id, 'Profilaktik plan yeniləndi', updated.name))
            done('Klinikanın demo müayinə planı yeniləndi.')
          }} />
        </ClinicDialog>
      )}

      {(dialog?.kind === 'verify' || dialog?.kind === 'clarify') && (
        <ClinicDialog title={dialog.kind === 'verify' ? 'Tamamlanmanı təsdiqlə' : 'Dəqiqləşdirməyə qaytar'} onClose={() => setDialog(null)}>
          <NoteForm label={dialog.kind === 'verify' ? 'Həkim qeydi və ya nəticə xülasəsi' : 'Dəqiqləşdirmə qeydi'}
            description={dialog.kind === 'verify' ? 'Bu təsdiq klinikanın demo qeydində saxlanılır.' : 'Qeyd klinikanın demo məlumatlarında saxlanılır.'}
            button={dialog.kind === 'verify' ? 'Təsdiqlə' : 'Qaytar'} required={dialog.kind === 'clarify'} submit={(note) => {
              const verified = dialog.kind === 'verify'
              setState((current) => {
                const pending = current.tasks.some((task) => task.id === dialog.task.id && task.status === 'reported_complete')
                if (!pending) return current
                return addEvent({
                  ...current,
                  tasks: current.tasks.map((task) => task.id === dialog.task.id ? {
                    ...task,
                    status: verified ? 'verified' : 'pending',
                    verifiedAt: verified ? new Date().toISOString() : undefined,
                    reviewNote: note || undefined,
                  } : task),
                }, patient.id, verified ? 'Tamamlanma təsdiqləndi' : 'Dəqiqləşdirmə istəndi', dialog.task.title)
              })
              done(verified ? 'Tamamlanma klinikanın demo qeydində təsdiqləndi.' : 'Müayinə dəqiqləşdirmə üçün gözləmə vəziyyətinə qaytarıldı.')
            }}
          />
        </ClinicDialog>
      )}

      {dialog?.kind === 'request' && (
        <ClinicDialog title="Dəstək müraciətini bağla" onClose={() => setDialog(null)}>
          <NoteForm label="Klinika cavabı" description="Cavab yalnız bu brauzerdə demo qeydi kimi saxlanılır."
            button="Cavabı qeyd et və bağla" required submit={(note) => {
              setState((current) => {
                if (!current.requests.some(({ id, status }) => id === dialog.request.id && status === 'open')) return current
                return addEvent({
                  ...current,
                  requests: current.requests.map((request) => request.id === dialog.request.id ? {
                    ...request, response: note, status: 'resolved', resolvedAt: new Date().toISOString(),
                  } : request),
                }, patient.id, 'Müraciət bağlandı', note)
              })
              done('Cavab yerli demo qeydində saxlanıldı və müraciət bağlandı.')
            }}
          />
        </ClinicDialog>
      )}

      {dialog?.kind === 'prescription' && (
        <ClinicDialog title={activePrescription ? 'Reseptin yeni versiyası' : 'Nümunə resept yarat'} onClose={() => setDialog(null)} wide>
          <PrescriptionForm
            current={activePrescription}
            patientId={patient.id}
            clinicianId={patient.clinicianId}
            today={today}
            submit={(prescription) => {
              setState((state) => addEvent({
                ...state,
                prescriptions: [prescription, ...state.prescriptions.map((record) => record.patientId === patient.id && record.status === 'active'
                  ? { ...record, status: 'superseded' as const }
                  : record)],
              }, patient.id, prescription.supersedesId ? 'Reseptin yeni versiyası yaradıldı' : 'Nümunə resept yaradıldı'))
              done('Nümunə resept klinikanın demo məlumatlarında saxlanıldı.')
            }}
          />
        </ClinicDialog>
      )}
    </>
  )
}

type TaskFields = Pick<CareTask, 'title' | 'dueAt' | 'instructions' | 'ownerId'>

function TaskForm({ clinicians, defaultOwner, kind, tasks, submit }: {
  clinicians: Clinician[]
  defaultOwner: string
  kind: CareTask['kind']
  tasks: CareTask[]
  submit: (data: TaskFields) => void
}) {
  const [error, setError] = useState('')
  const saved = useRef(false)
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saved.current) return
    const data = new FormData(event.currentTarget)
    const fields = { title: formValue(data, 'title'), dueAt: formValue(data, 'dueAt'), instructions: formValue(data, 'instructions'), ownerId: formValue(data, 'ownerId') }
    if (!fields.title || !fields.instructions || !isCalendarDate(fields.dueAt) || !clinicians.some(({ id }) => id === fields.ownerId)) {
      setError('Müayinənin adı, tarixi, hazırlıq təlimatı və məsul həkimi tələb olunur.')
      return
    }
    if (tasks.some((task) => task.status !== 'cancelled' && task.kind === kind && task.title === fields.title
      && task.dueAt === fields.dueAt && task.ownerId === fields.ownerId && task.instructions === fields.instructions)) {
      setError('Eyni müayinə artıq bu pasiyent üçün qeyd olunub.')
      return
    }
    saved.current = true
    submit(fields)
  }
  return (
    <form className="cl-form" onSubmit={handleSubmit} onChange={() => setError('')}>
      <label className="cl-field"><span>Müayinə adı</span><input name="title" required maxLength={100} /></label>
      <div className="cl-form-row">
        <label className="cl-field"><span>Son tarix</span><input name="dueAt" type="date" max="9999-12-31" required /></label>
        <label className="cl-field"><span>Məsul həkim</span>
          <select name="ownerId" defaultValue={defaultOwner} required>
            {clinicians.map((clinician) => <option value={clinician.id} key={clinician.id}>{clinician.name}</option>)}
          </select>
        </label>
      </div>
      <label className="cl-field"><span>Hazırlıq və təlimatlar</span><textarea name="instructions" rows={4} required maxLength={600} /></label>
      {error && <p role="alert" className="cl-form-error">{error}</p>}
      <div className="cl-actions cl-form-buttons"><button className="cl-button" data-primary type="submit">Müayinəni saxla</button></div>
    </form>
  )
}

function ScreeningForm({ plan, today, submit }: { plan: ScreeningPlan; today: string; submit: (plan: ScreeningPlan) => void }) {
  const [error, setError] = useState('')
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const lastCompletedDate = formValue(data, 'lastCompletedDate')
    const nextDueDate = formValue(data, 'nextDueDate')
    const interval = formValue(data, 'intervalMonths')
    const intervalMonths = interval ? Number(interval) : undefined
    if ((lastCompletedDate && !isCalendarDate(lastCompletedDate)) || (nextDueDate && !isCalendarDate(nextDueDate))) {
      setError('Düzgün müayinə tarixi seçin.')
      return
    }
    if (lastCompletedDate > today) {
      setError('Son təsdiqlənmiş müayinə bu gün və ya daha əvvəl olmalıdır.')
      return
    }
    if (nextDueDate && lastCompletedDate && nextDueDate < lastCompletedDate) {
      setError('Növbəti tarix son təsdiqlənmiş müayinədən əvvəl ola bilməz.')
      return
    }
    if (intervalMonths !== undefined && (!Number.isSafeInteger(intervalMonths) || intervalMonths < 1)) {
      setError('Təkrarlanma intervalını müsbət tam ay sayı ilə yazın.')
      return
    }
    submit({ ...plan, lastCompletedDate: lastCompletedDate || undefined, nextDueDate: nextDueDate || undefined, intervalMonths })
  }
  return (
    <form className="cl-form" onSubmit={handleSubmit} onChange={() => setError('')}>
      <label className="cl-field"><span>Son təsdiqlənmiş müayinə</span><input name="lastCompletedDate" type="date" max={today} defaultValue={plan.lastCompletedDate} /></label>
      <div className="cl-form-row">
        <label className="cl-field"><span>Növbəti tarix</span><input name="nextDueDate" type="date" max="9999-12-31" defaultValue={plan.nextDueDate} /></label>
        <label className="cl-field"><span>Təkrarlanma intervalı (ay)</span>
          <input name="intervalMonths" type="number" min="1" step="1" defaultValue={plan.intervalMonths} />
        </label>
      </div>
      <p className="cl-form-note">Birbaşa tarix seçilibsə, həmin tarix göstərilir. İnterval son təsdiqlənmiş tarixdən hesablanır.</p>
      {error && <p role="alert" className="cl-form-error">{error}</p>}
      <div className="cl-actions cl-form-buttons"><button className="cl-button" data-primary type="submit">Planı saxla</button></div>
    </form>
  )
}

function NoteForm({ label, description, button, required, submit }: {
  label: string; description: string; button: string; required: boolean; submit: (note: string) => void
}) {
  const [error, setError] = useState('')
  return (
    <form className="cl-form" onChange={() => setError('')} onSubmit={(event) => {
      event.preventDefault()
      const note = formValue(new FormData(event.currentTarget), 'note')
      if (required && !note) setError('Qeydi doldurun.')
      else submit(note)
    }}>
      <p className="cl-form-note">{description}</p>
      <label className="cl-field"><span>{label}{!required && ' (könüllü)'}</span><textarea name="note" rows={3} required={required} maxLength={600} /></label>
      {error && <p role="alert" className="cl-form-error">{error}</p>}
      <div className="cl-actions cl-form-buttons"><button className="cl-button" data-primary type="submit">{button}</button></div>
    </form>
  )
}
