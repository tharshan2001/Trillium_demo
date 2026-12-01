# TVI Team Portal – Design Guide

How the TVI Team Portal looks and behaves. The visual direction comes from the client UI mocks embedded in
*SRS – TVI Team Portal v0.1.0* (login p4, dashboard p9, add lead p11, lead list p15/p24, lead details p16,
pipeline p18, follow-ups p26, documents p32, conversion p34). Follow this guide when adding new screens so
the portals stay consistent.

---

## 1. Principles

1. **Match the client mock first.** Where a mock exists, layout and labels follow it. Where the mock and the SRS
   disagree on *behaviour*, the SRS wins and the difference is listed in the README.
2. **One action, one obvious button.** Each card or page has a single red primary action (Add Lead, Save,
   Complete, Upload). Everything else is outline or ghost.
3. **Status at a glance.** Stages, sources and statuses are always shown as pills with a consistent colour.
4. **Never lose context.** Lead pages keep the lead header and tabs visible. Forms open in side panels or
   dialogs instead of navigating away.
5. **Explain blocks.** When the system refuses an action (stage requirement, permission, validation), say what
   is missing and how to fix it.

---

## 2. Colour

Brand colours were sampled from the client mocks. They are defined in `src/index.css` (`@theme` and `:root`)
and used as Tailwind classes (`bg-brand-500`, `text-brand-600`, …).

| Token | Hex | Use |
|---|---|---|
| `brand-800` | `#7F2A33` | Login gradient (dark end) |
| `brand-700` | `#8F2D35` | Sign In button, hover/pressed, active sidebar item (`--sidebar-primary`) |
| `brand-600` | `#B3323A` | Sidebar background (`--sidebar`), links, logo mark |
| `brand-500` | `#C73D3D` | **Primary** – buttons, active tab, current page, counts, focus ring |
| `brand-200` | `#EDB9BF` | Borders on brand-tinted surfaces, pipeline chevrons |
| `brand-100` | `#F6DCDF` | Subtle brand borders |
| `brand-50` | `#FBF1F2` | Selected/highlighted rows, lead header bar, info callouts, icon chips |

Neutrals:

| Token | Hex | Use |
|---|---|---|
| `--page` | `#FBFBFD` | App background behind cards |
| `--card` / `--background` | `#FFFFFF` | Cards, top bar, dialogs |
| `--foreground` | `#1F1F23` | Body text and headings |
| `--muted-foreground` | `#6B6B73` | Secondary text, labels, timestamps |
| `--muted` | `#F4F4F6` | Table header rows, pipeline stage boxes, read-only fields |
| `--border` | `#ECECEF` | Card and table borders |
| `--input` | `#E2E2E6` | Form control borders |

Semantic colours (Tailwind palette):

| Meaning | Colour | Example |
|---|---|---|
| Success / complete / valid | emerald | `ENROLLED`, `COMPLETED`, `VALID`, passed checks |
| Warning / attention | amber | `FOLLOW UP`, `PENDING`, no next action banner |
| Error / overdue / blocked | red | `OVERDUE`, `REJECTED`, blocked stage move |
| Info / in progress | blue | `INTERESTED`, `APPLICATION STARTED`, `IN PROGRESS` |

The destructive colour is the brand red, so destructive actions use the `destructive` button variant (tinted)
rather than a solid red button. This keeps them distinct from the primary action.

The UI is light-only, as in the mocks.

---

## 3. Typography

- **Font:** Inter (variable, self-hosted via `@fontsource-variable/inter`).
- **Scale:**

| Role | Class | Example |
|---|---|---|
| Page title | `text-2xl font-bold tracking-tight` | "Lead Management", "Good evening, Sarah Kim" |
| Card title | `text-sm font-semibold` (dashboard cards use UPPERCASE titles as in the mock) | "Personal Information", "TODAY'S TASKS" |
| Body / table | `text-[13px]` – `text-sm` | Table rows, detail values |
| Label | `text-xs font-semibold` | Form labels, detail-row labels (muted) |
| Meta | `text-[11px] text-muted-foreground` | Lead ID, timestamps, "Showing 1 – 10 of 38 leads" |
| KPI number | `text-2xl`–`text-3xl font-bold` | Summary cards |
| Table header | `text-[11px] uppercase tracking-wide` on `bg-muted/50` | |

- Required fields have a red asterisk (`text-brand-500`).
- Dates use Toronto time: `MMM d, yyyy`, `MMM d, yyyy, h:mm a`. Recent items use relative time
  ("15 min ago", "Today", "Yesterday").

---

## 4. Shape, spacing, elevation

- **Radius:** base `--radius: 0.625rem`. Cards `rounded-xl`, inputs and buttons `rounded-lg`, pills `rounded-full`.
- **Spacing:** page padding `p-4` (mobile) / `p-6` (≥ lg). Card padding `p-4`. Gap between cards `gap-4`.
  Form grids `gap-4`.
- **Elevation:** flat. Cards are white with a 1px border and `shadow-xs`. Popovers, dialogs and dragged Kanban
  cards are the only raised elements.
- **Max content width:** `1500px`, centred.

---

## 5. Layout

### App shell (`src/app/AppShell.jsx`)

```
┌────────────┬──────────────────────────────────────────────┐
│            │ top bar: [role chip] [Demo] [bell] [avatar ▾] │
│  sidebar   ├──────────────────────────────────────────────┤
│  (red,     │                                              │
│  240px)    │  page content on #FBFBFD                     │
│            │                                              │
└────────────┴──────────────────────────────────────────────┘
```

- **Sidebar:** brand-600 background, white text, logo at top. The 18 items follow the order in the mock. The
  active item is a darker red pill (`bg-sidebar-primary`). Count badges are white pills with red text. Items
  outside the current release open a "planned for a later release" page. Items a role cannot use are hidden.
- **Top bar:** white, 56px. Holds the role chip, notifications and the user menu.
- **Below `lg`:** the sidebar becomes a slide-in sheet opened from a menu button.

### Page header

Breadcrumb (optional) → title → one-line description, with page actions aligned right (`PageHeader`).

### Lead workspace (`features/leads/workspace`)

```
┌──────────┬──────────────────────────────────────────────────┐
│ Leads    │ [avatar] Name · Lead ID │ Program │ Status │ Staff │ Call Email ⋯
│ search   ├──────────────────────────────────────────────────┤
│ list     │ Overview | Follow-Ups & Activities | Documents | History | Convert
│ (≥ xl)   ├──────────────────────────────────────────────────┤
│          │ tab content                               [side panel →]
└──────────┴──────────────────────────────────────────────────┘
```

- The master list on the left appears from `xl`. The selected lead has a brand-50 background and a red left border.
- The header bar is brand-50 with stats separated by brand-200 dividers.
- Tabs are route-based. The active tab is a solid red tab.
- Create/edit forms open in a right-hand **side panel** (`Sheet`, max 448px). Confirmations and short forms use
  a centred **dialog** (max 448–512px).

---

## 6. Components

All components are shadcn/ui (`src/components/ui`) plus project components in `src/components/common`.

### Buttons

| Variant | Use |
|---|---|
| `default` (brand-500) | The one primary action per area |
| `outline` | Secondary actions, filters, Cancel |
| `ghost` | Icon actions in tables (view, download, more) |
| `destructive` | Cancel follow-up, archive, reset data |
| `link` | Inline actions ("Reassign", "View all") |

Icon-only buttons always have an `aria-label` and a tooltip.

### Pills (`badges.jsx`)

Small uppercase rounded pills (`h-5`, `text-[10px]`, border + tint). Tones: `neutral`, `brand`, `blue`, `sky`,
`green`, `yellow`, `orange`, `pink`, `purple`, `teal`, `gray`, `red`.

| Component | Mapping |
|---|---|
| `StageBadge` | New Lead / Contact Attempted / Contacted → neutral · Interested, Application Started/Submitted → blue · Accepted → purple · Deposit Paid → yellow · Enrolled, Started Program → green · Deferred → orange · Lost, Inactive → gray |
| `SourceBadge` | Website/Google → blue · Email Campaign → sky · Social Media → pink · Referral/WhatsApp → green · Partner/Agent → purple · Walk-in → yellow · Event → orange · Returning → teal · Phone/Other → gray |
| `StatusPill` | Pending/Assigned → yellow · In Progress/Submitted → blue · Completed/Valid/Approved → green · Overdue/Rejected/Expired/Missing/Escalated → red · Cancelled/Archived/Draft → gray |
| `PriorityBadge` | Low gray · Normal neutral · High orange · Critical red |

Use the components, not raw colours, so the same status always looks the same.

### Cards

- `SectionCard`: white card with an optional header made of a round brand-50 icon chip, title, description and
  right-aligned actions. This is the standard container for every section.
- `KpiCard` / dashboard `SummaryCard`: icon, uppercase label, large number. They are clickable and open the
  matching filtered list.
- `DetailRow`: label (muted, 40%) and value. Used in read-only detail cards.

### Tables

- Header row on `bg-muted/50`, uppercase 11px labels. Headers may wrap.
- Rows are 13px. A row that needs attention gets a tint (`bg-brand-50/50` for follow-up required,
  `bg-red-50/50` for overdue).
- Actions sit in the last column, right-aligned: view, edit, then a ⋯ menu for the rest.
- Pagination (`Pager`): "Showing x – y of z" on the left, page buttons on the right, current page in red.
- Long text truncates. Tables scroll horizontally on narrow screens instead of squashing.

### Forms

- `Field` wraps label, control and error/help text. Errors show under the field in red with `role="alert"`, and
  the control gets `aria-invalid`.
- Selects use `NativeSelect` (styled native `<select>`) for reliability inside dialogs and forms.
- Free text with a limit uses `CharCounterTextarea` ("0 / 1,000").
- Read-only system fields (current stage, assigned staff) are shown as muted boxes with a lock icon or a link
  to the screen that changes them.
- Validation runs in the browser (zod) and again in the API. Server field errors are mapped back onto the form.
- Buttons show a spinner while saving and are disabled to prevent double submits.

### Feedback

| Situation | Pattern |
|---|---|
| Action succeeded | Toast, top-right (sonner) |
| Field invalid | Inline error under the field |
| Action blocked by a rule | Red callout in the dialog listing what is missing |
| Something needs attention on a page | Banner: amber (warning) or red (overdue) with a link or button to fix it |
| Possible duplicate | Amber inline warning while typing; dialog with matches and "Save anyway" on submit |
| Empty list | `EmptyState`: icon, title, one-line hint, optional action |
| Loading | `LoadingBlock` spinner with label |
| Error / no access | `ErrorBlock` with retry (no retry for 403) |

### Notifications

Bell in the top bar with an unread count. The popover lists the latest 50, newest first. Unread items have a brand-50 background and a red dot.
Types: info (grey icon), warning and urgent (red icon). Clicking a notification opens the related record.

---

## 7. Screen patterns

| Screen | Pattern |
|---|---|
| Login | Full-screen red radial gradient. Left: logo, headline, 4 feature icons. Right: white card form. |
| Dashboard | Greeting + date, view selector (manager). 5 summary cards → pipeline strip → two-column card grid. |
| List pages | Page header with primary action → filter bar card → table card with pager. Filters live in the URL. |
| Pipeline | Filter bar with Kanban/List toggle → KPI cards → horizontally scrolling columns (240px) → recent changes table. |
| Lead detail tabs | Cards in a 2-column grid, activity timeline on the right (≥ 2xl). |

### Pipeline Kanban

- Columns: `bg-muted/40`, title and red count badge, max height with internal scroll.
- Cards: white, name, program, source pill, assignee initials, days in stage, and a full-width
  "Move ›" button. An amber left border means a follow-up is required.
- Drag a card onto a column, or use **Move ›**. Both open the same Change Stage dialog so the requirements are
  always shown before saving.

### Activity timeline

Vertical list. Each entry has a round icon (brand outline; red for escalations), summary, details, who did it,
and date/time on the right.

---

## 8. Iconography

- lucide-react, 16px in buttons and tables, 20px in KPI cards, 24px in page titles.
- Icons always sit next to a text label, except in compact table actions, which have tooltips and `aria-label`s.

Common icons: Dashboard `LayoutGrid`, Leads `UserPlus`, Pipeline `TrendingUp`, Tasks `ListChecks`,
Call `Phone`, Email `Mail`, Meeting `Users`, Upload `Upload`, Stage change `ArrowRightLeft`, History `History`,
Overdue `AlertTriangle`.

---

## 9. Responsive behaviour

| Breakpoint | Behaviour |
|---|---|
| < 640px | Single column; summary cards stack; tables scroll horizontally |
| ≥ 640px (`sm`) | Two-column form grids, 2-up summary cards |
| ≥ 1024px (`lg`) | Fixed sidebar; 5-up summary cards; filter bars in one row |
| ≥ 1280px (`xl`) | Lead master list visible; two-column dashboard sections |
| ≥ 1536px (`2xl`) | Lead overview shows the activity timeline beside the cards |

Target screens are a 1440px-wide desktop (the mock size) and tablets. Mobile is supported but secondary.

---

## 10. Accessibility

- Text and controls meet WCAG AA contrast on white and on the red sidebar.
- Every control has a visible label, or an `aria-label` for icon buttons.
- Focus is visible (3px ring in brand colour).
- Dialogs and sheets trap focus and close with Esc (Radix).
- Errors use `role="alert"` and `aria-invalid`.
- Kanban cards can be picked up with the keyboard (Space), and "Move ›" offers a non-drag alternative.
- Colour is never the only signal: pills always carry a text label.

---

## 11. Copy

- Sentence case for buttons and messages ("Add follow-up", "Mark complete"). Title case is kept where the mock
  uses it (page titles, card titles, "Save Lead").
- Name things the way the SRS does: *Lead*, *Stage*, *Follow-up*, *Counsellor/Staff*, *Application*.
- Error messages say what to do: "Select a closure reason." rather than "Invalid input."
- Demo-only controls are labelled **Demo** and are not part of the production portal.

---

## 12. Adding a new screen

1. Start from `PageHeader` + `SectionCard`s on the page background.
2. Use the existing pills for any stage/status/source/priority.
3. Put the primary action top-right (page) or in the card header (section).
4. Use a side panel for create/edit, a dialog for confirm/short forms.
5. Gate actions with `<Can permission="…">` and add the permission to `src/lib/permissions.js`.
6. Provide loading, empty and error states.
7. Check it at 1440px against the relevant SRS mock, then at tablet and mobile widths.
