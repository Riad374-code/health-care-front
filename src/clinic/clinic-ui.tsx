import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useOutletContext } from 'react-router'
import type { useClinicStore } from '../domain/storage'
import type { CareTask, ScreeningStatus } from '../domain/types'

export type ClinicContext = ReturnType<typeof useClinicStore> & { today: string }

export function useClinic() {
  return useOutletContext<ClinicContext>()
}

type Tone = 'rose' | 'amber' | 'blue' | 'green'

export function Status({ children, tone }: { children: ReactNode; tone?: Tone }) {
  return <span className="cl-status" data-tone={tone}>{children}</span>
}

export function ScreeningBadge({ status }: { status: ScreeningStatus }) {
  const labels: Record<ScreeningStatus, { label: string; tone?: Tone }> = {
    overdue: { label: 'Vaxtı keçib', tone: 'rose' },
    today: { label: 'Bu gün', tone: 'amber' },
    upcoming: { label: 'Gözlənilir', tone: 'green' },
    unknown: { label: 'Dəqiqləşdirilməlidir' },
  }
  const { label, tone } = labels[status]
  return <Status tone={tone}>{label}</Status>
}

export function TaskBadge({ task, today }: { task: CareTask; today: string }) {
  switch (task.status) {
    case 'reported_complete':
      return <Status tone="amber">Pasiyent tamamladığını bildirib</Status>
    case 'verified':
      return <Status tone="green">Həkim təsdiqləyib</Status>
    case 'cancelled':
      return <Status>Ləğv edilib</Status>
    case 'pending':
      if (task.dueAt < today) return <Status tone="rose">Vaxtı keçib</Status>
      if (task.dueAt === today) return <Status tone="amber">Bu gün</Status>
      return <Status tone="blue">Gözlənilir</Status>
  }
}

export function Avatar({ name, tone }: { name: string; tone?: number }) {
  const initials = name.replace(/^Dr\.\s*/i, '').split(/\s+/).slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase('az-Latn-AZ')).join('')
  return <span className="cl-avatar" data-tone={tone} aria-hidden="true">{initials}</span>
}

export function Panel({ title, action, description, children }: {
  title: string
  action?: ReactNode
  description?: string
  children: ReactNode
}) {
  const titleId = useId()
  return (
    <section className="cl-panel" aria-labelledby={titleId}>
      <header className="cl-panel-heading">
        <div>
          <h2 id={titleId}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

export function ClinicDialog({ title, wide, onClose, children }: {
  title: string
  wide?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element?.showModal()
    return () => {
      element?.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      className="cl-dialog"
      data-wide={wide || undefined}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
    >
      <div className="cl-dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <button className="cl-button" data-small data-quiet type="button" aria-label="Bağla" onClick={onClose}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="cl-dialog-body">{children}</div>
    </dialog>
  )
}
