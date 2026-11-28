# CareLoop — AI implementation brief (frontend-only ideathon prototype)

## 1. Mission and constraints

Build a polished, functional, demo-ready HealthTech frontend prototype consisting of a mobile patient web app and a desktop doctor dashboard for an ideathon. The primary competition category is **early diagnosis (Erkən diaqnoz)**. CareLoop helps patients complete preventive screenings and diagnostic follow-ups on time, then maintains continuity of care through preparation instructions, digital prescriptions and follow-up tasks.

The deadline is extremely tight. Aim for a working vertical slice in 45–60 minutes; polish only after the essential workflow works. Do not turn this into a production hospital management system. Use entirely fictional patient records and synthetic medication data. The demo must not diagnose disease, prescribe medication, determine a patient's clinical readiness, or imply integration with a government or hospital system.

**Target audience:** Azerbaijani private clinics, diagnostic centers and preventive screening programs. Patients use the service for free; the organization is the proposed paying customer. The commercial hypothesis has not yet been validated.

## 2. Instructions for the coding agent

- Inspect the existing repository first, if there is one. Reuse its stack and structure when practical. Otherwise create the app with React, TypeScript and Vite. Use a lightweight component library or straightforward CSS and Lucide icons if available.
- Build immediately; do not spend time on extensive planning, unnecessary abstractions, authentication systems, Docker, cloud infrastructure or external APIs. Use TypeScript and predictable state updates.
- **Mandatory architecture: frontend only.** Use a single React + TypeScript + Vite project with two independently functioning interfaces: a mobile-first, native-app-like patient web app and a desktop-first doctor dashboard. No backend, API server, database, authentication, cross-device communication, shared state, polling, or WebSockets. Do not build a native iOS/Android app today.
- Each interface has its own fictional seed data and independent localStorage namespace (e.g. `careloop-patient-v1` and `careloop-clinic-v1`). Neither interface reads or modifies the other's state. Seed both with a consistent fictional patient story, but do not synchronize changes even in the same browser. Provide a simple landing/role selector or direct routes so both interfaces can be demonstrated independently.
- Demonstrate the intended future connection through matching preloaded scenarios, not fake live updates. A prescription QR may open a static, preseeded patient prescription demo route on the same public site; it must not pretend to transfer newly entered clinician data. Clearly identify all simulated cross-role interactions and notifications.
- Ensure the app runs with a documented simple command, e.g. `npm install && npm run dev`, and provide a one-click reset to the seeded demo state. Implement graceful empty states, errors and loading states. Keep all dates generated relative to the current local date and format them in Azerbaijani.
- At the end, run the build, check for TypeScript errors, manually exercise the main flow, and fix broken interactions. Report what is real versus simulated. Do not add scope before all P0 checks pass.

## 3. Product scope and priorities

| Priority | Feature | Expected behavior |
|---|---|---|
| P0 | Preventive screening reminders | Show due, upcoming and overdue screenings based on clinician-approved schedules and recorded examination dates; allow patient to request scheduling/contact, not book an imaginary live appointment. |
| P0 | Diagnostic journey | Clinician assigns an examination with deadline and instructions. Patient views tasks, reports completion or requests assistance. Clinician verifies completion and assigns follow-up when needed. |
| P0 | Digital prescription | Clinician enters structured medication instructions; patient views them, sees today's schedule and marks doses taken or missed. |
| P0 | Clinic dashboard | Surface overdue screenings, unverified diagnostic tasks and assistance requests. See patient-reported dose adherence without presenting it as objectively measured. |
| P0 | Patient app and QR example | Native-app-like mobile web interface; printable prescription includes a QR pointing to a preseeded demo-only patient/prescription route. |
| P1 | Template selection, printable prescription, simulated notification inbox | Improve the demo if all P0 flows work. A print view can use native browser print CSS; no PDF generator needed. |
| P2 / future | Native patient app, backend and cross-device synchronization, production notification service, real appointment booking, EMR integrations, verified medical protocols, patient authentication, audit trails | Explain on roadmap only; do not implement today. |

## 4. Screens and navigation

### A. Clinic dashboard — `/clinic`

Desktop-first, with a clean Azerbaijani UI. Show KPI cards for active diagnostic journeys, overdue preventive examinations, pending clinical review and open assistance requests. Include an exception-focused table with fictional patient name, next examination, due date, status, responsible clinician, and action to open details. Filters: all, overdue, awaiting review, needs assistance. Provide a visible demo role switch and reset button. No fake live hospital statistics.

### B. Patient details — `/clinic/patients/:id`

Show patient summary (fictional name, age, clinician), preventive screening plan, diagnostic timeline, prescription and recent events. Actions:

- Add an examination or follow-up: name, due date, instructions, responsible staff member.
- Record the last completed screening date and clinician-selected next due date or recurrence interval. Select from preconfigured templates only if easy to implement.
- Review patient-reported completion; verify completion or return for clarification. Record a fictional result summary or a clinician-entered follow-up request if needed. Do not automatically interpret test results.
- Create/edit a structured prescription, preview the calculated schedule within the doctor dashboard, and display a QR for the preloaded patient prescription example. Newly created prescriptions are not transferred to the patient app. Avoid silently modifying previously logged doses; for the demo a new prescription can supersede the old one explicitly.
- Respond to and resolve a preseeded assistance request locally. No message is sent to the patient.

### C. Patient portal — `/patient/:demoToken`

Mobile-first, designed primarily for a 390px-wide smartphone viewport, with native-app-like bottom navigation, safe-area spacing and large touch targets. No native build or app-store deployment. Clear large typography, timeline, prominent overdue/due-soon screening cards, upcoming examinations, medication section, and assistance action. Keep navigation simple: `Ana səhifə`, `Müayinələr`, `Dərmanlar` (tabs or sections). Show:

- Screening name, last completed date, next due date, and a short explanation such as `Həkiminiz tərəfindən təyin olunmuş profilaktik müayinə planına əsasən`. Button: `Klinika ilə əlaqə` or `Müayinə üçün müraciət et`; records a local demo request, not a confirmed booking or a message actually delivered to staff.
- Examination instructions and status. Button: `Tamamladım` (patient-reported, pending verification), and `Dəstək lazımdır`.
- Today's medication schedule, explicit prescribed dose and unit, time, duration, start/end dates, instructions, and day number. Buttons: `Qəbul etdim`, `Buraxdım`, and optionally undo. Show a neutral message for missed doses: follow the doctor's instructions or contact the clinic; do not advise taking a replacement or double dose.
- Notification/reminder inbox with due screenings, approaching deadlines, and dose reminders. It should derive its content from actual demo state. Do not claim that notifications arrive while the browser is closed unless real background push infrastructure exists.
- No app download is required for the basic portal. The demo token is a static fictional route identifier, not production authentication. Patient actions are stored locally only and never reach the clinic dashboard. Clearly mark `Demo — yalnız sintetik məlumatlar`.

### D. Digital prescription / print view — `/clinic/prescriptions/:id/print`

A clean, printable prescription with fictional clinician and clinic details, issue date, patient name or demo identifier, medication entries, prescribed dose, timing, duration and instructions. Include a QR code that opens a preseeded demo patient prescription view; use a QR library such as `qrcode` if available. The QR payload is a URL, not medical information. Include a copy-link button. Use the current browser origin to construct the URL. A localhost URL will not work from a separate phone; use a publicly forwarded Vite origin if demonstrating on a phone. The route loads bundled sample data, not newly created prescriptions or desktop state. Label the QR as a demo example. If using a print layout, hide navigation controls in print CSS.

## 5. Core data model (adapt to the project)

```ts
type ScreeningPlan = {
  id: string; patientId: string; name: string;
  lastCompletedDate?: string; nextDueDate?: string;
  intervalMonths?: number; // explicitly clinician-approved, optional
  source: string; // e.g. clinician-configured demo plan
  clinicianId: string; active: boolean;
};

type CareTask = {
  id: string; patientId: string;
  kind: 'screening' | 'preparation' | 'diagnostic' | 'followup';
  title: string; instructions: string; dueAt: string;
  ownerId: string;
  status: 'pending' | 'reported_complete' | 'verified' | 'cancelled';
  reportedAt?: string; verifiedAt?: string;
};

type MedicationOrder = {
  id: string; prescriptionId: string; name: string;
  doseAmount: number; doseUnit: string; route?: string;
  times: string[]; // explicitly prescribed local clock times, e.g. ['09:00','21:00']
  startDate: string; durationDays: number;
  instructions?: string;
};

type DoseLog = {
  medicationId: string; date: string; time: string;
  status: 'taken' | 'missed'; recordedAt: string;
};
```

Also store Patient, Clinician, Prescription (issuedAt, clinicianId, status, medication orders), AssistanceRequest and simple timeline events. Use stable fictional route identifiers for bundled patient examples. Use stable IDs. A repeated click must not create duplicate dose logs or tasks.

### Screening logic

- Use the next due date explicitly set by the clinician; alternatively compute it by adding the clinician-configured interval to a verified last-completed date. Handle month-end boundaries consistently. If there is insufficient information, display `Həkimlə dəqiqləşdirin` rather than inventing a due date.
- Classify as overdue if due date is before today, due today if equal, upcoming otherwise; optionally highlight the next 30 days. A patient-reported examination must not reset the screening clock. Only the clinician-side local verification flow may update its own screening plan; it does not update the separate patient app.
- In the demo, all intervals and screening plans are illustrative and clinician-entered. **Do not hardcode real age-based or sex-based clinical recommendations without a validated, jurisdiction-appropriate source.** The future product may use versioned, clinician-approved guideline rules with exclusions, individual risk factors and shared decision-making. Do not suggest blanket annual tests or unnecessary screening.

### Medication logic

- The doctor supplies the exact dose, unit, medication, times, start date and duration. The application only schedules what is prescribed. Do not infer timing from a drug name or choose dosage automatically.
- Generate dose instances for each prescribed time on each calendar day from start date through `startDate + durationDays - 1`. Use local calendar dates, not UTC midnight slicing. Show an inactive/completed course after the end date; never automatically renew it.
- MVP supports fixed daily schedules only. Complex tapering, as-needed medication, alternate-day dosing and interaction checks are out of scope. Reject missing/invalid dose data, duplicate times or non-positive durations. Future or unrecorded doses are not automatically counted as taken or missed; use a distinct pending/overdue state.
- Label adherence as patient-reported. A missed dose is not a clinical emergency alert and must not generate dose adjustment advice.

## 6. Frontend architecture and persistence

- Routes: `/` (role selector), `/clinic`, `/clinic/patients/:id`, `/clinic/prescriptions/:id/print`, `/patient/:demoToken` and optionally `/patient/:demoToken/prescription`.
- Keep shared TypeScript types, pure date/scheduling utilities, UI primitives and fictional seed definitions. Keep patient and clinic state stores separate; sharing code does not mean sharing mutable records.
- Patient store: local dose logs, task completion reports, assistance requests and screening contact requests. Doctor store: local patient records, screening plans, assigned tasks, review statuses, prescriptions and seeded assistance requests.
- Persist each store independently in localStorage; reset each interface to its own original seed data. Use an in-memory fallback if storage is unavailable.
- Simulate notifications with an in-app inbox derived from local dates and tasks. No real SMS, push, email or background delivery.
- Use a static QR link to an existing bundled patient example. No medical data in QR payload; no dynamic transfer. Add a clickable equivalent for the desktop demo.
- Do not implement any network API, real integration, account registration, or database. For production, these would require secure authentication, consent, privacy safeguards, audit logs, and regulatory review. Never enter real patient information.

## 7. Seed data and live demonstration

Seed 5–8 fictional patients with several statuses. Make one patient the central demo narrative (e.g. **Aysel Məmmədova**, fictional). Dates should be relative to today so the story remains valid on refresh.

1. **Patient app:** Aysel opens her mobile portal and sees an overdue clinician-planned preventive screening. She requests an examination locally and sees a confirmation clearly marked as simulated, not a booking.
2. **Doctor dashboard:** Open the separately seeded clinic view, where the corresponding fictional screening request is already present. Assign an examination with preparation instructions and deadline, review a preseeded completion report, and manually assign a diagnostic follow-up. These are local changes only.
3. **Patient app:** Open the preseeded diagnostic pathway, review preparation instructions, mark a task complete or request help. Demonstrate the patient-side status change without claiming the doctor has received it.
4. **Doctor dashboard:** Create a structured sample prescription with synthetic labels `Dərman A` and `Dərman B`, example units and exact times, one 14-day and one 28-day course. Preview the calculated schedule and printable prescription locally. Use `Nümunə — tibbi tövsiyə deyil`. Do not imply these are actual treatments for the screening condition.
5. **Patient app:** Open the bundled sample prescription via its static QR or direct route. Show the medication schedule and reminders, mark a dose taken or missed, and show the local progress update and follow-up deadline.

Explain to the jury that these are independently working prototypes of the two interfaces, using matching fictional scenarios. Synchronization and live notification delivery are future production features. Prioritize real local interactions, date calculations and a polished mobile UI over integration.

## 8. Visual direction

- Product name: **CareLoop** (working name; not trademark-checked). Modern healthcare SaaS aesthetic: off-white background, dark slate text, teal/emerald accent, restrained use of red/amber for status. Avoid excessive gradients, giant empty hero banners and decorative charts.
- Azerbaijani UI; use `az-Latn-AZ` locale where supported. Use a font with Azerbaijani characters (`ə, ğ, ı, İ, ö, ş, ü, ç`) and test on mobile. Keep terminology consistent: `Pasiyent`, `Profilaktik müayinələr`, `Diaqnostika`, `Rəqəmsal resept`, `Təkrar müayinə`, `Dərman qəbulu`.
- Clinic interface: desktop sidebar, actionable overview, readable table, detail drawer/page. Patient interface: responsive cards, simple bottom navigation or tabs, large touch targets, visible next action.
- Status labels: `Vaxtı keçib`, `Bu gün`, `Gözlənilir`, `Pasiyent tamamladığını bildirib`, `Həkim təsdiqləyib`, `Dəstək tələb olunur`.
- Show the core product immediately; no marketing landing page or real sign-in needed. Do not add image generation or distracting stock photography.

## 9. Acceptance checklist

- [ ] App builds and runs without TypeScript errors; setup and demo routes are documented.
- [ ] Desktop doctor dashboard and mobile patient web app each load independently with meaningful fictional data.
- [ ] Patient interface looks and behaves like a mobile app at phone width; doctor interface is optimized for desktop.
- [ ] Overdue screening status is calculated from dates; requesting an examination updates only patient-side local state.
- [ ] Clinic can assign examinations and follow-ups with deadlines and instructions and review preseeded completion reports.
- [ ] Patient can independently report completion and request assistance. No automated clinical interpretation or simulated delivery presented as real.
- [ ] Doctor can create a fixed daily prescription and preview its dose/time/date/duration schedule locally.
- [ ] Patient's preseeded prescription displays a calculated schedule; marking doses taken/missed updates only local status without duplicate logs; course ends on the correct date.
- [ ] Printable prescription and static example QR/direct link work; QR opens bundled demo data, not newly created clinic data.
- [ ] Each interface persists its own state after refresh and can reset to its own seed data; no shared mutable state or backend.
- [ ] No button claims real booking, real SMS, live cross-interface synchronization, actual message delivery, medical clearance or closed-browser notifications.

## 10. Non-goals and future validation

CareLoop is an organizational and patient-navigation tool, not a diagnostic device, telemedicine replacement or autonomous prescription engine. No AI feature is required. AI-generated clinical instructions and real medical data are explicitly excluded. The production business case is a hypothesis: validate willingness to pay, existing workflows, medical guideline ownership, privacy and local regulatory requirements with clinicians and clinics. Track screening completion, time from clinician-requested diagnostic follow-up to completion, administrative effort and patient-reported adherence in a future pilot. No clinical outcome or financial savings are proven by this demo.
