import { addDays, localDate, screeningDueDate } from '../domain/logic'
import type { ClinicState } from '../domain/types'

type Target = 'screening' | 'task' | 'request'
export type WorkKind = 'overdue' | 'review' | 'requests'
export type WorkFilter = 'all' | WorkKind

export function clinicRecordId(target: Target, id: string) {
  return `cl-${target}-${id}`
}

export function clinicRecordLink(patientId: string, target: Target, id: string) {
  return `/clinic/patients/${patientId}#${clinicRecordId(target, id)}`
}

type OverviewItem = {
  id: string
  patientId: string
  patientName: string
  title: string
  date: string
  to: string
  action: string
}

type WorkItem = OverviewItem & { kind: WorkKind }

export function clinicOverview(state: ClinicState, today: string) {
  const names = new Map(state.patients.map(({ id, name }) => [id, name]))
  const worklist: WorkItem[] = []
  const upcoming: OverviewItem[] = []
  const end = addDays(today, 6)

  function item(target: Target, id: string, patientId: string, title: string, date: string, action: string) {
    return {
      id: clinicRecordId(target, id), patientId, patientName: names.get(patientId) ?? 'Pasiyent',
      title, date, action, to: clinicRecordLink(patientId, target, id),
    }
  }

  for (const plan of state.screenings) {
    const due = screeningDueDate(plan)
    if (!plan.active || !due || !names.has(plan.patientId)) continue
    const record = item('screening', plan.id, plan.patientId, plan.name, due, 'Müayinə planına bax')
    if (due < today) worklist.push({ ...record, kind: 'overdue' })
    else if (due <= end) upcoming.push(record)
  }

  for (const task of state.tasks) {
    if (!names.has(task.patientId)) continue
    if (task.status === 'reported_complete') {
      const record = item('task', task.id, task.patientId, task.title, task.dueAt, 'Tamamlanmanı yoxla')
      worklist.push({ ...record, kind: 'review' })
    } else if (task.status === 'pending') {
      const record = item('task', task.id, task.patientId, task.title, task.dueAt, 'Tapşırığa bax')
      if (task.dueAt < today) worklist.push({ ...record, kind: 'overdue' })
      else if (task.dueAt <= end) upcoming.push(record)
    }
  }

  for (const request of state.requests) {
    if (request.status !== 'open' || !names.has(request.patientId)) continue
    const title = request.kind === 'screening_contact' ? 'Müayinə üçün əlaqə' : 'Dəstək müraciəti'
    const date = localDate(new Date(request.createdAt))
    const record = item('request', request.id, request.patientId, title, date, 'Müraciətə cavab ver')
    worklist.push({ ...record, kind: 'requests' })
  }

  const priority = { overdue: 0, review: 1, requests: 2 }
  worklist.sort((a, b) => priority[a.kind] - priority[b.kind] || a.date.localeCompare(b.date))
  upcoming.sort((a, b) => a.date.localeCompare(b.date))
  return { worklist, upcoming, end }
}
