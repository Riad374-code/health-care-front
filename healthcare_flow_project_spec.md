# Smart Patient Flow & Clinical Pre-Visit Planning

**Project specification — ideathon prototype**  
**Version:** 1.0  
**Date:** 28 November 2026  
**Status:** Working product and technical specification; implementation choices are proposals unless marked as agreed  
**Primary setting:** State-funded hospitals and outpatient clinics in Azerbaijan  
**Documentation language:** English; patient-facing UI and printed receipt should default to Azerbaijani

> **One-sentence concept:** Extend the existing e-Tabib/mygov appointment and hospital check-in journey with clinician-approved pre-visit tasks and an adaptive, live-updated itinerary that helps patients complete the right services in the right order with less unnecessary waiting.

---

## 1. Executive summary

Patients in Azerbaijani public hospitals already have a booking/check-in/reception journey. Our project **does not replace that journey**. Instead, it introduces a new coordination layer:

1. When a patient books an appointment, they indicate whether the visit concerns a specific problem or a routine annual/biennial check-up, and may provide relevant details.
2. A proposed integration forwards the appointment and intake data to our system ahead of the visit.
3. An AI-assisted component drafts **possible** preliminary tests, examinations, or preparation steps.
4. A doctor or appropriately authorized clinician reviews, modifies, approves, or rejects those suggestions. Assistants may support the review according to their permissions, but cannot independently authorize medical orders unless legally qualified and authorized.
5. On arrival, the patient follows the existing terminal activation and reception process. Reception issues the usual paper receipt, **augmented with a task/order table and an additional QR code**.
6. The paper gives a practical itinerary calculated from service dependencies, current department loads, and expected service durations. The new QR opens a live itinerary that can adjust when conditions change.
7. Walk-in patients use a faster parallel review pathway while waiting for reception; if review is not completed in time, the existing care pathway continues without unsafe automatic instructions.

The product's distinctive value is **clinician-controlled pre-visit planning plus operationally optimized movement through the hospital**, not autonomous diagnosis or simply another queue ticket.

### Intended outcomes

- Reduce unnecessary waiting between approved services.
- Help appropriate tests or preparation happen before the relevant consultation **when clinically permissible**.
- Make waiting times and the next destination visible to patients.
- Help staff distribute workload and respond to busy departments.
- Preserve the hospital's existing appointment, identity verification, and clinical decision authority.

**Not a promise:** We cannot guarantee a shorter visit for every patient. The MVP should demonstrate how an optimized itinerary can reduce estimated elapsed time under defined simulated conditions.

---

## 2. Existing hospital journey vs. our additions

The following description of codes, terminals, and receipts reflects the team's observed/current workflow and supplied receipt reference. Specific details may vary by institution and require confirmation before any real deployment.

| Step | Existing journey, as described by the team | Proposed addition |
|---|---|---|
| Appointment | Patient reserves a doctor/time via e-Tabib or mygov, usually for a following day, and receives a five-character code | Ask the visit purpose and forward booking/intake information to our service |
| Walk-in | Patient without an advance booking joins a live queue and receives a code | Capture a brief visit purpose and start accelerated clinical review |
| Arrival | Patient activates the code at a hospital terminal during the permitted window | Receive/confirm an `arrival_activated` event; update availability and review priority |
| Reception | Patient waits, approaches reception, and receives a paper receipt with doctor, time, queue position, etc. | Add a snapshot of approved tasks and their suggested order; add a second QR |
| In-hospital visit | Patient waits for and attends services | Let staff mark task progress; display and recalculate the next best eligible service |
| Results | Existing laboratory-results access may be available through the original receipt QR or official app | Keep that QR's purpose separate; new QR is exclusively for the live itinerary |

### Important integration boundary

In a real deployment, e-Tabib/mygov and hospital systems must **explicitly support and authorize** booking events, check-in events, queue data, service statuses, and receipt changes. There is no assumption that public APIs or edit rights exist today. The ideathon prototype will **simulate** those integrations with local mock services and synthetic records.

### Booking restriction

The team reports that the current e-Tabib appointment flow does not permit same-day advanced reservations. For the **demo**, configure that behavior as a policy: scheduled bookings are for later calendar days; same-day arrivals use the walk-in path. This is a configurable external-system rule, not an invariant that our system should hard-code forever.

---

## 3. Users and responsibilities

| Role | Can do | Must not do |
|---|---|---|
| Patient | Provide visit purpose; see assigned steps, location, estimated waits and status; follow printed or QR itinerary | Issue or edit medical orders; change clinical priority |
| Receptionist | Confirm arrival, issue/reprint receipt, explain route, help patients without smartphones; flag issues | Independently add clinical tests without authorization |
| Doctor / authorized clinician | Review medical suggestions, approve/edit/reject tasks, resolve clinical exceptions, set urgency or sequencing constraints | Be bypassed by AI for clinical decisions |
| Clinical assistant | Triage review work, collect missing information, draft notes, coordinate logistics, help a clinician finalize decisions | Approve clinical orders unless qualified and explicitly authorized |
| Service staff (lab, examination room) | Call patient, start/complete a service, update real availability or delays | Change unrelated clinical instructions |
| Hospital operator/admin | Manage rooms, service catalogs, capacities, operating hours and user permissions; monitor queue health | Read unnecessary medical details by default |
| System scheduler | Reorder **already approved and feasible** tasks according to load and dependencies | Invent tests or overrule medical constraints |
| AI suggestion engine | Draft candidate services, questions, preparations, reasons, and uncertainty flags for staff review | Diagnose, prescribe, auto-order tests or triage emergencies independently |

### Shared clinical review pool

A key requirement is **a shared work queue for eligible doctors**, especially for walk-ins where turnaround must be short:

- Reviews are pooled within a configured department, specialty, facility, and authorization scope—not indiscriminately across every doctor.
- A reviewer can **claim** a case; other reviewers see it as claimed to prevent duplicate work.
- Claims have an expiration or release mechanism if a reviewer becomes unavailable.
- The assigned doctor may have preference for scheduled visits, but other authorized doctors may help with pre-review if institutional policy permits.
- Assistants can prepare an assessment for sign-off; **final approval must be by an authorized clinician**.
- Reassignment, edits and approval identity are logged.

---

## 4. End-to-end workflow A: advance-booked patient

### A1. Booking

1. Patient opens e-Tabib/mygov and selects hospital, specialty/doctor, date, and available time.
2. **Proposed form extension:** ask for the purpose:
   - `Şikayət / konkret problem` — a problem/symptom or reason for consultation.
   - `Profilaktik müayinə` — annual or biennial routine check-up.
3. If the visit concerns a problem, collect a short description and optional structured answers. For check-ups, use a simple approved intake questionnaire; do not automatically order broad test panels.
4. After the existing platform confirms the reservation and generates the five-character code, it sends our system an appointment-created event containing a stable reference and permitted intake data.
5. Our service records the appointment and starts pre-visit suggestion generation.

### A2. AI-assisted pre-review

1. The suggestion engine evaluates the **minimum necessary** structured inputs, approved medical protocols/catalog, selected specialty and existing available context.
2. It produces draft recommendations such as: a possible preparatory test, an examination, a question to clarify, or an instruction to consult the doctor first.
3. The relevant clinician sees the suggestion, its reason/uncertainty, prerequisites and any missing information.
4. The clinician chooses **Approve**, **Edit and approve**, **Reject**, or **Request more information**.
5. Approved tasks become a signed, versioned clinical plan; rejected drafts never reach the patient as instructions.
6. Review should ideally finish ahead of arrival; staff can see overdue items. If still pending at check-in, the system falls back safely to the normal consultation journey.

### A3. Arrival and reception

1. Patient reaches the hospital within the applicable time window and activates their existing five-character code at the terminal.
2. The terminal or mocked integration signals that the patient is physically present.
3. The patient waits for reception using the current process.
4. When reception generates the receipt, our scheduler evaluates the approved steps against **current** service loads and dependencies.
5. Reception prints the receipt with a new **`Görüləcək xidmətlər`** table, suggested sequence, service locations, and a **second QR** for the live itinerary.
6. The existing barcode, identifying fields, original visit information, queue number and any original laboratory QR functionality remain intact.

### A4. Following the plan

1. Patient reads the printed order or scans the new QR.
2. Mobile web view displays current step, department/room, estimated waiting, next steps, and a timestamp for the last update.
3. Service personnel mark an approved task `in_progress`, then `completed` (or `blocked`, `not_available`, etc.).
4. If loads change, the scheduler can recommend a different **eligible remaining task**, taking into account clinical dependencies, availability and disruption.
5. The live view displays a changed itinerary clearly. A printed receipt remains a snapshot from printing time.
6. When all relevant steps are completed (or appropriately deferred), the visit is closed or handed back to the responsible doctor.

**Constraint:** A confirmed appointment with a doctor is a scheduled clinical commitment. Optimization cannot silently cancel or push that visit out of its permitted window. Pre-tests must fit before it, or else the doctor should decide whether to defer them.

---

## 5. End-to-end workflow B: same-day walk-in

This path has less time for advance review and is an important differentiator for the prototype.

1. Patient comes to the hospital without a pre-booked code.
2. They use the hospital's existing live-queue process to obtain a code and proceed with terminal activation as required.
3. **Proposed additional intake:** the terminal, a QR form, or an intake assistant asks for a short reason for visiting. This information must be captured **before** AI processing; the existing code alone is not enough.
4. An appointment/visit event reaches our system with `arrival_type = WALK_IN`.
5. AI produces a draft candidate plan and places the case into the **expedited shared clinical review queue**.
6. Eligible clinicians can claim and review walk-in cases while patients wait for reception. Assign review priority based on waiting time and approaching reception, **not an AI-generated medical acuity score**.
7. If an authorized clinician approves before the reception receipt is printed, the approved tasks can be included in the printout.
8. If no decision is available at printing, the receipt gives the normal doctor/queue instructions and indicates that the extra plan is pending or unavailable. It must **not** print unapproved medical tests.
9. If approval arrives after printing, the live QR itinerary updates and reception or staff can provide an amended printout where necessary. If the patient cannot use a phone, staff explain the updated route.
10. The system must never delay essential medical attention just to wait for AI or review completion.

### Walk-in timing and fallback states

| Situation | Behavior |
|---|---|
| Review complete before reception | Print approved itinerary |
| AI draft ready, review pending | Do **not** print candidate clinical tasks; continue ordinary queue |
| No intake supplied | Continue ordinary queue; ask staff to collect details later if useful |
| AI service fails | Bypass AI; continue standard workflow |
| No eligible reviewer available | Mark pending, show staff warning, do not block normal care |
| Possible acute emergency | Direct the person to immediate human assessment / established emergency process; do not let the optimization system decide this alone |

---

## 6. Clinical decision safety model

The product deliberately splits decisions into **medical** and **operational** authority.

### Medical decisions — human authorization required

Only an authorized clinician may determine:

- Whether a test or examination is indicated.
- Which exact test/service is ordered.
- Preconditions, such as fasting, medications, timing, consent, or specific sequencing.
- Whether a service must be done **before** or **after** a consultation.
- Whether an order can be substituted, postponed, or canceled.
- Whether a patient needs urgent in-person evaluation.

The AI's output is a **draft for review**, never a patient-facing order. All approvals reference a named authorized staff account and timestamp. A doctor can modify a suggestion or create a clinically indicated task manually.

### Operational decisions — scheduler may automate within boundaries

After tasks are approved, the scheduler may decide which **currently eligible** task should be attempted next, considering:

- Predicted wait and service duration.
- Available staff, rooms, machines and operating hours.
- Appointment windows and clinical deadlines.
- Task dependencies and preparation status.
- Queue fairness, accessibility, patient preferences, and walking burden.
- Whether the patient is already called or already in a service.

The scheduler may **never** introduce an unapproved medical service, skip a required clinical step, override a mandatory order, or alter clinical priority.

### Routine check-ups

An annual/biennial check-up is a reason for visiting, **not** sufficient evidence that all patients need a standard lab panel. The clinical reviewer selects appropriate tasks based on approved guidance, medical history where available, and patient-specific needs.

### Example task dependency

```text
[Clinician approved consultation]
         |
         +--[Optional lab test if approved and preparation verified]-->
         |                     [Results available]-->
         +-------------------------------------------->[Follow-up consultation]
```

An approved test is not necessarily feasible on the same day. If it requires fasting, special preparation, authorization, consent, equipment or a delayed result, the plan must reflect that instead of promising immediate completion.

---

## 7. Task and route representation

The core system represents a hospital visit as an **approved task graph**, not just a numbered queue ticket.

### Task fields

Every task should have at least:

- `task_id`, `visit_id`, `service_type_id`, human-readable service name.
- `clinical_status`: `PROPOSED`, `APPROVED`, `REJECTED`, `CANCELLED`.
- `execution_status`: `NOT_READY`, `READY`, `QUEUED`, `CALLED`, `IN_PROGRESS`, `DONE`, `BLOCKED`, `SKIPPED`.
- `location_id`, department/room, and available service providers.
- `duration_estimate_minutes` and possible confidence/range.
- `dependencies[]` (task IDs that must be completed first).
- `hard_time_window` and optional appointment slot.
- `prerequisites` (staff-approved preparation and eligibility checks).
- `requires_clinician_approval` and `approved_by`/`approved_at`.
- `priority_class` set by established policy and human clinical authority.
- `routing_locked` once called, underway, or clinically fixed.

One visit may include several tasks, and some tasks may be **parallel-eligible** while others have strict ordering.

### Task eligibility rules

A task is eligible for scheduling only if:

1. Its clinical status is approved (or it is purely administrative).
2. All required predecessor tasks are complete or appropriately waived by an authorized actor.
3. Relevant preparation, appointment window, consent and logistics requirements are satisfied.
4. An actual service provider/resource is available in the allowed period.
5. The task is not already in progress, completed, cancelled, or otherwise locked.

**Do not treat a task with unknown prerequisites as automatically ready.**

---

## 8. Live scheduling and estimated waiting time

The user described optimization based on **current busyness and average time needed to serve patients**. The suggested implementation is a constraint-aware, event-driven scheduler.

### Information required

For each hospital service station or room:

- Current status: open/closed/paused/overloaded.
- Staff count, available parallel capacity, and operating hours.
- Active service and estimated remaining time, if known.
- Waiting patients and their task types.
- Historical or seeded average/median duration by service type.
- Appointments and their protected time windows.
- Relevant routing constraints and realistic transfer/walking time.

### Initial ETA calculation

For a simple single-server queue:

```text
estimated_wait ≈ remaining_current_service_time
               + sum(estimated_duration_of_jobs_ahead)
               + expected_operational_delay
```

For multiple parallel servers, simulate or assign pending jobs to the earliest eligible server, rather than blindly dividing the queue length by the number of staff. Estimate total itinerary completion time by combining task waits, durations, dependencies, movement and available slots.

These are **estimates**, not guarantees. Seed default durations in the demo, then update with observed completion times as simulated events occur. Show a range or `təxminən` when uncertainty is material.

### Suggested scheduling logic (prototype)

```text
on any relevant event (check-in, task completion, delay, capacity change):
  update resource/queue estimates
  for each active patient visit:
    derive unfinished, clinician-approved tasks
    filter tasks by dependencies, preparation, time windows, and status
    enumerate feasible next-step choices
    estimate total completion time under each choice
    penalize walking, unstable rerouting, missed appointment windows,
      unfair queue jumps, and conflicts with locked steps
    choose the lowest-cost feasible option
    if the benefit exceeds a minimum threshold AND the route is not locked:
      publish a new itinerary version and notify the patient/staff
    otherwise:
      keep the existing order and refresh ETAs
```

### Avoid route thrashing

- Recompute on meaningful events or a configurable interval, not on every tiny fluctuation.
- Require a meaningful improvement (for example, several minutes) before changing order; the threshold is a configurable demo setting, not a proven optimum.
- Do not reroute a patient already being served, already called to the room, or physically committed to the next step without staff action.
- Respect FIFO or institutional fairness rules **within clinically equivalent priority classes**.
- Surface a clear reason for a change: `Laboratoriyada gözləmə artıb; əvvəlcə göz müayinəsinə keçin.`
- Retain prior versions for audit; never silently edit the physical paper.

### Example

Approved tasks are `Laborator analiz`, `Göz təzyiqinin ölçülməsi`, and `Həkim konsultasiyası`. The clinician has confirmed that the first two are eligible in either order and must precede the follow-up consultation.

At reception, estimated waits are 8 minutes for the lab and 18 minutes for the eye-pressure station, so the printed route starts with the lab. If the lab becomes congested and the eye-pressure station opens, the QR route may propose reversing the first two **only when safe, helpful, and not yet started**.

This is a demonstration of scheduling behavior, **not a clinical recommendation** that these tests are appropriate for a particular patient.

---

## 9. Receipt and QR design

### The supplied receipt reference

The attached image shows an example receipt for **Üfüq Klinikası**, including a barcode and protocol number, patient and doctor information, date, existing service row with time and queue position, insurance text, and QR area at the bottom.

**Critical distinction:** The team described the second QR as the proposed deviation from the real-world receipt. The image is therefore a **visual/layout reference**, not evidence that current hospitals already implement this live-itinerary feature.

### Proposed additions

**A. New table: `Görüləcək xidmətlər` (Services to complete)**

Place below the existing visit/service section, preferably without disrupting the original barcode, appointment information or required legal/insurance text.

Suggested columns:

| Sıra | Xidmət / müayinə | Şöbə / otaq | Təxmini gözləmə | Status |
|---|---|---|---|---|
| 1 | Laborator analiz (təsdiqlənib) | Lab A / 102 | ~8 dəq | Gözləyir |
| 2 | Göz təzyiqinin ölçülməsi (təsdiqlənib) | Otaq 208 | ~15 dəq | Gözləyir |
| 3 | Həkim konsultasiyası | Otaq 307 | 10:49 | Planlaşdırılıb |

*All entries above are fictional demo items, and any test should appear only after clinician approval.*

**B. QR section with two distinct purposes**

- **Original QR:** `Laborator nəticələri` — preserve existing meaning/link behavior in the prototype; if the source receipt's true destination is unknown, use a clearly labeled stub rather than pretending to integrate.
- **New QR:** `Canlı xidmət planım` — opens the patient-specific live itinerary in a mobile browser or via an authorized app deep link.

**C. Printed disclaimer and freshness**

Suggested short note:

> `Xidmətlərin sırası çap zamanı hesablanıb və dəyişə bilər. Ən son məlumat üçün “Canlı xidmət planım” QR-kodunu oxudun və ya qeydiyyata yaxınlaşın.`

Include a `Çap vaxtı` timestamp. The printed version is the **snapshot at reception**, not a promise that the route will remain unchanged.

### QR token requirements

The new QR must not directly contain FİN, full name, symptoms, diagnosis, five-character appointment code, or a predictable protocol ID. It should contain a cryptographically random, unguessable, revocable URL token with an appropriate lifetime and access controls. Access to sensitive medical details requires stronger identity verification, not merely possession of a printed code.

The public QR landing screen should display **only minimal routing details** appropriate for a possibly lost paper receipt. For example, use a pseudonymous ticket reference rather than a full legal identity. In production, access design requires privacy/legal review.

### No-smartphone fallback

The added QR is optional for patients. Staff can provide a new printout, direct the patient, or show current next-step information on an approved display. Do not make a mobile device a prerequisite for receiving care.

---

## 10. User interfaces and screens

### 10.1 Appointment/intake simulator (mock e-Tabib)

- Hospital and doctor/service selection.
- Future appointment date/time selection; demo-configured rule prevents same-day advance booking.
- Purpose: `Şikayət / konkret problem` or `Profilaktik müayinə`.
- Short symptom/reason form with clear optional/required fields.
- Booking confirmation and generated five-character code.
- Status: pending staff pre-review / approved / visit scheduled.

This is a **mock upstream interface**, not a claim that the team is modifying the official app.

### 10.2 Walk-in + terminal simulator

- Walk-in ticket/code generation.
- Short intake if the patient can provide it.
- Code activation and timestamp.
- `Arrived`/`Waiting for reception` state.
- Visible timer indicating the elapsed pre-reception review window.

### 10.3 Reception workstation

- Active arrival queue, with scheduled vs walk-in indicators.
- Patient confirmation using a mocked secure lookup.
- Pre-review status: approved / pending / unavailable.
- Receipt preview, print/PDF button, reprint and version number.
- Warning not to print unapproved clinical suggestions.
- Optional screen for explaining tasks to non-smartphone users.

### 10.4 Doctor/clinical review dashboard

- Shared queue with department, assigned clinician, source (advance/walk-in), check-in status and waiting age.
- Claim/release workflow with concurrency protection.
- Selected patient intake and AI draft proposals, rationale, uncertainty, contraindication/preparation flags.
- Edit/remove/add task, set dependencies, attach instructions.
- Explicit signed action: approve / edit+approve / reject / request clarification.
- Readable audit trail: who made each decision and when.
- Filters for assigned cases, unclaimed, urgent human follow-up, overdue.

### 10.5 Patient live itinerary (new QR)

Mobile-first Azerbaijani interface showing:

- Current next step prominently: `Növbəti addım`.
- Service, department/room, queue position if available, and estimated wait.
- Remaining approved steps, with clear status and prerequisites.
- Last updated timestamp and live connection indicator.
- Visible change notice when order changes; no silent reordering.
- A help message and reception contact/location if the plan becomes blocked.

Avoid showing diagnoses, detailed symptom text, FİN, or other sensitive data on a bearer-link-accessible view.

### 10.6 Operations / simulation dashboard

- Departments and rooms, staff capacity, active work, queue length, predicted wait.
- Change room status, inject a delay, add/remove service capacity.
- Mark a task called/started/completed.
- See patient itinerary re-optimization and elapsed time estimates.
- Optional comparison: naive fixed order vs optimized route for the demo.

---

## 11. Functional requirements

Priority legend: **P0** = essential demonstration, **P1** = important enhancement, **P2** = later.

| ID | Priority | Requirement | Acceptance signal |
|---|---|---|---|
| FR-01 | P0 | Create a future-date scheduled booking with intake and five-character code in mock app | Booking triggers our intake/review pipeline |
| FR-02 | P0 | Generate a same-day walk-in queue/code and arrival | Walk-in triggers expedited review |
| FR-03 | P0 | Simulate terminal activation and reception arrival states | Correct visit state changes are recorded |
| FR-04 | P0 | Generate structured *draft* possible tasks | Draft is visible only in clinician UI |
| FR-05 | P0 | Human approve/edit/reject flow | Unapproved clinical tasks cannot appear in receipt/route |
| FR-06 | P0 | Shared review queue with claim locking | Two doctors cannot accidentally approve the same stale version |
| FR-07 | P0 | Generate receipt matching reference's overall structure, with new task table and extra QR | Printable page/PDF with working itinerary QR |
| FR-08 | P0 | Calculate an initial feasible task order using current load and dependencies | Order changes when demo load is altered |
| FR-09 | P0 | Show live mobile itinerary, task states, and next room | New QR opens correct visit without showing sensitive data |
| FR-10 | P0 | Service staff can complete a task and update queues | Patient route/ETA recalculates |
| FR-11 | P0 | Handle review-pending walk-in safely | Normal care continues with no unapproved clinical tasks |
| FR-12 | P0 | Enforce role-based authorization and log critical changes | Unauthorized approval API call fails |
| FR-13 | P1 | Proactive route-change notifications | Patient sees why next step changed |
| FR-14 | P1 | Receipt reprint after late clinician approval | Print has updated version and timestamp |
| FR-15 | P1 | Simulate multiple parallel staff resources per department | ETA respects parallel capacity |
| FR-16 | P1 | Appointment-window constraints and no route thrashing | Locked/near-term doctor slot is not silently moved |
| FR-17 | P1 | Basic performance metrics and before/after comparison | Demo can show wait/travel time differences |
| FR-18 | P2 | Actual e-Tabib/mygov and hospital system integrations | Requires organizational permission and documented interfaces |
| FR-19 | P2 | Production AI integration and evaluated medical knowledge base | Requires clinician validation, privacy and governance controls |
| FR-20 | P2 | Multilingual support, accessibility enhancements, real notifications | Validated on supported devices and workflows |

---

## 12. Non-functional and safety requirements

- **Clinical safety:** Fail closed on clinical approvals. Missing approval means no clinical instruction.
- **Graceful degradation:** AI, queue forecasting, or QR downtime must not block hospital care.
- **Privacy by design:** Use synthetic patient records in the demo. Separate identity data from routing data, minimize retention, and use strict authorization.
- **Auditability:** Record medical decisions and significant route changes with actor, time, old/new values and reason.
- **Consistency:** Use transactional version checks on case claims, approvals, and task-state transitions.
- **Security:** HTTPS in deployment; short-lived sessions; rate limiting, input validation and secret management.
- **Accessibility:** Large type, clear Azerbaijani labels, high contrast, printable alternative, plain-language instructions.
- **Reliability:** Reconnect and fetch latest route after mobile disconnection; indicate stale estimates rather than pretending they are fresh.
- **Performance target for demo:** UI should react within a few seconds of a simulated service event on a normal local network. This is a prototype goal, not a production SLA.
- **Operational safety:** Avoid unfair queue jumps; staff have visible override authority and clear escalation paths.

### Data handling and legal caveat

Health information is sensitive. Azerbaijan's legal framework includes medical confidentiality obligations and a personal-data law. A real pilot needs counsel and hospital approval regarding purpose, consent/legal basis, hosting, retention, role access, incident handling, and any cross-system sharing. **Do not transmit real patient data to a third-party LLM for the demo.** Use invented test cases and ideally a deterministic/rule-based mock suggestion engine.

---

## 13. Proposed technical architecture

The following is a **suggestion**, not a team decision. Favor a single deployable backend for the ideathon rather than premature microservices.

```text
       ┌──────────────────────────┐
       │ Mock e-Tabib / mygov UI  │──── booking event ────┐
       └──────────────────────────┘                       │
       ┌──────────────────────────┐                       ▼
       │ Mock terminal / walk-in  │──── arrival event ──> API Backend
       └──────────────────────────┘                       │
                                                          ├── Auth / roles
       ┌──────────────────────────┐                       ├── Booking & visits
       │ Clinician dashboard      │◄──────────────────────┤── Review / approval
       │ Reception dashboard      │◄──────────────────────┤── Task graph
       │ Hospital operations UI   │◄──────────────────────┤── Queue scheduler
       │ Patient QR web UI        │◄──── events/SSE ──────┤── Receipt renderer
       └──────────────────────────┘                       ├── AI draft adapter
                                                          │
                                                     PostgreSQL
```

### Practical stack for rapid development

- **Frontend:** React + TypeScript + Vite (responsive patient UI and staff dashboards).
- **Backend:** Node.js + TypeScript (Fastify/Express/NestJS; choose one familiar to the team).
- **Database:** PostgreSQL; SQLite is viable for a local-only single-instance demo.
- **ORM/query layer:** Prisma, Drizzle or SQL migrations; keep versioned schema.
- **Real-time delivery:** Server-Sent Events (SSE) is sufficient for one-way patient updates; WebSockets optional.
- **Receipt:** Print-styled HTML/CSS with `@media print`, optionally export through a headless browser to PDF.
- **QR:** Standard QR library generating an opaque secure URL to the visit itinerary.
- **Barcode:** Existing-like protocol barcode is a visual/mock requirement; do not invent operational scanner compatibility.
- **AI interface:** Pluggable `SuggestionProvider` supporting a deterministic fake provider for reproducible demo, and a guarded LLM provider only for synthetic data.
- **Runtime:** Docker Compose for DB + API + frontend, or one simple deployed host.

### Architecture rule

Keep the clinical **approval workflow** and operational **route scheduler** as separate services/modules with explicit data contracts. The scheduler may only consume approved tasks; it must have no API or DB permission to create/approve clinical orders.

---

## 14. Core domain model (proposed)

Use separate identifiers. The five-character external code is **not** the same thing as an internal visit ID, a printed protocol number, or a QR access credential.

| Entity / table | Important fields | Purpose |
|---|---|---|
| `patients` | `id`, demo alias, encrypted/limited identity attributes | Identity association; synthetic in prototype |
| `appointments` | `id`, `external_booking_ref`, `arrival_code`, `hospital_id`, `doctor_id`, `scheduled_at`, `source`, `purpose` | Advanced booking or walk-in metadata |
| `visits` | `id`, `appointment_id`, `protocol_number`, `arrival_type`, `activated_at`, `reception_at`, `status` | Actual hospital encounter |
| `intake_answers` | `visit_id`, `questionnaire_version`, structured answers, optional free text | Input to suggestion/review |
| `clinical_reviews` | `id`, `visit_id`, `status`, `reviewer_id`, `claimed_at`, `claim_expires_at`, `version` | Shared review workflow |
| `ai_suggestions` | `id`, `review_id`, `service_code`, `rationale`, `uncertainty`, `state` | Draft-only proposals |
| `clinical_orders` | `id`, `visit_id`, `service_code`, `approved_by`, `approved_at`, `version` | Human-authorized tasks |
| `task_dependencies` | `before_task_id`, `after_task_id`, rule type | Directed task sequencing |
| `service_catalog` | `id`, service name, department, duration estimate, prerequisites | Approved service definitions |
| `service_stations` | `id`, department, room, capacity, availability | Real-time capacity model |
| `station_queue_items` | `id`, `task_id`, `station_id`, status, called/started/finished times | Operational queue events |
| `route_versions` | `id`, `visit_id`, `version`, `computed_at`, `reason`, snapshot JSON | Immutable route history |
| `qr_access_tokens` | hashed token, `visit_id`, scope, expiry, revoked flag | Controlled access to live itinerary |
| `receipt_prints` | `visit_id`, route version, printed at/by, optional output ref | Paper snapshot history |
| `audit_events` | actor, action, subject, timestamp, changes | Security/clinical traceability |

### State transitions

**Review:** `CREATED -> DRAFT_READY -> CLAIMED -> APPROVED | REJECTED | NEEDS_INFO`  
**Visit:** `BOOKED/WALK_IN -> ACTIVATED -> WAITING_RECEPTION -> RECEIPT_ISSUED -> IN_PROGRESS -> COMPLETED`  
**Task:** `PROPOSED -> APPROVED -> READY -> QUEUED -> CALLED -> IN_PROGRESS -> DONE`

Support exceptional transitions such as rejected, cancelled, blocked and no-show. Each transition should be validated by role and current state; avoid treating these diagrams as unrestricted state updates.

---

## 15. Proposed internal API and events

These are design examples, **not** real e-Tabib endpoints.

### Event examples

```json
{
  "event_type": "appointment.created",
  "event_id": "demo-event-001",
  "external_booking_ref": "demo-booking-981",
  "arrival_code": "A7K2Q",
  "hospital_id": "demo-hospital-1",
  "visit_purpose": "PROBLEM",
  "scheduled_at": "2026-12-03T10:30:00+04:00",
  "intake": { "reason": "Demo symptom description only" }
}
```

```json
{
  "event_type": "visit.activated",
  "event_id": "demo-event-002",
  "visit_id": "visit-demo-42",
  "activated_at": "2026-12-03T10:05:00+04:00",
  "terminal_id": "terminal-1"
}
```

### Suggested routes

| Method | Path | Purpose / role |
|---|---|---|
| `POST` | `/api/mock/bookings` | Create simulated advance booking |
| `POST` | `/api/mock/walk-ins` | Create live queue + intake |
| `POST` | `/api/visits/:id/activate` | Simulate terminal activation |
| `GET` | `/api/reviews` | Authorized clinician's review pool |
| `POST` | `/api/reviews/:id/claim` | Claim case with optimistic locking |
| `POST` | `/api/reviews/:id/decision` | Approve/edit/reject as authorized clinician |
| `POST` | `/api/visits/:id/receipts` | Create immutable print snapshot |
| `GET` | `/api/visits/:id/receipts/latest` | Authorized printable receipt |
| `GET` | `/i/:opaqueToken` | Minimal patient live-itinerary landing page |
| `GET` | `/api/itinerary/:token` | Minimal scoped itinerary JSON, token access |
| `GET` | `/api/itinerary/:token/events` | SSE route/task status events |
| `POST` | `/api/tasks/:id/status` | Authorized station progress update |
| `POST` | `/api/stations/:id/simulate` | Demo-only load/capacity change |

- Production webhook authentication, signatures, idempotency, retries, mappings and replay protection must be separately designed with the integration owner.
- Do not authorize staff actions using a patient QR token.
- Use idempotency keys for duplicate webhook/check-in events.
- Use a transaction/version check when approving a clinical review to prevent stale parallel decisions.

---

## 16. Demo fixtures and scenarios

Use **entirely fictional** patient data, invented codes and invented clinician names. Keep the receipt recognizable but avoid copying real identities or making the mock seem connected to a real hospital database.

### Scenario A — pre-booked problem visit

- Booking created on a prior day; patient selects `Şikayət / konkret problem`.
- AI drafts two candidate tests and an ordering suggestion.
- A doctor removes an inappropriate suggestion, approves one test, and sets a clinical dependency.
- On visit day, terminal activation occurs; reception prints only the approved tasks with initial order.
- Patient scans the second QR to see their plan.

**Demonstrates:** pre-review, human control, receipt enhancement, QR live view.

### Scenario B — routine check-up

- Patient selects `Profilaktik müayinə` at advance booking.
- AI makes **no blanket test order**; it submits suggestions/questions for the appropriate clinician.
- Clinician authorizes only the tasks indicated in the demo's predetermined mock clinical policy.
- Reception prints the route.

**Demonstrates:** distinct purpose types without unsafe automatic annual check-up panels.

### Scenario C — walk-in under time pressure

- Walk-in receives a five-character code and provides reason at terminal/intake.
- Two doctors see the same pooled review queue; one claims the case and approves the necessary demo task.
- Reception then prints the approved plan.
- Repeat with a deliberately delayed review to demonstrate **normal-flow fallback**.

**Demonstrates:** shared pool, claim locking, speed, no approval bypass.

### Scenario D — dynamic route adaptation

- Patient has two approved, interchangeable tasks A and B before a follow-up consultation.
- At receipt time, station A is less busy, so the paper lists A then B.
- An operator increases A's queue or pauses the station.
- Live QR recommends B then A **if still clinically valid**; change reason appears.
- Task B completes; the remaining route and ETA recalculate.

**Demonstrates:** current-load scheduling, updated mobile plan, static-paper/live-data distinction.

### Scenario E — safety and resilience

- Turn AI draft provider off: normal queue continues.
- Try to print a `PROPOSED` unapproved test: it is blocked.
- Try to approve the same stale review in two doctor sessions: second transaction fails/refetches.
- Try accessing a patient's detailed record using the public QR token: it is denied.

**Demonstrates:** clinical sign-off, concurrency, privacy, graceful degradation.

---

## 17. Prototype development plan

This is a dependency-based plan, not a fixed-duration commitment.

### Phase 1 — Domain model and mock upstream

- Create seeded hospitals, departments, staff, service catalogs and synthetic patients.
- Model advance appointment and same-day walk-in separately.
- Implement five-character code issuance, simulated terminal activation, reception states.
- Define task lifecycle, clinical approvals and role permissions.

**Exit condition:** scheduled and walk-in visits consistently appear in the backend with correct states.

### Phase 2 — Clinician review and safety

- Build AI draft adapter (deterministic fixture first).
- Build shared review queue with claim/release and signed decisions.
- Ensure only approved tasks can enter a route; include dependency validation.

**Exit condition:** two concurrent clinician sessions handle one case safely; no unapproved test is patient-visible.

### Phase 3 — Scheduler and live itinerary

- Implement resource/station queues and duration estimates.
- Build constraint-aware initial route generation.
- Recalculate on arrivals, service completion, capacity changes.
- Add patient SSE/polling updates and route versioning.

**Exit condition:** a controlled queue-load change causes a valid demonstrable reroute without changing the medical orders.

### Phase 4 — Reception and receipt

- Recreate the reference receipt layout in print-friendly HTML/CSS.
- Add the approved `Görüləcək xidmətlər` table and new QR.
- Wire the QR to the live itinerary; provide print/PDF export.
- Add pending-review and no-phone fallback messaging.

**Exit condition:** a printed or PDF receipt and its QR show consistent versions; the live page updates after printing.

### Phase 5 — Polish, robustness and demo

- Improve Azerbaijani patient-facing wording, mobile responsiveness, accessibility.
- Seed 3–5 repeatable demo scenarios with a reset button.
- Add error/empty/pending states, audit records and core automated tests.
- Prepare a short demo narrative comparing the original flow with the extended flow.

**Exit condition:** a presenter can demonstrate both advance-booked and walk-in journeys end-to-end without manual database edits.

---

## 18. Definition of done for the ideathon MVP

The prototype is considered complete when all of the following are true:

- [ ] A patient can book a **future** mock appointment or enter as a same-day walk-in.
- [ ] Visit purpose is captured and forwarded to the project backend.
- [ ] A draft clinical proposal is created and is **not visible as an instruction** to the patient.
- [ ] An authorized clinician can claim, edit, approve and reject proposals.
- [ ] A late/pending walk-in review does not block the normal patient pathway.
- [ ] A terminal activation and reception queue are simulated.
- [ ] Reception can generate a realistic receipt with approved-task table and second QR.
- [ ] The original QR and new itinerary QR have clearly different purposes.
- [ ] The printed itinerary is a timestamped snapshot; the QR shows current information.
- [ ] A staff-side queue/load event can cause a **clinically feasible** reorder.
- [ ] The patient sees the updated next step, updated ETA, and reason for change.
- [ ] An in-progress, clinically constrained or appointment-locked task is not silently moved.
- [ ] The app uses only fictional demo patient records.
- [ ] Unauthorized clinical approvals and accidental duplicate approvals are blocked.
- [ ] The primary demo works even when optional AI generation is disabled.

---

## 19. Measurements and evaluation

To prove value, compare the proposed approach with a baseline scenario on **the same simulated inputs**.

Recommended metrics:

- Total time from check-in to last planned service (minutes).
- Cumulative waiting time across services (minutes).
- Proportion of clinically approved pre-visit tasks completed before doctor consultation (where appropriate).
- Route changes per visit, to detect confusing instability.
- Average time from intake to clinician approval (separately for advance and walk-in).
- Queue fairness / maximum additional delay imposed on comparable patients.
- Percentage of visits safely handled when clinical review is pending or AI is unavailable.

Report **simulation results as simulated**, not as measured real-hospital improvements. Avoid promising an exact percentage reduction without observed pilot data.

---

## 20. Risks, dependencies and open decisions

### Major dependencies

1. **Government/hospital access:** no verified access to actual e-Tabib booking APIs, terminal events, reception software, clinic load data or printers. Mock all of these for the MVP.
2. **Clinical governance:** need a real institution's policies and an authorized sign-off model for deployment.
3. **Data privacy:** real patient data requires a compliant hosting, consent/legal-basis and access-control review.
4. **Quality of ETAs:** accurate predictions depend on reliable time, queue and resource signals. Without them, use visibly approximate values.
5. **Operational adoption:** staff need a quick workflow; clinical review must not create a second bottleneck.

### Decisions still to make as a team

| Question | Practical MVP default |
|---|---|
| Exact project/product name? | Working name from document title; rename later |
| How does walk-in intake occur before reception? | Use mock terminal with short purpose form |
| Can assistants approve orders? | No; they can prepare/review but a clinician signs |
| Which doctors can take shared reviews? | Authorized doctors in a configurable specialty/department pool |
| What if the clinician's plan arrives after printing? | Update QR plan and offer receipt reprint/assistance |
| What if the patient does not use QR? | Paper and receptionist remain sufficient |
| Are medical tests allowed before the scheduled doctor visit? | Only if clinician approved and all prerequisites met |
| How much improvement is needed to reroute? | Configurable minimum, e.g. 5 minutes for demo |
| How are waiting estimates seeded? | Service-duration fixtures and simulated queues |
| Who can change service capacity? | Admin/service-operator role only |
| How do we handle final test results? | Out of MVP scope; keep original-results QR separate |
| Does the doctor see real patient history? | No; synthetic, minimal demo history only |
| Is an LLM mandatory for the prototype? | No; deterministic suggestion provider first, AI adapter optional |
| What are the exact printed receipt dimensions? | Calibrate against a target thermal/A4 printer once selected |

### Explicit out of scope for the initial prototype

- Production integration with Azerbaijan's government systems.
- Real patient clinical decision support or autonomous medical advice.
- Billing, insurance eligibility, official medical record writing, e-prescriptions.
- Processing actual lab results or interpreting clinical results.
- Automatic diagnosis, urgency determination, or emergency triage by AI.
- Real hospital-wide scheduling optimization with thousands of patients.
- Guaranteeing same-day completion of every approved service.

---

## 21. Suggested repository structure

```text
patient-flow/
├── README.md
├── docs/
│   └── PROJECT_SPEC.md             # This document
├── apps/
│   ├── web/                        # Patient + staff + demo UIs
│   └── api/                        # Backend and event/SSE endpoints
├── packages/
│   ├── domain/                     # Shared types, validation, state machines
│   ├── scheduler/                  # Constraints, ETA, itinerary optimizer
│   ├── clinical-review/            # Approval authorization and audit
│   ├── suggestion-provider/        # Deterministic mock and optional AI adapter
│   └── receipt/                    # Receipt HTML/CSS, QR and printable view
├── database/
│   ├── migrations/
│   └── seed/
├── demo/
│   ├── scenarios/
│   └── reset-demo-data.sh
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
└── docker-compose.yml
```

Keep modules logically separated even if the team decides to use a simpler monorepo or one API process.

---

## 22. External context and source notes

These are **contextual references, not evidence of permission to integrate**:

- TƏBİB describes online doctor appointment access through mygov: https://tabib.gov.az/media/xeberler/1094
- TƏBİB reports e-Tabib advance appointment functionality and its phased rollout: https://tabib.gov.az/media/press-reliz/184
- TƏBİB describes lab results access through mygov and e-Tabib: https://tabib.gov.az/media/xeberler/505
- Azerbaijan law on protection of the population's health (including medical secrecy): https://acra.gov.az/az/qanunvericilik/qanunlar/ehalinin-saglamliginin-qorunmasi-haqqinda-azerbaycan-respublikasinin-qanunu-533
- Azerbaijan's Law on Personal Data: https://presscouncil.az/en/azerbaycan-informasiya-dovriyyesi-qanunlar/516

The exact five-character arrival-code process, activation window, reception sequence and receipt layout come from the team's field description and supplied example screenshot. They have **not** been independently confirmed to be uniform across all hospitals.

---

## 23. Final product statement

**Our proposed product is a clinician-supervised, adaptive patient-journey layer for Azerbaijan's existing outpatient hospital infrastructure.** It starts planning when a visit is booked (or during walk-in intake), gathers human approval for any clinical steps, prints an initial sequence onto the familiar reception receipt, and uses a separate QR-enabled live interface to adjust the operational order when staff capacity and queues change. Its purpose is to reduce preventable delays **without replacing doctors, taking control of medical decisions, or requiring patients to abandon existing hospital procedures**.
