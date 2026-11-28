export type CalendarDate = string

export type Patient = {
  id: string
  name: string
  age: number
  clinicianId: string
}

export type Clinician = {
  id: string
  name: string
  specialty: string
}

export type ScreeningPlan = {
  id: string
  patientId: string
  name: string
  lastCompletedDate?: CalendarDate
  nextDueDate?: CalendarDate
  intervalMonths?: number
  source: string
  clinicianId: string
  active: boolean
}

export type CareTask = {
  id: string
  patientId: string
  kind: 'screening' | 'preparation' | 'diagnostic' | 'followup'
  title: string
  instructions: string
  dueAt: CalendarDate
  ownerId: string
  status: 'pending' | 'reported_complete' | 'verified' | 'cancelled'
  reportedAt?: string
  verifiedAt?: string
  reviewNote?: string
}

export type MedicationInput = {
  name: string
  doseAmount: number
  doseUnit: string
  route?: string
  times: string[]
  startDate: CalendarDate
  durationDays: number
  instructions?: string
}

export type MedicationOrder = MedicationInput & {
  id: string
  prescriptionId: string
}

export type Prescription = {
  id: string
  patientId: string
  clinicianId: string
  issuedAt: CalendarDate
  status: 'active' | 'superseded'
  supersedesId?: string
  medications: MedicationOrder[]
}

export type DoseLog = {
  medicationId: string
  date: CalendarDate
  time: string
  status: 'taken' | 'missed'
  recordedAt: string
}

export const callbackWindows = [
  { value: 'morning', label: 'Səhər (09:00–12:00)' },
  { value: 'afternoon', label: 'Günorta (12:00–15:00)' },
  { value: 'late', label: 'Günortadan sonra (15:00–18:00)' },
] as const

export type CallbackWindow = (typeof callbackWindows)[number]['value']

export type AssistanceRequest = {
  id: string
  patientId: string
  kind: 'screening_contact' | 'assistance'
  screeningId?: string
  taskId?: string
  message: string
  callbackWindow?: CallbackWindow
  status: 'open' | 'resolved'
  createdAt: string
  response?: string
  resolvedAt?: string
}

export type TimelineEvent = {
  id: string
  patientId: string
  title: string
  description?: string
  occurredAt: string
}

export type ClinicState = {
  patients: Patient[]
  clinicians: Clinician[]
  screenings: ScreeningPlan[]
  tasks: CareTask[]
  prescriptions: Prescription[]
  adherence: DoseLog[]
  requests: AssistanceRequest[]
  events: TimelineEvent[]
}

export type PatientState = {
  patient: Patient
  clinician: Clinician
  screenings: ScreeningPlan[]
  tasks: CareTask[]
  prescription: Prescription
  doseLogs: DoseLog[]
  requests: AssistanceRequest[]
  preparationChecks?: { taskId: string; item: string }[]
}

export type ScreeningStatus = 'overdue' | 'today' | 'upcoming' | 'unknown'
export type DoseStatus = 'upcoming' | 'pending' | 'overdue' | 'taken' | 'missed'

export type DoseInstance = {
  medication: MedicationOrder
  date: CalendarDate
  time: string
  status: DoseStatus
}
