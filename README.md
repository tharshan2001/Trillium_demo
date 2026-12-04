# Trillium VI – TVI Team Portal (mock UI)

Clickable mock of the **TVI Team Portal** for the Trillium Vocational Institute Training Management Platform.
It covers **SRS v0.1.0, §3.1 – §3.3.8** and follows the client UI mocks embedded in the SRS.

All data comes from a mock REST API (MSW) that runs in the browser, so no backend is needed. The mock API uses the
SRS table and column names, so it doubles as a draft contract for the Laravel backend.

**Live demo:** https://tharshan2001.github.io/Trillium_demo/

Colours, typography, components and layout rules are documented in [design.md](design.md).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build (mock API included)
npm run lint
```

Requires Node 20+.

### Demo accounts

Password for every account: `Trillium@2026`

| Role | Email |
|---|---|
| TVI Team (counsellor) | sarah.kim@tvi.ca · maria.reyes@tvi.ca · jay.patel@tvi.ca · chris.romero@tvi.ca |
| TVI Team Manager | michelle.tran@tvi.ca |
| Management Operator | farah.haddad@tvi.ca |
| LMS Manager | jason.lee@tvi.ca |
| Placement Coordinator | maria.santos@tvi.ca |

Counsellors see only their assigned leads. The Team Manager sees the whole team and is the only role that can assign or
reassign leads. The Management Operator, LMS Manager and Placement Coordinator each get their own dashboard. The
LMS Manager and Placement Coordinator have no access to lead pages, so those return *access denied*.

### Demo tools (top bar → **Demo**)

- **Advance 1 hour / 1 business day:** shifts the mock clock so follow-up reminders, overdue alerts and escalations
  (SRS §3.3.5) can be shown live. Reset the clock to return to real time.
- **Simulate website lead (API):** posts a lead to `POST /api/public/leads` with an API key and an idempotency key.
  **Resend last submission** shows that a repeated submission does not create a duplicate.
- **Reset demo data:** restores the seed data. Data otherwise persists in `localStorage`.

The read-only application page has demo buttons that simulate events owned by other modules: the applicant submitting,
Finance confirming the deposit, and the contract being signed. Use them to unlock the later pipeline stages.

## What is covered

| SRS | Screen / behaviour |
|---|---|
| §3.1 | Login, logout, forgot/reset password, role-based access in the UI and enforced by the API |
| §3.2.1 | TVI Team dashboard: summary cards, 13-stage pipeline strip, Today's Tasks, Recent Leads, Applicants Requiring Action (+ full Action Centre), Pending Applications, Pending Documents, Recent Activity, My/Team views |
| §3.2.2 | Management Operator executive dashboard: global filters (apply, clear, refresh, CSV export, saved view), Today's Action Centre (assign, note, contact, escalate, complete; other managers' items view-only), recruitment/student/finance/cohort KPIs against targets and the previous period, recruitment funnel chart, receivables aging bar chart, cash collected trend (smooth line with shaded area), quick navigation with alert counts, News & Intelligence placeholder |
| §3.2.3 | LMS Manager dashboard: summary cards, Today's Sessions with session details, At-Risk Learners, Recent Activity |
| §3.2.4 | Placement Coordinator dashboard: summary cards, Active Placement Queue with student details, Document Deadlines with urgency, Facility Availability Summary |
| §3.3.1 | Add Lead (validation, duplicate check, auto-assignment to the Team Manager) and lead capture API (API key, validation, idempotency) |
| §3.3.2 | Lead list with search, filters, sorting, pagination, view/edit/reassign actions |
| §3.3.3 | Lead workspace (Overview) and Edit Lead with field-level update history |
| §3.3.4 | Pipeline Kanban (drag-and-drop or **Move**) and list view; minimum-requirement checks per stage; reasons/review dates for Lost, Deferred and Inactive; stage history |
| §3.3.5 | Reassign with reason and history; follow-up reminder timeline in Toronto business hours (holidays included), escalation, no duplicate tasks, open follow-ups move to the new owner |
| §3.3.6 | Follow-ups (create, edit, reschedule with reason, complete with outcome, cancel, escalate), calls/emails/meetings log, notes, activity timeline, next-action prompt |
| §3.3.7 | Documents: upload with type/size/content validation, verify/reject (remarks required), replace → new version, version history, archive, restricted access to archived/previous versions |
| §3.3.8 | Convert to Application with pre-conversion checks, duplicate protection, failed-attempt record, conversion history |

The Management Operator, LMS Manager and Placement Coordinator each have their own sidebar, following the client mocks
of their screens. Sidebar items outside this scope open a *planned for a later release* page.

## Decisions to confirm with the client

Where the UI mocks and the SRS text disagree, the mock UI does the following:

| Topic | UI mock | SRS text | Implemented |
|---|---|---|---|
| Document upload | PDF, JPG, PNG – 10 MB | Images only – 50 MB | SRS rule: JPG and PNG, 50 MB. Set in `DOCUMENT_UPLOAD` in `src/lib/constants.js` |
| Pipeline stages | Shows *Qualified* and *Follow Up Required* | 13 stages | The 13 SRS stages. *Follow up required* is a flag and KPI |
| Edit Lead | Stage and staff editable | Only via Pipeline / Lead Assignment | Read-only, with *Change stage* / *Reassign* shortcuts |
| Add Lead | Assigned Staff and Current Stage fields | Auto: New Lead → Team Manager | Stage fixed to New Lead. Staff defaults to the manager, and only the manager can change it |
| Conversion eligibility | *Accepted / Deposit Paid* | Application created when the lead reaches *Application Started* | From *Interested* (SRS order) |
| Dashboard cards | 4 | 5 | 5 (adds Overdue Tasks) |
| Lead ID | `L-1001` and `LD-000154` | Unique number | `LD-000154` format |

Other assumptions:
- An "unassigned" lead is one still assigned to the Team Manager.
- The escalation recipient is the Management Operator.
- Lost reasons come from the proposal.
- Lead sources and residential statuses follow the Lead Details table in the SRS. The SRS's separate Lead Sources table still lists only 10 sources, so the client needs to confirm which list is right.
- Recruitment KPIs and the funnel on the Operator dashboard come from the lead data. Student, finance, cohort, LMS and placement figures are sample data, because those modules are outside this mock. The Operator, LMS and Placement dashboards follow the designs in the current SRS. Every Operator filter applies to those records. Leads have no campus or manager of their own, so each gets a fixed sample value; student status does not apply to prospects, and the Action Centre is filtered by manager only.
- Business hours are 9:00–17:00, Mon–Fri, America/Toronto, with Ontario statutory holidays.
- Manager and operator reminder alerts are batched (one notification per alert type per run) so the inbox stays readable. Counsellors get one notification per task.

## Project structure

```
src/
  app/                 router, app shell (sidebar, top bar, notifications, demo tools)
  components/ui/       shadcn/ui components
  components/common/   badges, layout cards, form fields, file dropzone
  features/
    auth/              login, password reset, auth context, <Can>
    dashboard/         dashboard, action centre
    leads/             list, form, workspace tabs, pipeline, assignment, follow-ups, documents, history, conversion
    tasks/             My Tasks
  lib/                 API client, permissions, constants, business-time, formatting, query helpers
  mocks/               MSW worker, handlers, in-memory DB + seed, stage rules, reminder engine
```

`src/lib/permissions.js` is the single role → permission map, and both the UI and the mock API use it.

## Deployment (GitHub Pages)

Every push to `main` builds and publishes the site with `.github/workflows/deploy-pages.yml`.
The repository's **Settings → Pages → Source** must be set to **GitHub Actions**.

- The site is served under `/<repo-name>/`. The workflow sets `BASE_PATH` for the build. To check it locally, run
  `npm run build:pages`, then `BASE_PATH=/Trillium_demo/ npx vite preview` and open `/Trillium_demo/`.
- `dist/404.html` is a copy of `index.html`, so deep links and page refreshes work on Pages.
- The mock API runs in each visitor's browser, so data is per visitor. **Demo → Reset demo data** restores it.

## Switching to the Laravel API

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_API_BASE_URL` to the backend (for example `https://api.tvi.example/api`) and `VITE_USE_MOCKS=false`.
3. Implement the endpoints in `src/mocks/handlers/*`. Request and response shapes, status codes (401/403/409/422)
   and the `{ message, errors }` error format are what the UI expects.

The UI talks to the API only through `src/lib/api-client.js` (Bearer token) and the hooks in `src/features/*/api.js`.

## Stack

React 19 · Vite · JavaScript · Tailwind CSS v4 · shadcn/ui (Radix) · React Router 7 · TanStack Query ·
react-hook-form + zod · dnd-kit · date-fns (+ tz) · MSW · Inter
