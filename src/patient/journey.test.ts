import { expect, it } from 'vitest'
import { makePatientSeed } from '../domain/seed'
import type { PatientState } from '../domain/types'
import { patientJourney } from './journey'

it('advances the next action while keeping contact and verification statuses in the journey', () => {
  const now = new Date(2026, 10, 28, 12)
  const initial = makePatientSeed(now)
  const journey = (state: PatientState) => patientJourney(state, state.screenings, '2026-11-28', '/patient/example?tab=exams')

  expect(journey(initial).next?.status).toBe('overdue')
  expect(journey(initial).steps[0].status).toBe('completed')

  const requested: PatientState = {
    ...initial,
    requests: [{ id: 'example', kind: 'screening_contact', patientId: initial.patient.id,
      screeningId: initial.screenings[0].id, createdAt: now.toISOString(), status: 'open', message: '' }],
    tasks: initial.tasks.map((task) => task.kind === 'preparation' ? { ...task, status: 'reported_complete' } : task),
  }
  const after = journey(requested)

  expect(after.next?.to).toBe('/patient/example?tab=exams#task-aysel-diagnostic')
  expect(after.steps.map(({ status }) => status)).toEqual(['completed', 'requested', 'reported', 'upcoming', 'upcoming', 'upcoming'])
})
