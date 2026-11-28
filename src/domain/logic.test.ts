import { describe, expect, it } from 'vitest'
import {
  addDays,
  courseDay,
  courseEnd,
  dailyDoses,
  formatDate,
  formatTimestamp,
  isCalendarDate,
  localDate,
  recordDose,
  screeningDueDate,
  screeningStatus,
  validateMedication,
} from './logic'
import { makePatientSeed } from './seed'
import type { DoseLog, MedicationOrder, ScreeningPlan } from './types'

const screening: ScreeningPlan = {
  id: 'screening', patientId: 'patient', clinicianId: 'clinician', name: 'Nümunə müayinə',
  source: 'Həkimin nümunə planı', active: true, lastCompletedDate: '2024-01-31', intervalMonths: 1,
}

const medication: MedicationOrder = {
  id: 'medication', prescriptionId: 'prescription', name: 'Dərman A', doseAmount: 1,
  doseUnit: 'tablet', times: ['21:00', '09:00', '12:00'], startDate: '2024-03-08', durationDays: 14,
}

describe('local screening dates', () => {
  it('prefers the explicit date and classifies a plan relative to today', () => {
    const plan = { ...screening, nextDueDate: '2024-03-15' }
    expect(screeningDueDate(plan)).toBe('2024-03-15')
    expect(screeningStatus(plan, '2024-03-14')).toBe('upcoming')
    expect(screeningStatus(plan, '2024-03-15')).toBe('today')
    expect(screeningStatus(plan, '2024-03-16')).toBe('overdue')
  })

  it('clamps the recurrence to the last day of the destination month', () => {
    expect(screeningDueDate(screening)).toBe('2024-02-29')
    expect(screeningDueDate({ ...screening, lastCompletedDate: '2025-01-31' })).toBe('2025-02-28')
    expect(screeningDueDate({ ...screening, lastCompletedDate: '2024-12-31', intervalMonths: 2 })).toBe('2025-02-28')
    expect(screeningStatus({ ...screening, lastCompletedDate: undefined }, '2024-01-31')).toBe('unknown')
    expect(screeningStatus({ ...screening, active: false }, '2024-02-29')).toBe('unknown')
  })

  it('uses a locally read day and rejects normalized or out-of-range dates', () => {
    expect(localDate(new Date(2024, 2, 10, 23, 59))).toBe('2024-03-10')
    expect(addDays('2024-03-09', 2)).toBe('2024-03-11')
    expect(isCalendarDate('2024-02-30')).toBe(false)
    expect(isCalendarDate('0000-01-01')).toBe(false)
    expect(addDays('9999-12-31', 1)).toBe('')
  })

  it('shows Azerbaijani month names and keeps timestamp times local', () => {
    expect(formatDate('2026-11-28')).toBe('28 noyabr 2026')
    expect(formatTimestamp(new Date(2026, 10, 28, 9, 5).toISOString())).toBe('28 noyabr 2026 · 09:05')
  })
})

describe('fixed daily medication schedule', () => {
  it('includes the start and final day and ends after the prescribed duration', () => {
    expect(courseDay(medication, '2024-03-07')).toBeNull()
    expect(courseDay(medication, '2024-03-08')).toBe(1)
    expect(courseEnd(medication)).toBe('2024-03-21')
    expect(courseDay(medication, '2024-03-21')).toBe(14)
    expect(courseDay(medication, '2024-03-22')).toBeNull()
    expect(dailyDoses([medication], '2024-03-22', [])).toEqual([])
    expect(courseEnd({ startDate: '2024-03-08', durationDays: 28 })).toBe('2024-04-04')
  })

  it('keeps future, due and elapsed unreported doses distinct from reports', () => {
    const now = new Date(2024, 2, 10, 12, 0, 41)
    const date = localDate(now)
    const schedule = (logs: DoseLog[]) => dailyDoses([medication], date, logs, now).map(({ time, status }) => [time, status])
    expect(schedule([])).toEqual([['09:00', 'overdue'], ['12:00', 'pending'], ['21:00', 'upcoming']])
    const logs = recordDose([], { medicationId: medication.id, date, time: '09:00', status: 'missed' }, now)
    expect(schedule(logs)).toEqual([['09:00', 'missed'], ['12:00', 'pending'], ['21:00', 'upcoming']])
  })

  it('records only one log per medication, date and time across duplicate clicks and corrections', () => {
    const now = new Date(2024, 2, 10, 13)
    const dose = { medicationId: medication.id, date: '2024-03-10', time: '12:00', status: 'taken' } as const
    const first = recordDose([], dose, now)
    expect(recordDose(first, dose, new Date(2024, 2, 10, 14))).toBe(first)
    const corrected = recordDose(first, { ...dose, status: 'missed' }, new Date(2024, 2, 10, 14))
    expect(corrected).toHaveLength(1)
    expect(corrected[0]?.status).toBe('missed')
    expect(first[0]?.status).toBe('taken')
    expect(recordDose(corrected, { ...dose, time: '09:00' }, now)).toHaveLength(2)
  })

  it('rejects invalid orders with missing fields, duplicate times and invalid course bounds', () => {
    expect(validateMedication(medication)).toEqual([])
    expect(validateMedication({ ...medication, name: ' ', doseAmount: Number.NaN, doseUnit: '' })).toHaveLength(3)
    expect(validateMedication({ ...medication, times: ['09:00', '09:00'] })).toHaveLength(1)
    expect(validateMedication({ ...medication, times: ['24:00'], startDate: '2024-02-30', durationDays: 0 })).toHaveLength(3)
    expect(validateMedication({ ...medication, durationDays: 2.5 })).toHaveLength(1)
    expect(validateMedication({ ...medication, startDate: '9999-12-31' })).toHaveLength(1)
  })

  it('makes a sample dose available in the patient demo at any local hour', () => {
    for (const hour of [0, 3, 9, 16, 23]) {
      const now = new Date(2024, 2, 10, hour)
      const seed = makePatientSeed(now)
      const available = dailyDoses(seed.prescription.medications, localDate(now), seed.doseLogs, now)
      expect(available.some(({ status }) => status === 'pending' || status === 'overdue')).toBe(true)
    }
  })
})
