# CareLoop — AI implementation brief

## 1. Mission and constraints

Build a polished, functional, demo-ready HealthTech web application for an ideathon. The primary competition category is **early diagnosis (Erkən diaqnoz)**. CareLoop helps patients complete preventive screenings and diagnostic follow-ups on time, then maintains continuity of care through preparation instructions, digital prescriptions and follow-up tasks.

The deadline is extremely tight. Aim for a working vertical slice in 45–60 minutes; polish only after the essential workflow works. Do not turn this into a production hospital management system. Use entirely fictional patient records and synthetic medication data. The demo must not diagnose disease, prescribe medication, determine a patient's clinical readiness, or imply integration with a government or hospital system.

**Target audience:** Azerbaijani private clinics, diagnostic centers and preventive screening programs. Patients use the service for free; the organization is the proposed paying customer. The commercial hypothesis has not yet been validated.

## 2. Instructions for the coding agent

- Inspect the existing repository first, if there is one. Reuse its stack and structure when practical. Otherwise create the app with React, TypeScript and Vite. Use a lightweight component library or straightforward CSS and Lucide icons if available.
- Build immediately; do not spend time on extensive planning, unnecessary abstractions, authentication systems, Docker, cloud infrastructure or external APIs. Use TypeScript and predictable state updates.
- Preferred demo architecture: one small Node/Express API with a JSON-file store (or an existing local database), plus the React frontend. Use a Vite proxy in development and serve the built frontend from the same origin for the demo. This allows a phone scanning a QR code and the desktop dashboard to see shared state. Avoid CORS and separate public ports. Use a simple polling interval of 3–5 seconds or refresh action; no WebSocket is required.
- If a backend threatens the deadline, fall back to localStorage and demonstrate both roles in the same browser. Clearly label that state is not shared across different devices in this mode. Never pretend a QR code opened on another phone can access localStorage from the clinician's browser.
- Ensure the app runs with a documented simple command, e.g. `npm install && npm run dev`, and provide a one-click reset to the seeded demo state. Implement graceful empty states, errors and loading states. Keep all dates generated relative to the current local date and format them in Azerbaijani.
- At the end, run the build, check for TypeScript errors, manually exercise the main flow, and fix broken interactions. Report what is real versus simulated. Do not add scope before all P0 checks pass.

## 3. Product scope and priorities

| Priority | Feature | Expected behavior |
|---|---|---|
| P0 | Preventive screening reminders | Show due, upcoming and overdue screenings based on clinician-approved schedules and recorded examination dates; allow patient to request scheduling/contact, not book an imaginary live appointment. |
| P0 | Diagnostic journey | Clinician assigns an examination with deadline and instructions. Patient views tasks, reports completion or requests assistance. Clinician verifies completion and assigns follow-up when needed. |
| P0 | Digital prescription | Clinician enters structured medication instructions; patient views them, sees today's schedule and marks doses taken or missed. |
| P0 | Clinic dashboard | Surface overdue screenings, unverified diagnostic tasks and assistance requests. See patient-reported dose adherence without presenting it as objectively measured. |
| P0 | Patient portal and QR link | Responsive mobile portal; printed prescription view includes a scannable QR pointing to a demo-only patient/prescription route. |
| P1 | Template selection, printable prescription, simulated notification inbox | Improve the demo if all P0 flows work. A print view can use native browser print CSS; no PDF generator needed. |
| P2 / future | Production notification service, real appointment booking, EMR integrations, verified medical protocols, patient authentication, audit trails | Explain on roadmap only; do not implement today. |

## 4. Screens and navigation

### A. Clinic dashboard — `/clinic`

Desktop-first, with a clean Azerbaijani UI. Show KPI cards for active diagnostic journeys, overdue preventive examinations, pending clinical review and open assistance requests. Include an exception-focused table with fictional patient name, next examination, due date, status, responsible clinician, and action to open details. Filters: all, overdue, awaiting review, needs assistance. Provide a visible demo role switch and reset button. No fake live hospital statistics.

### B. Patient details — `/clinic/patients/:id`

Show patient summary (fictional name, age, clinician), preventive screening plan, diagnostic timeline, prescription and recent events. Actions:

- Add an examination or follow-up: name, due date, instructions, responsible staff member.
- Record the last completed screening date and clinician-selected next due date or recurrence interval. Select from preconfigured templates only if easy to implement.
- Review patient-reported completion; verify completion or return for clarification. Record a fictional result summary or a clinician-entered follow-up request if needed. Do not automatically interpret test results.
- Create/edit a structured prescription, preview the patient schedule and generate the patient link/QR. Avoid silently modifying previously logged doses; for the demo a new prescription can supersede the old one explicitly.
- Respond to and resolve an assistance request.

### C. Patient portal — `/patient/:demoToken`

Mobile-first. Clear large typography, timeline, prominent overdue/due-soon screening cards, upcoming examinations, medication section, and assistance action. Keep navigation simple: `Ana səhifə`, `Müayinələr`, `Dərmanlar` (tabs or sections). Show:

- Screening name, last completed date, next due date, and a short explanation such as `Həkiminiz tərəfindən təyin olunmuş profilaktik müayinə planına əsasən`. Button: `Klinika ilə əlaqə` or `Müayinə üçün müraciət et`; creates a request visible to staff, not a confirmed booking.
- Examination instructions and status. Button: `Tamamladım` (patient-reported, pending verification), and `Dəstək lazımdır`.
- Today's medication schedule, explicit prescribed dose and unit, time, duration, start/end dates, instructions, and day number. Buttons: `Qəbul etdim`, `Buraxdım`, and optionally undo. Show a neutral message for missed doses: follow the doctor's instructions or contact the clinic; do not advise taking a replacement or double dose.
- Notification/reminder inbox with due screenings, approaching deadlines, and dose reminders. It should derive its content from actual demo state. Do not claim that notifications arrive while the browser is closed unless real background push infrastructure exists.
- No app download is required for the basic portal. The demo token is not production authentication. Clearly mark `Demo — yalnız sintetik məlumatlar`.

### D. Digital prescription / print view — `/clinic/prescriptions/:id/print`

A clean, printable prescription with fictional clinician and clinic details, issue date, patient name or demo identifier, medication entries, prescribed dose, timing, duration and instructions. Include a QR code that opens the corresponding demo patient portal or prescription view; use a QR library such as `qrcode` if available. The QR payload is a URL, not medical information. Include a copy-link button. Use the current browser origin to construct the demo URL, and access the clinician interface through the same public origin if sharing the link via VS Code forwarding. A localhost URL will not work from a separate phone. If using a print layout, hide navigation controls in print CSS.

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

Also store Patient, Clinician, Prescription (issuedAt, clinicianId, status, medication orders), AssistanceRequest and simple timeline events. Each patient has an opaque random demo token. Use stable IDs. A repeated click must not create duplicate dose logs or tasks.

### Screening logic

- Use the next due date explicitly set by the clinician; alternatively compute it by adding the clinician-configured interval to a verified last-completed date. Handle month-end boundaries consistently. If there is insufficient information, display `Həkimlə dəqiqləşdirin` rather than inventing a due date.
- Classify as overdue if due date is before today, due today if equal, upcoming otherwise; optionally highlight the next 30 days. A patient-reported examination must not reset the screening clock until staff verify it.
- In the demo, all intervals and screening plans are illustrative and clinician-entered. **Do not hardcode real age-based or sex-based clinical recommendations without a validated, jurisdiction-appropriate source.** The future product may use versioned, clinician-approved guideline rules with exclusions, individual risk factors and shared decision-making. Do not suggest blanket annual tests or unnecessary screening.

### Medication logic

- The doctor supplies the exact dose, unit, medication, times, start date and duration. The application only schedules what is prescribed. Do not infer timing from a drug name or choose dosage automatically.
- Generate dose instances for each prescribed time on each calendar day from start date through `startDate + durationDays - 1`. Use local calendar dates, not UTC midnight slicing. Show an inactive/completed course after the end date; never automatically renew it.
- MVP supports fixed daily schedules only. Complex tapering, as-needed medication, alternate-day dosing and interaction checks are out of scope. Reject missing/invalid dose data, duplicate times or non-positive durations. Future or unrecorded doses are not automatically counted as taken or missed; use a distinct pending/overdue state.
- Label adherence as patient-reported. A missed dose is not a clinical emergency alert and must not generate dose adjustment advice.

## 6. Suggested API (if backend is used)

Keep the API small and pragmatic; exact endpoint names can vary. A simple shared state endpoint and narrowly scoped mutation routes are acceptable for synthetic demo data.

- `GET /api/clinic/dashboard`, `GET /api/clinic/patients/:id`
- `POST /api/clinic/patients/:id/tasks`, `PATCH /api/clinic/tasks/:id`
- `POST /api/clinic/patients/:id/screenings`, `PATCH /api/clinic/screenings/:id`
- `POST /api/clinic/patients/:id/prescriptions`
- `GET /api/patient/:token`, `POST /api/patient/:token/doses`, `POST /api/patient/:token/tasks/:id/report`, `POST /api/patient/:token/requests`
- `POST /api/demo/reset`

Validate that patient token actions target the corresponding demo patient's records. Use synthetic data only, particularly if publicly forwarding the port. Production access control, consent, encryption, audit logging, legal review and revocation of links are not implemented by this prototype. Do not enter real patient or prescription information.

## 7. Seed data and live demonstration

Seed 5–8 fictional patients with several statuses. Make one patient the central demo narrative (e.g. **Aysel Məmmədova**, fictional). Dates should be relative to today so the story remains valid on refresh.

1. Aysel opens her portal and sees an overdue clinician-planned preventive screening (date already passed). She requests an examination; the clinic dashboard shows that request.
2. The clinician assigns a diagnostic examination with preparation instructions and deadline. Patient sees it, requests help or marks it complete; clinic sees pending review, verifies it and manually assigns a follow-up. The story may explain a clinician has identified a result requiring additional assessment; the app itself does not interpret results or diagnose cancer.
3. For the later stage of the fictional care episode, the clinician creates a prescription with synthetic labels `Dərman A` and `Dərman B`, example units and exact times, one 14-day and one 28-day course. Use a visible `Nümunə — tibbi tövsiyə deyil` label. Do not imply these are actual treatments for the screening condition.
4. Open the prescription print view; scan the QR (or click its link) to see the mobile patient portal. Patient marks a dose as taken; clinic sees the updated patient-reported status. Show the follow-up deadline alongside the medication schedule.

If time is very short, seed the later stages and demonstrate transitions between them rather than implementing elaborate visit scheduling. The jury must see at least one real patient action reflected in the clinic view, one clinician action reflected in the patient view, and one calculated due date or medication schedule.

## 8. Visual direction

- Product name: **CareLoop** (working name; not trademark-checked). Modern healthcare SaaS aesthetic: off-white background, dark slate text, teal/emerald accent, restrained use of red/amber for status. Avoid excessive gradients, giant empty hero banners and decorative charts.
- Azerbaijani UI; use `az-Latn-AZ` locale where supported. Use a font with Azerbaijani characters (`ə, ğ, ı, İ, ö, ş, ü, ç`) and test on mobile. Keep terminology consistent: `Pasiyent`, `Profilaktik müayinələr`, `Diaqnostika`, `Rəqəmsal resept`, `Təkrar müayinə`, `Dərman qəbulu`.
- Clinic interface: desktop sidebar, actionable overview, readable table, detail drawer/page. Patient interface: responsive cards, simple bottom navigation or tabs, large touch targets, visible next action.
- Status labels: `Vaxtı keçib`, `Bu gün`, `Gözlənilir`, `Pasiyent tamamladığını bildirib`, `Həkim təsdiqləyib`, `Dəstək tələb olunur`.
- Show the core product immediately; no marketing landing page or real sign-in needed. Do not add image generation or distracting stock photography.

## 9. Acceptance checklist

- [ ] App builds and runs without TypeScript errors; setup is documented.
- [ ] Clinic and patient views load with meaningful fictional data; mobile view is readable.
- [ ] Overdue screening status is calculated from dates; requesting an examination updates clinic view.
- [ ] Clinic can assign an exam/follow-up with deadline and instructions.
- [ ] Patient reports completion; clinic verifies it separately. No automated clinical interpretation.
- [ ] Doctor can create a fixed daily prescription; correct dose/time/date/duration schedule appears in patient view.
- [ ] Marking doses taken/missed changes patient-reported status without duplicate logs; course ends on correct date.
- [ ] Printed prescription/QR link opens corresponding demo portal; separate-device synchronization works if backend deployed, otherwise limitation disclosed.
- [ ] Data survives refresh; reset restores the demo scenario.
- [ ] No button claims real booking, real SMS, real medical clearance or actual delivery of closed-browser notifications unless implemented.

## 10. Non-goals and future validation

CareLoop is an organizational and patient-navigation tool, not a diagnostic device, telemedicine replacement or autonomous prescription engine. No AI feature is required. AI-generated clinical instructions and real medical data are explicitly excluded. The production business case is a hypothesis: validate willingness to pay, existing workflows, medical guideline ownership, privacy and local regulatory requirements with clinicians and clinics. Track screening completion, time from clinician-requested diagnostic follow-up to completion, administrative effort and patient-reported adherence in a future pilot. No clinical outcome or financial savings are proven by this demo.
