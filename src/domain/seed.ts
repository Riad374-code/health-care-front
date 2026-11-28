import { addDays, localDate, localTime } from './logic'
import type {
  CareTask,
  ClinicState,
  Clinician,
  Patient,
  PatientState,
  Prescription,
  ScreeningPlan,
} from './types'

export const PATIENT_TOKEN = 'aysel-demo'

function seedDates(now: Date) {
  const today = localDate(now)
  return {
    day: (offset: number) => addDays(today, offset),
    timestamp(offset: number, hour = 10, minute = 0) {
      const time = new Date(now)
      time.setDate(time.getDate() + offset)
      time.setHours(hour, minute, 0, 0)
      return time.toISOString()
    },
  }
}

function makeAysel(): Patient {
  return { id: 'aysel', name: 'Aysel Məmmədova', age: 42, clinicianId: 'leyla' }
}

function makeLeyla(): Clinician {
  return { id: 'leyla', name: 'Dr. Leyla Ağayeva', specialty: 'Ailə həkimi' }
}

function makeAyselScreenings(now: Date): ScreeningPlan[] {
  const { day } = seedDates(now)
  return [
    {
      id: 'aysel-preventive', patientId: 'aysel', name: 'Profilaktik baxış',
      lastCompletedDate: day(-195), nextDueDate: day(-7), source: 'Həkimin nümunə planı',
      clinicianId: 'leyla', active: true,
    },
    {
      id: 'aysel-checkup', patientId: 'aysel', name: 'Planlı nəzarət müayinəsi',
      lastCompletedDate: day(-70), nextDueDate: day(18), source: 'Həkimin nümunə planı',
      clinicianId: 'leyla', active: true,
    },
  ]
}

function makeAyselPrescription(id: string, now: Date): Prescription {
  const { day } = seedDates(now)
  // Keep one sample dose ready to log even when the demo is opened early.
  const clock = localTime(now)
  const morning = clock < '09:00' ? clock : '09:00'
  return {
    id, patientId: 'aysel', clinicianId: 'leyla', issuedAt: day(-3), status: 'active',
    medications: [
      {
        id: `${id}-a`, prescriptionId: id, name: 'Dərman A', doseAmount: 1, doseUnit: 'tablet',
        times: [morning, '21:00'], startDate: day(-3), durationDays: 14,
        instructions: 'Nümunə qəbulu üçün reseptdə qeyd edilən saatlara baxın.',
      },
      {
        id: `${id}-b`, prescriptionId: id, name: 'Dərman B', doseAmount: 2, doseUnit: 'ml',
        times: ['14:00'], startDate: day(-3), durationDays: 28,
        instructions: 'Nümunə göstərişi. Qəbul cədvəlindəki dozanı yoxlayın.',
      },
    ],
  }
}

function makeAyselTasks(now: Date): CareTask[] {
  const { day } = seedDates(now)
  return [
    {
      id: 'aysel-preparation', patientId: 'aysel', kind: 'preparation',
      title: 'Müayinəyə hazırlıq',
      instructions: 'Əvvəlki müayinə sənədlərinizi hazırlayın. Müayinənin vaxtını və yerini klinika ilə dəqiqləşdirin.',
      dueAt: day(1), ownerId: 'leyla', status: 'pending',
    },
    {
      id: 'aysel-diagnostic', patientId: 'aysel', kind: 'diagnostic',
      title: 'Diaqnostik müayinə',
      instructions: 'Klinikaya yaxınlaşanda qeydiyyata müayinənin adını bildirin. Suallarınız olarsa, dəstək bölməsinə baxın.',
      dueAt: day(3), ownerId: 'leyla', status: 'pending',
    },
    {
      id: 'aysel-followup', patientId: 'aysel', kind: 'followup',
      title: 'Təkrar müayinə', instructions: 'Əvvəlki müayinənin sənədlərini həkimlə görüşə gətirin.',
      dueAt: day(10), ownerId: 'leyla', status: 'pending',
    },
  ]
}

export function makePatientSeed(now = new Date()): PatientState {
  const { day, timestamp } = seedDates(now)
  const prescription = makeAyselPrescription('rx-aysel-patient', now)
  return {
    patient: makeAysel(),
    clinician: makeLeyla(),
    screenings: makeAyselScreenings(now),
    tasks: makeAyselTasks(now),
    prescription,
    doseLogs: [
      { medicationId: 'rx-aysel-patient-b', date: day(-2), time: '14:00', status: 'taken', recordedAt: timestamp(-2, 14, 5) },
    ],
    requests: [],
  }
}

export function makeClinicSeed(now = new Date()): ClinicState {
  const { day, timestamp } = seedDates(now)
  const ayselTasks = makeAyselTasks(now)
  const ayselPrescription = makeAyselPrescription('rx-aysel-demo', now)

  return {
    patients: [
      makeAysel(),
      { id: 'nigar', name: 'Nigar Əliyeva', age: 36, clinicianId: 'leyla' },
      { id: 'elvin', name: 'Elvin Həsənov', age: 51, clinicianId: 'kamran-doc' },
      { id: 'fidan', name: 'Fidan Quliyeva', age: 29, clinicianId: 'ramin' },
      { id: 'murad', name: 'Murad Səfərov', age: 47, clinicianId: 'kamran-doc' },
      { id: 'leyli', name: 'Leyli İbrahimova', age: 56, clinicianId: 'ramin' },
    ],
    clinicians: [
      makeLeyla(),
      { id: 'kamran-doc', name: 'Dr. Kamran Rzayev', specialty: 'Terapevt' },
      { id: 'ramin', name: 'Dr. Ramin Qasımov', specialty: 'Diaqnostika' },
    ],
    screenings: [
      ...makeAyselScreenings(now),
      {
        id: 'nigar-preventive', patientId: 'nigar', name: 'Profilaktik baxış',
        lastCompletedDate: day(-90), nextDueDate: day(0), source: 'Həkimin nümunə planı',
        clinicianId: 'leyla', active: true,
      },
      {
        id: 'elvin-preventive', patientId: 'elvin', name: 'Planlı nəzarət müayinəsi',
        lastCompletedDate: day(-110), nextDueDate: day(-3), source: 'Həkimin nümunə planı',
        clinicianId: 'kamran-doc', active: true,
      },
      {
        id: 'fidan-preventive', patientId: 'fidan', name: 'Profilaktik baxış',
        lastCompletedDate: day(-70), nextDueDate: day(20), source: 'Həkimin nümunə planı',
        clinicianId: 'ramin', active: true,
      },
      {
        id: 'murad-preventive', patientId: 'murad', name: 'Planlı nəzarət müayinəsi',
        lastCompletedDate: day(0), intervalMonths: 1, source: 'Həkimin nümunə planı',
        clinicianId: 'kamran-doc', active: true,
      },
      {
        id: 'leyli-preventive', patientId: 'leyli', name: 'Profilaktik baxış',
        source: 'Həkimin nümunə planı', clinicianId: 'ramin', active: true,
      },
    ],
    tasks: [
      ...ayselTasks,
      {
        id: 'aysel-reported-exam', patientId: 'aysel', kind: 'diagnostic', title: 'İlkin diaqnostik baxış',
        instructions: 'Əvvəlki müayinə qeydlərini görüş üçün hazırlayın.', dueAt: day(-1),
        ownerId: 'leyla', status: 'reported_complete', reportedAt: timestamp(-1, 14),
      },
      {
        id: 'nigar-diagnostic', patientId: 'nigar', kind: 'diagnostic', title: 'Diaqnostik müayinə',
        instructions: 'Qeydiyyat məlumatlarını görüşdən öncə dəqiqləşdirin.', dueAt: day(4),
        ownerId: 'leyla', status: 'pending',
      },
      {
        id: 'elvin-followup', patientId: 'elvin', kind: 'followup', title: 'Təkrar müayinə',
        instructions: 'Əvvəlki qeydləri görüşə gətirin.', dueAt: day(6),
        ownerId: 'kamran-doc', status: 'pending',
      },
      {
        id: 'fidan-diagnostic', patientId: 'fidan', kind: 'diagnostic', title: 'Diaqnostik baxış',
        instructions: 'Nümunə müayinə qeydini nəzərdən keçirin.', dueAt: day(1),
        ownerId: 'ramin', status: 'reported_complete', reportedAt: timestamp(-1, 16),
      },
      {
        id: 'murad-diagnostic', patientId: 'murad', kind: 'diagnostic', title: 'Diaqnostik baxış',
        instructions: 'Görüşün yerini klinika ilə dəqiqləşdirin.', dueAt: day(0),
        ownerId: 'kamran-doc', status: 'pending',
      },
      {
        id: 'leyli-diagnostic', patientId: 'leyli', kind: 'diagnostic', title: 'Əvvəlki diaqnostik baxış',
        instructions: 'Görüş məlumatlarını yoxlayın.', dueAt: day(-5), ownerId: 'ramin',
        status: 'verified', reportedAt: timestamp(-5), verifiedAt: timestamp(-4),
      },
    ],
    prescriptions: [ayselPrescription],
    adherence: [
      { medicationId: 'rx-aysel-demo-a', date: day(-1), time: '21:00', status: 'taken', recordedAt: timestamp(-1, 21, 10) },
      { medicationId: 'rx-aysel-demo-b', date: day(-1), time: '14:00', status: 'missed', recordedAt: timestamp(-1, 16) },
    ],
    requests: [
      {
        id: 'clinic-aysel-screening-request', patientId: 'aysel', kind: 'screening_contact',
        screeningId: 'aysel-preventive', status: 'open', createdAt: timestamp(-2, 11),
        callbackWindow: 'afternoon',
        message: 'Pasiyent profilaktik baxış üçün klinika ilə əlaqə saxlamaq istəyir.',
      },
      {
        id: 'clinic-aysel-help', patientId: 'aysel', kind: 'assistance', taskId: 'aysel-diagnostic',
        status: 'open', createdAt: timestamp(-1, 9),
        message: 'Pasiyent müayinəyə hansı sənədləri gətirəcəyini dəqiqləşdirmək istəyir.',
      },
      {
        id: 'clinic-elvin-help', patientId: 'elvin', kind: 'assistance', taskId: 'elvin-followup',
        status: 'open', createdAt: timestamp(-1, 11),
        message: 'Pasiyent növbəti müayinənin yerini dəqiqləşdirmək istəyir.',
      },
    ],
    events: [
      {
        id: 'aysel-event-report', patientId: 'aysel', title: 'Pasiyent tamamladığını bildirib',
        description: 'İlkin diaqnostik baxış üzrə nümunə bildiriş.', occurredAt: timestamp(-1, 14),
      },
      {
        id: 'aysel-event-contact', patientId: 'aysel', title: 'Profilaktik müayinə üçün müraciət',
        description: 'Klinika panelində əvvəlcədən yüklənmiş nümunə müraciət.', occurredAt: timestamp(-2, 11),
      },
      { id: 'aysel-event-rx', patientId: 'aysel', title: 'Nümunə rəqəmsal resept yaradılıb', occurredAt: timestamp(-3) },
    ],
  }
}
