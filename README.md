# CareLoop

CareLoop is an Azerbaijani-language ideathon prototype for early diagnosis and diagnostic follow-up. It includes a mobile patient portal and a desktop clinic dashboard, both built in React and TypeScript. All patient and medication records are fictional.

## Run locally

Use Node.js 22.22+ within the 22 series, or Node.js 24+, with npm.

```sh
npm install && npm run dev
```

Open the URL printed by Vite. Use these routes to start the demo.

| Route | Opens |
| --- | --- |
| `/` | Demo role selector |
| `/clinic` | Clinic dashboard |
| `/clinic/patients/aysel` | Aysel's clinic record |
| `/patient/aysel-demo` | Aysel's mobile portal |
| `/patient/aysel-demo/prescription` | Bundled sample prescription |
| `/clinic/prescriptions/rx-aysel-demo/print` | Seeded clinic prescription print view |

Run `npm test` for the domain and storage tests, `npm run typecheck` for TypeScript, and `npm run build` for the static build in `dist/`. A static host must serve `index.html` for direct visits to app routes.

## Jury walkthrough

1. Open the patient portal at a 390px viewport. Aysel requests contact for her overdue preventive screening. Her confirmation is stored in this browser.
2. Open Aysel's separately seeded clinic record. It already contains a screening contact request and a diagnostic report awaiting review. Assign an exam with preparation instructions, verify the preloaded report, then manually add a follow-up. The dashboard updates its counts from these clinic records.
3. Return to the patient portal, open the seeded diagnostic task, and report completion or request support. Reports are flagged as awaiting verification in the patient portal.
4. In the clinic record, create or replace a sample prescription using **Dərman A** and **Dərman B** with fixed daily times and 14- and 28-day durations. Preview the schedule, then open the print view.
5. Open the QR's matching link to the bundled patient prescription. Mark a dose taken or missed to see the local progress update. The clinic adherence view uses its own seeded, patient-reported sample.

Use **Demo məlumatlarını sıfırla** in the clinic header or **Demo ayarları → Demonu sıfırla** in the patient portal to restart that role's scenario. Reset generates fresh dates relative to the browser's local calendar. The patient portal's bell opens reminders based on those dates and local actions. The two roles use separate local storage keys. Contact requests, reminders and responses are simulations, and the QR carries only a URL to the bundled example.

For a separate phone, serve the demo from a phone-reachable origin and open the clinic print view at that origin before scanning. On a trusted shared network, `npm run dev -- --host` exposes the Vite Network URL. Localhost on the laptop can be used for the desktop link walkthrough.
