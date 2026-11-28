import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Copy, Plus, Printer, QrCode, Trash2 } from 'lucide-react'
import { Link, useParams } from 'react-router'
import QRCode from 'qrcode'
import { courseEnd, dailyDoses, formatDate, newId, validateMedication } from '../domain/logic'
import { PATIENT_TOKEN } from '../domain/seed'
import type { DoseLog, MedicationInput, MedicationOrder, Prescription } from '../domain/types'
import { Brand } from '../shared/Brand'
import { Status, useClinic } from './clinic-ui'

type TimeInput = { id: string; value: string }
type Draft = {
  id: string
  name: string
  doseAmount: string
  doseUnit: string
  route: string
  times: TimeInput[]
  startDate: string
  durationDays: string
  instructions: string
}

function draft(today: string, existing?: MedicationOrder): Draft {
  return {
    id: newId('draft'),
    name: existing?.name ?? '',
    doseAmount: existing ? String(existing.doseAmount) : '',
    doseUnit: existing?.doseUnit ?? '',
    route: existing?.route ?? '',
    times: (existing?.times ?? ['']).map((value) => ({ id: newId('time'), value })),
    startDate: existing?.startDate ?? today,
    durationDays: existing ? String(existing.durationDays) : '',
    instructions: existing?.instructions ?? '',
  }
}

function toMedication(entry: Draft): MedicationInput {
  return {
    name: entry.name.trim(),
    doseAmount: Number(entry.doseAmount),
    doseUnit: entry.doseUnit.trim(),
    route: entry.route.trim() || undefined,
    times: entry.times.map(({ value }) => value).sort(),
    startDate: entry.startDate,
    durationDays: Number(entry.durationDays),
    instructions: entry.instructions.trim() || undefined,
  }
}

function MedicationSummary({ order, dateRange = true }: { order: MedicationOrder; dateRange?: boolean }) {
  const end = courseEnd(order)
  return (
    <>
      <h3>{order.name}</h3>
      <p>{order.doseAmount.toLocaleString('az-Latn-AZ')} {order.doseUnit}{order.route && ` · ${order.route}`} · {order.times.join(', ')} · {order.durationDays} gün</p>
      {dateRange && end && <div className="cl-meta">{formatDate(order.startDate)} – {formatDate(end)}</div>}
      {order.instructions && <p>{order.instructions}</p>}
    </>
  )
}

function AdherenceSummary({ prescription, adherence }: { prescription: Prescription; adherence: DoseLog[] }) {
  const medicationIds = new Set(prescription.medications.map(({ id }) => id))
  const reports = adherence.filter(({ medicationId }) => medicationIds.has(medicationId))
  const taken = reports.filter(({ status }) => status === 'taken').length
  const missed = reports.filter(({ status }) => status === 'missed').length
  return (
    <div className="cl-adherence">
      <strong>Pasiyentin bildirdiyi dərman qəbulu</strong>
      {reports.length ? <>Əvvəlcədən yüklənmiş demo hesabatı · Qəbul edilib {taken} · Buraxılıb {missed}</> : 'Bu versiya üzrə bildiriş yoxdur.'}
    </div>
  )
}

export function ClinicPrescriptionSection({ prescriptions, adherence }: { prescriptions: Prescription[]; adherence: DoseLog[] }) {
  const active = prescriptions.find(({ status }) => status === 'active')
  const previous = prescriptions.filter(({ status }) => status === 'superseded')
  return (
    <>
      {active ? (
        <>
          <div className="cl-rx-caption">
            <Status tone="success">Aktiv demo resept</Status>
            <time className="cl-faint" dateTime={active.issuedAt}>{formatDate(active.issuedAt)}</time>
          </div>
          <ul className="cl-inner-list cl-rx-orders">
            {active.medications.map((order) => <li className="cl-item" key={order.id}><MedicationSummary order={order} /></li>)}
          </ul>
          <div className="cl-actions cl-rx-links">
            <Link className="cl-button" data-small to={`/clinic/prescriptions/${active.id}/print`}>
              <Printer size={15} aria-hidden="true" /> Çap və QR
            </Link>
          </div>
          <AdherenceSummary prescription={active} adherence={adherence} />
        </>
      ) : <div className="cl-empty">Nümunə resept yaradılmayıb.</div>}
      {previous.length > 0 && (
        <details className="cl-previous">
          <summary>Əvvəlki resept versiyaları ({previous.length})</summary>
          <ul>
            {previous.map((item) => (
              <li key={item.id}>
                <Link className="cl-link" to={`/clinic/prescriptions/${item.id}/print`}>
                  {formatDate(item.issuedAt)} · {item.medications.map(({ name }) => name).join(', ')}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

export function PrescriptionForm({ current, patientId, clinicianId, today, submit }: {
  current?: Prescription
  patientId: string
  clinicianId: string
  today: string
  submit: (prescription: Prescription) => void
}) {
  const [entries, setEntries] = useState<Draft[]>(() => current?.medications.length
    ? current.medications.map((order) => draft(today, order))
    : [draft(today)])
  const [errors, setErrors] = useState<string[]>([])
  const [preview, setPreview] = useState<MedicationOrder[]>([])
  const errorId = useId()
  const errorList = useRef<HTMLUListElement>(null)
  const saved = useRef(false)

  useEffect(() => {
    if (errors.length) errorList.current?.focus()
  }, [errors])

  function changeEntries(update: (current: Draft[]) => Draft[]) {
    setEntries(update)
    setErrors([])
    setPreview([])
  }

  function changeEntry(id: string, update: (entry: Draft) => Draft) {
    changeEntries((list) => list.map((entry) => entry.id === id ? update(entry) : entry))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saved.current) return
    const medications = entries.map(toMedication)
    const problems = medications.flatMap((entry, index) =>
      validateMedication(entry).map((message) => `Dərman ${index + 1} · ${message}`))
    if (problems.length) {
      setErrors(problems)
      return
    }
    const shouldPreview = (event.nativeEvent as SubmitEvent).submitter instanceof HTMLButtonElement
      && (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'preview'
    if (shouldPreview) {
      setPreview(medications.map((entry, index) => ({ ...entry, id: entries[index].id, prescriptionId: 'preview' })))
      return
    }

    saved.current = true
    const id = newId('rx')
    submit({
      id, patientId, clinicianId, issuedAt: today, status: 'active', supersedesId: current?.id,
      medications: medications.map((entry) => ({ ...entry, id: newId('med'), prescriptionId: id })),
    })
  }

  return (
    <form className="cl-form" onSubmit={handleSubmit}>
      <p className="cl-notice">Nümunə — tibbi tövsiyə deyil. Sintetik dərman adlarından istifadə edin.</p>
      {current && <p className="cl-form-note">Saxladıqda yeni versiya aktivləşəcək. Əvvəlki versiya və onun qeydləri tarixçədə qalacaq.</p>}
      {entries.map((entry, index) => {
        function update(field: Exclude<keyof Draft, 'id' | 'times'>, value: string) {
          changeEntry(entry.id, (item) => ({ ...item, [field]: value }))
        }
        return (
          <fieldset key={entry.id} aria-describedby={errors.length ? errorId : undefined}>
            <legend>Dərman {index + 1}</legend>
            <div className="cl-order-fields">
              <div className="cl-form-row">
                <label className="cl-field"><span>Sintetik dərman adı</span>
                  <input name={`name-${entry.id}`} required maxLength={80} placeholder="Dərman A" value={entry.name} onChange={(event) => update('name', event.target.value)} />
                </label>
                <label className="cl-field"><span>Qəbul yolu (könüllü)</span>
                  <input name={`route-${entry.id}`} maxLength={80} value={entry.route} onChange={(event) => update('route', event.target.value)} />
                </label>
              </div>
              <div className="cl-form-row">
                <label className="cl-field"><span>Doza</span>
                  <input name={`amount-${entry.id}`} inputMode="decimal" type="number" min="0" step="any" required value={entry.doseAmount} onChange={(event) => update('doseAmount', event.target.value)} />
                </label>
                <label className="cl-field"><span>Doza vahidi</span>
                  <input name={`unit-${entry.id}`} required maxLength={30} placeholder="vahid" value={entry.doseUnit} onChange={(event) => update('doseUnit', event.target.value)} />
                </label>
              </div>
              <div className="cl-form-row">
                <label className="cl-field"><span>Başlama tarixi</span>
                  <input name={`start-${entry.id}`} type="date" required value={entry.startDate} onChange={(event) => update('startDate', event.target.value)} />
                </label>
                <label className="cl-field"><span>Müddət (gün)</span>
                  <input name={`duration-${entry.id}`} inputMode="numeric" type="number" min="1" step="1" required value={entry.durationDays} onChange={(event) => update('durationDays', event.target.value)} />
                </label>
              </div>
              <div className="cl-order-times">
                {entry.times.map((time, timeIndex) => (
                  <div className="cl-time-field" key={time.id}>
                    <label className="cl-field"><span>Qəbul saatı {timeIndex + 1}</span>
                      <input name={`time-${time.id}`} type="time" required step="60" value={time.value} onChange={(event) => {
                        const value = event.target.value
                        changeEntry(entry.id, (item) => ({ ...item, times: item.times.map((currentTime) => currentTime.id === time.id ? { ...currentTime, value } : currentTime) }))
                      }} />
                    </label>
                    {entry.times.length > 1 && (
                      <button className="cl-button" data-small type="button" aria-label={`Dərman ${index + 1}, saat ${timeIndex + 1}: sil` }
                        onClick={() => changeEntry(entry.id, (item) => ({ ...item, times: item.times.filter(({ id }) => id !== time.id) }))}>
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="cl-actions">
                <button className="cl-button" data-small type="button" onClick={() => {
                  const time = { id: newId('time'), value: '' }
                  changeEntry(entry.id, (item) => ({ ...item, times: [...item.times, time] }))
                }}><Plus size={15} aria-hidden="true" /> Saat əlavə et</button>
              </div>
              <label className="cl-field"><span>Təlimat (könüllü)</span>
                <textarea name={`instructions-${entry.id}`} rows={2} maxLength={600} value={entry.instructions} onChange={(event) => update('instructions', event.target.value)} />
              </label>
              {entries.length > 1 && <div className="cl-actions">
                <button type="button" className="cl-button" data-small data-quiet onClick={() => changeEntries((list) => list.filter(({ id }) => id !== entry.id))}>
                  <Trash2 size={15} aria-hidden="true" /> Dərman {index + 1}-i sil
                </button>
              </div>}
            </div>
          </fieldset>
        )
      })}
      <div className="cl-actions">
        <button className="cl-button" data-small type="button" onClick={() => {
          const item = draft(today)
          changeEntries((list) => [...list, item])
        }}><Plus size={16} aria-hidden="true" /> Dərman əlavə et</button>
      </div>
      {errors.length > 0 && <ul ref={errorList} id={errorId} tabIndex={-1} className="cl-form-error">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
      {preview.length > 0 && <SchedulePreview orders={preview} />}
      <div className="cl-actions cl-form-buttons">
        <button className="cl-button" type="submit" name="action" value="preview">Cədvələ bax</button>
        <button className="cl-button" data-primary type="submit" name="action" value="save">{current ? 'Yeni versiyanı saxla' : 'Nümunə resepti saxla'}</button>
      </div>
    </form>
  )
}

function SchedulePreview({ orders }: { orders: MedicationOrder[] }) {
  const first = orders.map(({ startDate }) => startDate).sort()[0]
  const last = orders.map((order) => courseEnd(order) ?? order.startDate).sort().at(-1) ?? first
  const [date, setDate] = useState(first)
  const doses = dailyDoses(orders, date, [])
  return (
    <div className="cl-item cl-preview" aria-live="polite">
      <h3>Hesablanmış qəbul cədvəli</h3>
      <ul className="cl-preview-list">
        {orders.map((order) => (
          <li key={order.id}>
            <strong>{order.name}</strong> · {formatDate(order.startDate)} – {formatDate(courseEnd(order) ?? order.startDate)} · {order.durationDays} gün
          </li>
        ))}
      </ul>
      <label className="cl-field"><span>Cədvəl tarixi</span>
        <input type="date" min={first} max={last} value={date} onChange={(event) => {
          if (event.target.value >= first && event.target.value <= last) setDate(event.target.value)
        }} />
      </label>
      {doses.length ? (
        <ul className="cl-preview-list">
          {doses.map(({ medication, time }) => (
            <li key={`${medication.id}-${time}`}><strong>{time}</strong> · {medication.name} · {medication.doseAmount.toLocaleString('az-Latn-AZ')} {medication.doseUnit}</li>
          ))}
        </ul>
      ) : <p>Seçilən tarixdə doza planlaşdırılmayıb.</p>}
    </div>
  )
}

export function ClinicPrint() {
  const { id } = useParams()
  const { state } = useClinic()
  const prescription = state.prescriptions.find((item) => item.id === id)
  const patient = state.patients.find((item) => item.id === prescription?.patientId)
  const clinician = state.clinicians.find((item) => item.id === prescription?.clinicianId)
  const [qr, setQr] = useState('')
  const [qrFailed, setQrFailed] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState('')
  const urlLink = useRef<HTMLAnchorElement>(null)
  const url = new URL(`/patient/${PATIENT_TOKEN}/prescription`, window.location.origin).href

  useEffect(() => {
    if (!id) return
    let mounted = true
    QRCode.toDataURL(url, { width: 352, margin: 4, errorCorrectionLevel: 'M' }).then(
      (dataUrl) => { if (mounted) setQr(dataUrl) },
      () => { if (mounted) setQrFailed(true) },
    )
    return () => { mounted = false }
  }, [id, url])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopyFeedback('Keçid kopyalandı.')
    } catch {
      if (urlLink.current) {
        const selected = window.getSelection()
        const range = document.createRange()
        range.selectNodeContents(urlLink.current)
        urlLink.current.focus()
        selected?.removeAllRanges()
        selected?.addRange(range)
      }
      setCopyFeedback('Keçidi seçib əl ilə kopyalaya bilərsiniz.')
    }
  }

  if (!prescription || !patient || !clinician) {
    return (
      <main className="cl-print-shell" id="main-content" tabIndex={-1}>
        <div className="cl-print-sheet">
          <h1>Resept tapılmadı</h1>
          <p>Bu identifikator üzrə klinika resepti yoxdur.</p>
          <Link className="cl-link" to="/clinic">Klinika icmalına qayıt</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="cl-print-shell" id="main-content" tabIndex={-1}>
      <nav className="cl-print-controls" aria-label="Çap əməliyyatları">
        <Link className="cl-button" to={`/clinic/patients/${patient.id}`}>Pasiyentə qayıt</Link>
        <button className="cl-button" data-primary type="button" onClick={() => window.print()} disabled={!qr && !qrFailed}>
          <Printer size={17} aria-hidden="true" /> Çap et
        </button>
      </nav>
      <article className="cl-print-sheet">
        <header className="cl-print-top">
          <div className="cl-brand"><Brand /></div>
          <span className="cl-demo-label">Demo · sintetik məlumatlar</span>
        </header>
        <div className="cl-print-title">
          <h1>Rəqəmsal resept</h1>
          <p>Nümunə — tibbi tövsiyə deyil</p>
        </div>
        <dl className="cl-data-pair cl-print-info">
          <div><dt>Pasiyent</dt><dd>{patient.name}</dd></div>
          <div><dt>Verilmə tarixi</dt><dd>{formatDate(prescription.issuedAt)}</dd></div>
          <div><dt>Məsul həkim</dt><dd>{clinician.name} · {clinician.specialty}</dd></div>
          <div><dt>Klinika</dt><dd>CareLoop Nümunə Klinikası</dd></div>
        </dl>
        <ul className="cl-print-orders">
          {prescription.medications.map((order) => <li className="cl-item" key={order.id}><MedicationSummary order={order} /></li>)}
        </ul>

        <section className="cl-print-qr" aria-labelledby="print-qr-heading">
          {qr ? <img src={qr} alt="Pasiyent portalında nümunə reseptə keçid üçün QR kod" width={113} height={113} /> : (
            <span className="cl-kpi-icon cl-no-print"><QrCode size={22} aria-hidden="true" /></span>
          )}
          <div className="cl-print-qr-text">
            <h2 id="print-qr-heading">Pasiyent portalı · Demo QR</h2>
            <p>QR əvvəlcədən yüklənmiş pasiyent nümunəsini açır.</p>
            {!qr && <div className="cl-print-qr-status cl-no-print" role="status">{qrFailed ? 'QR hazırlana bilmədi. Aşağıdakı keçiddən istifadə edin.' : 'QR hazırlanır…'}</div>}
            <div className="cl-actions">
              <a className="cl-link cl-print-url" ref={urlLink} href={url}>{url}</a>
              <button className="cl-button cl-no-print" data-small type="button" onClick={copyLink}><Copy size={15} aria-hidden="true" /> Keçidi kopyala</button>
            </div>
            {copyFeedback && <p className="cl-no-print" role="status">{copyFeedback}</p>}
          </div>
        </section>
      </article>
    </main>
  )
}
