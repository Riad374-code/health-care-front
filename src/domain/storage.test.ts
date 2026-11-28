import { describe, expect, it } from 'vitest'
import { localDate, recordDose } from './logic'
import { makeClinicSeed, makePatientSeed } from './seed'
import {
  CLINIC_STORAGE_KEY,
  PATIENT_STORAGE_KEY,
  createRoleStorage,
  isClinicState,
  isPatientState,
} from './storage'

const now = new Date(2026, 10, 28, 13)

function memoryStorage() {
  const rows = new Map<string, string>()
  const reads: string[] = []
  const writes: string[] = []
  const storage = {
    getItem(key: string) {
      reads.push(key)
      return rows.get(key) ?? null
    },
    setItem(key: string, value: string) {
      writes.push(key)
      rows.set(key, value)
    },
  }
  return { rows, reads, writes, getStorage: () => storage }
}

describe('role-local browser storage', () => {
  it('reads and writes only its role key and resets the roles independently', () => {
    const { getStorage, reads, writes, rows } = memoryStorage()
    const clinic = createRoleStorage(CLINIC_STORAGE_KEY, () => makeClinicSeed(now), isClinicState, getStorage)
    const patient = createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(now), isPatientState, getStorage)

    expect(reads).toEqual([])
    expect(writes).toEqual([])
    clinic.load()
    expect(reads).toEqual([CLINIC_STORAGE_KEY])
    expect(writes).toEqual([])
    clinic.persistSeed()
    clinic.update((state) => ({ ...state, requests: [] }))
    const clinicPayload = rows.get(CLINIC_STORAGE_KEY)
    expect(writes).toEqual([CLINIC_STORAGE_KEY, CLINIC_STORAGE_KEY])
    patient.persistSeed()
    patient.update((state) => ({
      ...state,
      doseLogs: recordDose(state.doseLogs, {
        medicationId: state.prescription.medications[0].id,
        date: localDate(now), time: '09:00', status: 'taken',
      }, now),
    }))
    expect(rows.get(CLINIC_STORAGE_KEY)).toBe(clinicPayload)
    const patientPayload = rows.get(PATIENT_STORAGE_KEY)
    clinic.reset()
    expect(rows.get(PATIENT_STORAGE_KEY)).toBe(patientPayload)
    expect(clinic.load().state.requests.length).toBeGreaterThan(0)
    patient.reset()
    expect(patient.load().state.doseLogs).toHaveLength(1)
  })

  it('keeps dates and edits from a previous first load until explicitly reset', () => {
    const { getStorage } = memoryStorage()
    const later = new Date(2026, 11, 5, 13)
    const first = createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(now), isPatientState, getStorage)
    first.update((state) => ({ ...state, tasks: [] }))
    const restarted = createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(later), isPatientState, getStorage)
    expect(restarted.load().state.tasks).toEqual([])
    expect(restarted.load().state.screenings[0].nextDueDate).toBe('2026-11-21')
    expect(restarted.reset().state.screenings[0].nextDueDate).toBe('2026-11-28')
  })

  it('loads older patient data and keeps preparation and callback details across reloads', () => {
    const { getStorage, rows } = memoryStorage()
    const legacy = makePatientSeed(now)
    rows.set(PATIENT_STORAGE_KEY, JSON.stringify(legacy))
    const adapter = () => createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(now), isPatientState, getStorage)
    const first = adapter()
    expect(first.load().state).toEqual(legacy)

    const saved = first.update((state) => ({
      ...state,
      preparationChecks: [{ taskId: 'aysel-preparation', item: 'Sənədləri hazırlayın.' }],
      requests: [{
        id: 'request-demo', kind: 'screening_contact', patientId: state.patient.id,
        screeningId: state.screenings[0].id, message: 'Qısa sual', callbackWindow: 'afternoon',
        status: 'open', createdAt: now.toISOString(),
      }],
    }))
    expect(adapter().load().state).toEqual(saved.state)
    expect(adapter().reset().state.requests).toEqual([])
    expect(adapter().load().state.preparationChecks).toBeUndefined()
  })

  it('preserves a dose logged in a second tab when the first tab makes a later edit', () => {
    const { getStorage, writes } = memoryStorage()
    const firstTab = createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(now), isPatientState, getStorage)
    const secondTab = createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(now), isPatientState, getStorage)
    const initial = firstTab.persistSeed()
    const clock = new Date(2026, 10, 28, 22)
    const date = localDate(clock)
    const medicationId = initial.state.prescription.medications[0].id
    const firstDose = { medicationId, date, time: '09:00', status: 'taken' } as const
    const secondDose = { medicationId, date, time: '21:00', status: 'missed' } as const

    secondTab.update((state) => ({ ...state, doseLogs: recordDose(state.doseLogs, firstDose, clock) }))
    expect(firstTab.load()).toBe(initial)
    const latest = firstTab.update((state) => ({ ...state, doseLogs: recordDose(state.doseLogs, secondDose, clock) }))
    expect(latest.state.doseLogs.filter((log) => log.date === date)).toEqual([
      { ...firstDose, recordedAt: clock.toISOString() },
      { ...secondDose, recordedAt: clock.toISOString() },
    ])
    expect(firstTab.update((state) => state)).toBe(latest)
    expect(writes).toEqual([PATIENT_STORAGE_KEY, PATIENT_STORAGE_KEY, PATIENT_STORAGE_KEY])
  })

  it('does not replace data initialized by another tab before the local seed write', () => {
    const { getStorage, writes } = memoryStorage()
    const pending = createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(now), isPatientState, getStorage)
    const secondTab = createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(now), isPatientState, getStorage)
    expect(pending.load().state.tasks).toHaveLength(3)
    secondTab.update((state) => ({ ...state, tasks: [] }))

    expect(pending.persistSeed().state.tasks).toEqual([])
    expect(writes).toEqual([PATIENT_STORAGE_KEY])
  })

  it('recovers from malformed JSON and malformed nested data', () => {
    for (const payload of ['{', JSON.stringify({ ...makePatientSeed(now), tasks: [null] })]) {
      const { getStorage, rows } = memoryStorage()
      rows.set(PATIENT_STORAGE_KEY, payload)
      const patient = createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(now), isPatientState, getStorage)
      expect(patient.persistSeed().state.tasks).toHaveLength(3)
      expect(isPatientState(JSON.parse(rows.get(PATIENT_STORAGE_KEY) ?? 'null'))).toBe(true)
    }
  })

  it('keeps edits in memory across remounts when storage access or writes fail', () => {
    let readable = false
    let writable = false
    let persisted = JSON.stringify(makePatientSeed(now))
    const adapter = createRoleStorage(PATIENT_STORAGE_KEY, () => makePatientSeed(now), isPatientState, () => {
      if (!readable) throw new Error('storage blocked')
      return {
        getItem: () => persisted,
        setItem(_key, value) {
          if (!writable) throw new Error('storage full')
          persisted = value
        },
      }
    })

    expect(adapter.persistSeed().storageAvailable).toBe(false)
    readable = true
    const changed = adapter.update((state) => ({ ...state, tasks: [] }))
    expect(changed.storageAvailable).toBe(false)
    expect(adapter.load()).toBe(changed)
    expect(adapter.persistSeed().state.tasks).toEqual([])
    writable = true
    persisted = JSON.stringify(makePatientSeed(new Date(2026, 11, 5, 13)))
    const recovered = adapter.update((state) => ({ ...state, screenings: [] }))
    expect(recovered.storageAvailable).toBe(true)
    expect(recovered.state.tasks).toEqual([])
    expect(adapter.reset().storageAvailable).toBe(true)
    expect(adapter.load().state.tasks).toHaveLength(3)
  })
})
