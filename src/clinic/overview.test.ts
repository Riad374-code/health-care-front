import { expect, it } from 'vitest'
import { makeClinicSeed } from '../domain/seed'
import { clinicOverview } from './overview'

const now = new Date(2026, 10, 28, 12)
const today = '2026-11-28'

it('separates overdue, reported and open request records from the seven-day schedule', () => {
  const state = makeClinicSeed(now)
  const { worklist, upcoming, end } = clinicOverview(state, today)

  expect(worklist.map(({ kind }) => kind)).toEqual(['overdue', 'overdue', 'review', 'review', 'requests', 'requests', 'requests'])
  expect(worklist.find(({ id }) => id === 'cl-task-aysel-reported-exam')?.to)
    .toBe('/clinic/patients/aysel#cl-task-aysel-reported-exam')
  expect(end).toBe('2026-12-04')
  expect(upcoming[0].date).toBe(today)
  expect(upcoming.at(-1)?.date).toBe(end)
  expect(upcoming).not.toContainEqual(expect.objectContaining({ id: 'cl-task-fidan-diagnostic' }))
  expect(upcoming).not.toContainEqual(expect.objectContaining({ id: 'cl-task-aysel-followup' }))
})

it('removes work when its task is verified or the request is closed', () => {
  const state = makeClinicSeed(now)
  const { worklist } = clinicOverview({
    ...state,
    tasks: state.tasks.map((task) => task.status === 'reported_complete' ? { ...task, status: 'verified' } : task),
    requests: state.requests.map((request) => ({ ...request, status: 'resolved' })),
  }, today)

  expect(worklist).toHaveLength(2)
  expect(worklist.every(({ kind }) => kind === 'overdue')).toBe(true)
})
