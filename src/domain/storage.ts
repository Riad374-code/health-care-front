import { useCallback, useEffect, useState } from 'react'
import { isCalendarDate, isClockTime, validateMedication } from './logic'
import { makeClinicSeed, makePatientSeed } from './seed'
import { callbackWindows } from './types'
import type { ClinicState, MedicationOrder, PatientState } from './types'

export const CLINIC_STORAGE_KEY = 'careloop-clinic-v1'
export const PATIENT_STORAGE_KEY = 'careloop-patient-v1'

type BrowserStorage = Pick<Storage, 'getItem' | 'setItem'>
type Snapshot<State> = { state: State; storageAvailable: boolean }
type StateUpdate<State> = (state: State) => State
type Check = (value: unknown) => boolean
type Fields = Record<string, Check>

function hasFields(value: unknown, required: Fields, optional: Fields = {}): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return Object.entries(required).every(([key, check]) => check(record[key]))
    && Object.entries(optional).every(([key, check]) => record[key] === undefined || check(record[key]))
}

const text = (value: unknown) => typeof value === 'string'
const nonBlank = (value: unknown) => typeof value === 'string' && Boolean(value.trim())
const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value)
const positiveInteger = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0
const boolean = (value: unknown) => typeof value === 'boolean'
const timestamp = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value))
const oneOf = (...options: string[]): Check => (value) => typeof value === 'string' && options.includes(value)
const listOf = (check: Check): Check => (value) => Array.isArray(value) && value.every(check)

const patient: Check = (value) => hasFields(value, {
  id: nonBlank, name: nonBlank, age: positiveInteger, clinicianId: nonBlank,
})
const clinician: Check = (value) => hasFields(value, {
  id: nonBlank, name: nonBlank, specialty: nonBlank,
})
const screening: Check = (value) => hasFields(value, {
  id: nonBlank, patientId: nonBlank, name: nonBlank, source: nonBlank, clinicianId: nonBlank, active: boolean,
}, {
  lastCompletedDate: isCalendarDate, nextDueDate: isCalendarDate, intervalMonths: positiveInteger,
})
const task: Check = (value) => hasFields(value, {
  id: nonBlank, patientId: nonBlank, kind: oneOf('screening', 'preparation', 'diagnostic', 'followup'),
  title: nonBlank, instructions: text, dueAt: isCalendarDate, ownerId: nonBlank,
  status: oneOf('pending', 'reported_complete', 'verified', 'cancelled'),
}, {
  reportedAt: timestamp, verifiedAt: timestamp, reviewNote: text,
})
const medication: Check = (value) => hasFields(value, {
  id: nonBlank, prescriptionId: nonBlank, name: nonBlank, doseAmount: number,
  doseUnit: nonBlank, times: listOf(isClockTime), startDate: isCalendarDate, durationDays: positiveInteger,
}, {
  route: text, instructions: text,
}) && validateMedication(value as MedicationOrder).length === 0
const prescription: Check = (value) => hasFields(value, {
  id: nonBlank, patientId: nonBlank, clinicianId: nonBlank, issuedAt: isCalendarDate,
  status: oneOf('active', 'superseded'), medications: listOf(medication),
}, {
  supersedesId: nonBlank,
})
const doseLog: Check = (value) => hasFields(value, {
  medicationId: nonBlank, date: isCalendarDate, time: isClockTime,
  status: oneOf('taken', 'missed'), recordedAt: timestamp,
})
const request: Check = (value) => hasFields(value, {
  id: nonBlank, patientId: nonBlank, kind: oneOf('screening_contact', 'assistance'),
  message: text, status: oneOf('open', 'resolved'), createdAt: timestamp,
}, {
  screeningId: nonBlank, taskId: nonBlank, response: text, resolvedAt: timestamp,
  callbackWindow: oneOf(...callbackWindows.map(({ value }) => value)),
})
const event: Check = (value) => hasFields(value, {
  id: nonBlank, patientId: nonBlank, title: nonBlank, occurredAt: timestamp,
}, {
  description: text,
})

export function isClinicState(value: unknown): value is ClinicState {
  return hasFields(value, {
    patients: listOf(patient), clinicians: listOf(clinician), screenings: listOf(screening),
    tasks: listOf(task), prescriptions: listOf(prescription), adherence: listOf(doseLog),
    requests: listOf(request), events: listOf(event),
  })
}

export function isPatientState(value: unknown): value is PatientState {
  return hasFields(value, {
    patient, clinician, screenings: listOf(screening), tasks: listOf(task),
    prescription, doseLogs: listOf(doseLog), requests: listOf(request),
  }, {
    preparationChecks: listOf((item) => hasFields(item, { taskId: nonBlank, item: nonBlank })),
  })
}

function fromJson(raw: string | null): unknown {
  if (raw === null) return undefined
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}

export function createRoleStorage<State>(
  key: string,
  seed: () => State,
  isState: (value: unknown) => value is State,
  getStorage: () => BrowserStorage = () => window.localStorage,
) {
  let current: Snapshot<State> | undefined
  let seedNeedsWrite = false
  let lastPersistedRaw: string | null | undefined
  let hasUnsavedChanges = false

  function load(): Snapshot<State> {
    if (current) return current

    let stored: unknown
    let storageAvailable = true
    try {
      lastPersistedRaw = getStorage().getItem(key)
      stored = fromJson(lastPersistedRaw)
    } catch {
      storageAvailable = false
    }

    if (isState(stored)) {
      current = { state: stored, storageAvailable }
    } else {
      current = { state: seed(), storageAvailable }
      seedNeedsWrite = storageAvailable
    }
    return current
  }

  function save(state: State, preserveUnsaved = true): Snapshot<State> {
    let storageAvailable = true
    try {
      const raw = JSON.stringify(state)
      getStorage().setItem(key, raw)
      lastPersistedRaw = raw
    } catch {
      storageAvailable = false
    }
    seedNeedsWrite = false
    hasUnsavedChanges = !storageAvailable && preserveUnsaved
    current = { state, storageAvailable }
    return current
  }

  function latestSnapshot(snapshot: Snapshot<State>): Snapshot<State> {
    // Keep edits made in memory if a previous write failed.
    if (hasUnsavedChanges) return snapshot

    let raw: string | null
    try {
      raw = getStorage().getItem(key)
    } catch {
      return snapshot
    }
    if (raw === lastPersistedRaw) return snapshot

    const stored = fromJson(raw)
    if (!isState(stored)) return snapshot
    lastPersistedRaw = raw
    seedNeedsWrite = false
    current = { state: stored, storageAvailable: true }
    return current
  }

  return {
    load,
    persistSeed() {
      const snapshot = load()
      if (!seedNeedsWrite) return snapshot
      const latest = latestSnapshot(snapshot)
      return seedNeedsWrite ? save(latest.state, false) : latest
    },
    update(change: StateUpdate<State>) {
      const snapshot = latestSnapshot(load())
      const next = change(snapshot.state)
      return next === snapshot.state ? snapshot : save(next)
    },
    reset() {
      return save(seed())
    },
  }
}

const clinicStorage = createRoleStorage(CLINIC_STORAGE_KEY, makeClinicSeed, isClinicState)
const patientStorage = createRoleStorage(PATIENT_STORAGE_KEY, makePatientSeed, isPatientState)

function useRoleStore<State>(storage: ReturnType<typeof createRoleStorage<State>>) {
  const [snapshot, setSnapshot] = useState(storage.load)

  useEffect(() => {
    setSnapshot(storage.persistSeed())
  }, [storage])

  const setState = useCallback((change: StateUpdate<State>) => {
    setSnapshot(storage.update(change))
  }, [storage])

  const reset = useCallback(() => {
    setSnapshot(storage.reset())
  }, [storage])

  return { ...snapshot, setState, reset }
}

export function useClinicStore() {
  return useRoleStore(clinicStorage)
}

export function usePatientStore() {
  return useRoleStore(patientStorage)
}
