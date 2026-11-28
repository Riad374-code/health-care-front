import type {
  CalendarDate,
  DoseInstance,
  DoseLog,
  MedicationInput,
  MedicationOrder,
  ScreeningPlan,
  ScreeningStatus,
} from './types'

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const dayMs = 86_400_000
const dateFormatter = new Intl.DateTimeFormat('az-Latn-AZ', {
  dateStyle: 'long',
  timeZone: 'UTC',
})
const hasAzerbaijaniMonthNames = dateFormatter
  .formatToParts(new Date(Date.UTC(2000, 10, 1)))
  .some(({ type, value }) => type === 'month' && value.toLowerCase() === 'noyabr')
const monthNames = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr',
]

function dateText(year: number, month: number, day: number): CalendarDate {
  if (!Number.isInteger(year) || year < 1 || year > 9999) return ''
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// Encode calendar fields on a uniform day grid. Browser-local clock values are
// extracted separately, so calendar arithmetic is independent of DST shifts.
function dateFromFields(year: number, monthIndex: number, day: number): Date {
  const date = new Date(0)
  date.setUTCFullYear(year, monthIndex, day)
  return date
}

function dateOnGrid(value: CalendarDate): Date | undefined {
  if (!datePattern.test(value)) return undefined
  const [year, month, day] = value.split('-').map(Number)
  const date = dateFromFields(year, month - 1, day)
  if (value === gridDateText(date)) return date
  return undefined
}

function gridDateText(date: Date): CalendarDate {
  return dateText(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

export function isCalendarDate(value: unknown): value is CalendarDate {
  return typeof value === 'string' && dateOnGrid(value) !== undefined
}

export function isClockTime(value: unknown): value is string {
  return typeof value === 'string' && timePattern.test(value)
}

export function localDate(now = new Date()): CalendarDate {
  return dateText(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

export function localTime(now = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

export function addDays(value: CalendarDate, days: number): CalendarDate {
  const date = dateOnGrid(value)
  if (!date || !Number.isSafeInteger(days)) return ''
  date.setUTCDate(date.getUTCDate() + days)
  return gridDateText(date)
}

function addMonths(value: CalendarDate, months: number): CalendarDate {
  const date = dateOnGrid(value)
  if (!date || !Number.isSafeInteger(months)) return ''
  const targetMonth = date.getUTCMonth() + months
  const year = date.getUTCFullYear()
  const lastDay = dateFromFields(year, targetMonth + 1, 0).getUTCDate()
  return gridDateText(dateFromFields(year, targetMonth, Math.min(lastDay, date.getUTCDate())))
}

export function formatDate(value: CalendarDate): string {
  const date = dateOnGrid(value)
  if (!date) return '—'
  // Some browser builds resolve Azerbaijani but display placeholder month names.
  if (!hasAzerbaijaniMonthNames) {
    return `${date.getUTCDate()} ${monthNames[date.getUTCMonth()]} ${date.getUTCFullYear()}`
  }
  return dateFormatter.format(date)
}

export function formatTimestamp(value: string): string {
  const timestamp = new Date(value)
  return Number.isFinite(timestamp.getTime())
    ? `${formatDate(localDate(timestamp))} · ${localTime(timestamp)}`
    : '—'
}

export function screeningDueDate(plan: ScreeningPlan): CalendarDate | undefined {
  if (!plan.active) return undefined
  if (isCalendarDate(plan.nextDueDate)) return plan.nextDueDate
  if (!plan.lastCompletedDate || !plan.intervalMonths || plan.intervalMonths < 1) return undefined
  return addMonths(plan.lastCompletedDate, plan.intervalMonths) || undefined
}

export function screeningStatus(plan: ScreeningPlan, today: CalendarDate): ScreeningStatus {
  const due = screeningDueDate(plan)
  if (!due) return 'unknown'
  if (due < today) return 'overdue'
  if (due === today) return 'today'
  return 'upcoming'
}

export function courseEnd(order: Pick<MedicationInput, 'startDate' | 'durationDays'>): CalendarDate {
  if (!Number.isSafeInteger(order.durationDays) || order.durationDays < 1) return ''
  return addDays(order.startDate, order.durationDays - 1)
}

export function courseDay(
  order: Pick<MedicationInput, 'startDate' | 'durationDays'>,
  value: CalendarDate,
): number | null {
  const end = courseEnd(order)
  if (!end || value < order.startDate || value > end) return null
  const day = dateOnGrid(value)
  const start = dateOnGrid(order.startDate)
  return day && start ? (day.getTime() - start.getTime()) / dayMs + 1 : null
}

function doseKey(medicationId: string, date: CalendarDate, time: string): string {
  return `${medicationId}:${date}:${time}`
}

export function dailyDoses(
  orders: readonly MedicationOrder[],
  date: CalendarDate,
  logs: readonly DoseLog[],
  now = new Date(),
): DoseInstance[] {
  const today = localDate(now)
  const clock = localTime(now)
  const byDose = new Map(logs.map((log) => [doseKey(log.medicationId, log.date, log.time), log.status]))
  const current = `${today}T${clock}`
  return orders
    .filter((medication) => courseDay(medication, date) !== null)
    .flatMap((medication) => medication.times.map((time): DoseInstance => {
      const due = `${date}T${time}`
      const status = byDose.get(doseKey(medication.id, date, time))
        ?? (due > current ? 'upcoming' : due === current ? 'pending' : 'overdue')
      return { medication, date, time, status }
    }))
    .sort((left, right) => left.time.localeCompare(right.time))
}

export function recordDose(
  logs: DoseLog[],
  input: Omit<DoseLog, 'recordedAt'>,
  now = new Date(),
): DoseLog[] {
  const index = logs.findIndex((log) => (
    log.medicationId === input.medicationId && log.date === input.date && log.time === input.time
  ))
  if (logs[index]?.status === input.status) return logs
  const entry = { ...input, recordedAt: now.toISOString() }
  if (index === -1) return [...logs, entry]
  return logs.map((log, logIndex) => logIndex === index ? entry : log)
}

export function validateMedication(input: MedicationInput): string[] {
  const errors: string[] = []
  if (!input.name.trim()) errors.push('Dərmanın adını daxil edin.')
  if (!Number.isFinite(input.doseAmount) || input.doseAmount <= 0) {
    errors.push('Doza sıfırdan böyük olmalıdır.')
  }
  if (!input.doseUnit.trim()) errors.push('Doza vahidini daxil edin.')
  if (!input.times.length || input.times.some((time) => !isClockTime(time))) {
    errors.push('Qəbul saatını düzgün daxil edin (SS:DD).')
  }
  if (new Set(input.times).size !== input.times.length) errors.push('Qəbul saatları təkrarlanmamalıdır.')
  if (!isCalendarDate(input.startDate)) errors.push('Düzgün başlanğıc tarixi seçin.')
  if (!Number.isSafeInteger(input.durationDays) || input.durationDays <= 0) {
    errors.push('Müddəti müsbət tam gün sayı ilə daxil edin.')
  } else if (isCalendarDate(input.startDate) && !courseEnd(input)) {
    errors.push('Müddət təqvim üzrə etibarlı bitmə tarixi verməlidir.')
  }
  return errors
}

export function newId(prefix: string): string {
  const parts = globalThis.crypto.getRandomValues(new Uint32Array(4))
  return `${prefix}-${Array.from(parts, (part) => part.toString(36)).join('-')}`
}
