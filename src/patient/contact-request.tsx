import { X } from 'lucide-react'
import { useEffect, useRef, type FormEvent } from 'react'
import { callbackWindows } from '../domain/types'
import type { CallbackWindow, ScreeningPlan } from '../domain/types'

export type ContactDetails = { question: string; callbackWindow?: CallbackWindow }

export function ContactRequest({ plan, onSubmit, onClose }: {
  plan: ScreeningPlan
  onSubmit: (details: ContactDetails) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const window = callbackWindows.find(({ value }) => value === values.get('callback-window'))
    const question = String(values.get('question') ?? '').trim()
    onSubmit({ question, callbackWindow: window?.value })
  }

  return (
    <dialog ref={dialog} className="patient-contact-dialog" aria-labelledby="patient-contact-heading" onCancel={onClose}>
      <div className="patient-inbox-heading">
        <div>
          <h2 id="patient-contact-heading">Müayinə üçün müraciət</h2>
          <p>{plan.name}</p>
        </div>
        <button className="patient-header-icon patient-inbox-close" type="button" onClick={onClose} aria-label="Müraciət pəncərəsini bağla">
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <form className="patient-contact-form" aria-labelledby="patient-contact-heading" onSubmit={submit}>
        <p>Bu demo müraciəti yalnız bu brauzerdə saxlanılır.</p>
        <label className="field">
          <span>Uyğun əlaqə vaxtı (istəyə görə)</span>
          <select name="callback-window" defaultValue="">
            <option value="">Vaxt seçilməyib</option>
            {callbackWindows.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Qısa sual (istəyə görə)</span>
          <textarea name="question" maxLength={200} rows={3} />
        </label>
        <button className="patient-action patient-action--primary" type="submit">Müraciəti qeyd et</button>
      </form>
    </dialog>
  )
}
