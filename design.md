# TVI Team Portal – Design Guide

How the TVI Team Portal looks and behaves. Layouts started from the client UI mocks in
*SRS – TVI Team Portal v0.1.0* and were refined after a UX review against leading CRM and admissions products
(HubSpot, Pipedrive, Linear, Attio, Slate, Salesforce Education Cloud). Strategic intent lives in
[PRODUCT.md](PRODUCT.md). Follow this guide when adding screens so all six portals stay consistent.

---

## 1. Principles

1. **Own the brand.** Trillium red carries the sidebar, primary actions and selection, on calm white surfaces.
2. **Next action first.** Every screen answers "what do I do now?" before showing reference data.
3. **Rules you can see.** If something is blocked or required, say so before the user clicks.
4. **One primary action per view.** One red button per screen or panel; everything else is ink, outline or ghost.
5. **Calm density.** Lists over card grids, sentence case, quiet status pills, no decorative chrome.

---

## 2. Colour

The Trillium theme from the client UI mocks: a red sidebar and red brand accents on white surfaces.
Tokens live in `src/index.css`.

| Role | Tokens | Where |
|---|---|---|
| Brand red | `brand-500` `#C73D3D` (primary), `brand-600` `#B3323A`, `brand-700` `#8F2D35`, tints `brand-50/100/200` | Sidebar (`#B3323A`, active item `#8F2D35`), primary buttons, selected states (segmented controls, filter chips, current page), avatars, current stage, funnel bars, overdue and alerts |
| Surfaces | `--page` `#FBFBFD`, `--card` `#FFFFFF`, `--muted` `#F4F4F6`, `--border` `#ECECEF` | Page, cards, tables, inputs |
| Text | `--foreground` `#1F1F23`, `--muted-foreground` `#6B6B73` | Body text, labels, meta |
| Neutral scale | `ink-50 … ink-950` | Pill backgrounds, light rules, upcoming stages |

Rules:
- One solid red primary button per view; secondary actions use the darker `ink` button variant (brand-700) or outline.
- Semantic colours (emerald, amber, blue, violet, orange) appear only inside status pills, as a dot plus a tinted label.
- Focus ring: 2px solid red with a 2px offset on light surfaces, white on the red sidebar and login (`data-surface="dark"`).

Measured contrast (WCAG AA): muted text `#6B6B73` on white 5.3:1, white on sidebar red 6.1:1, red `#C73D3D` on white 5.0:1.

---

## 3. Typography

- **Inter** (variable, self-hosted). One family for everything.
- Fixed scale, ratio ~1.15: page title 22px semibold (tracking −0.01em), section title 14px semibold, body 14px,
  meta 12px. **Nothing smaller than 12px** carries information.
- Sentence case everywhere: titles, buttons, tabs, pills. No uppercase eyebrows.
- Numbers use tabular figures (`.tabular`) in tables, counts and dates.
- Dates in Toronto time: `MMM d, yyyy`, `MMM d, yyyy, h:mm a`; relative within a day ("3 h ago");
  due labels as "Overdue · Nov 30", "Today 3:30 PM", "Tomorrow 9:00 AM".

---

## 4. Shape, spacing, elevation

- Radius: base 10px; cards 14px (`rounded-xl`), controls 8px, pills 6px.
- Spacing: page padding 24/32px, gaps of 20px between sections, 12–16px inside.
- Flat: 1px borders on white. Shadows only on things that float (popovers, dialogs, dragged cards, the bulk-action bar).

---

## 5. Layout

### App shell
- **Sidebar** (256px, Trillium red): logo, then four labelled groups (Recruitment, Admissions, Resources, Me). The
  current item is a darker red pill. Items from later releases are dimmed with a "Soon" tag.
- **Top bar** (white, 56px): search / command palette trigger (⌘K), Demo menu, notifications, account.
- **Skip to content** link is the first focusable element.

### Lead record
```
Breadcrumb
Name (H1)  [stage pill]                    [owner] [Log call] [Log email] [Add follow-up] [⋯]
LD-000163 · Programme · Source · Added …
━━━━━━━━━━━━━━━━ stage path (done light red · current red · upcoming grey), clickable ━━━━━━━━━━━━━━━━
Next step: Follow up re: intake · Overdue · Nov 30                                           [Done]
Overview | Follow-ups 2 | Documents 1/3 | History | Convert to application   (underline tabs)
┌ Details panel (320px) ┐ ┌ Activity: note composer · filter chips · timeline ┐
```

---

## 6. Components

| Component | Use |
|---|---|
| `Button` | `default` (red) once per view · `ink` (dark red) for secondary actions in a section · `outline` · `ghost` for icon actions · `destructive` (tinted) |
| `StageBadge` | Neutral pill with a coloured dot; the stage name always shown |
| `StatusPill` | Dot plus tinted label for task, document and application statuses |
| `SourceLabel` | Lead source as plain muted text (reference data, never a pill) |
| `PriorityBadge` | Shown only for High and Critical |
| `TabBar` / tab nav | Underline tabs with optional counts; red underline on the active tab |
| Filter chips | Rounded chips; active = red fill |
| Segmented control | Small radiogroup with red active state (Team / My applicants, Board / List) |
| `SectionCard` | Plain title row + body; no icon chips |
| `StageFunnel` | All 13 stages in one row, bar height = volume; closed outcomes separated |
| `StageStepper` | The 10-step admissions path on the lead record |
| Task rows | Checkbox to complete (asks for outcome), due label, overflow menu; completion toast has **Undo** |
| `MoveStageDialog` | Stage list showing *Current · Needs details · Not ready · Not your role*, with the requirement and what is missing |
| `DatePicker` / `DateTimePicker` | Calendar popover in `MMM d, yyyy` + 15-minute time slots |
| Bulk bar | Floating dark-red bar when rows are selected (e.g. bulk reassign) |
| `LoadingBlock` | Skeleton rows, not spinners |
| Command palette | ⌘K: search leads, jump to pages, actions; `?` lists shortcuts |

---

## 7. Screen patterns

| Screen | Pattern |
|---|---|
| Login | Full-screen Trillium red gradient; white sign-in card; dark-red Sign in button |
| Dashboard | Greeting + one-line text stats → **Today** queue (overdue first, complete/call/email inline) + Applicants needing action → full-width funnel → recent leads, documents to review, activity feed |
| Leads | Saved views as tabs → search and filters → dense table (name link, contact, programme, stage, source text, owner, last contact, in stage, ⋯) → bulk actions |
| Pipeline | Text summary (click "need follow-up" to filter) → Board/List → neutral columns; while dragging, columns that are not allowed are dimmed and labelled |
| Lead record | See layout above |
| Documents | **Admission checklist** with completeness bar and per-item Upload / View, then the full document table |
| Conversion | Form + pre-conversion checks + live application preview; success state; history only when it exists |

---

## 8. Keyboard

| Keys | Action |
|---|---|
| ⌘K / Ctrl K | Search and commands |
| / | Focus the page search |
| N | New lead |
| G then D / T / L / P | Dashboard, My tasks, Leads, Pipeline |
| ? | Shortcut list |

All dialogs close with Esc; Kanban cards can be picked up with Space and moved with arrow keys; every card also
has a "Move stage…" menu item as a non-drag path.

---

## 9. Accessibility

WCAG 2.2 AA: contrast as above, visible 2px focus ring, skip link, labels on every control (icon buttons have
`aria-label`), names in tables are real links, tab lists and radio groups use proper roles, status never relies on
colour alone, reduced motion respected.

---

## 10. Copy

- Sentence case; name things as the SRS does (lead, stage, follow-up, application).
- Errors say what to do ("Select a closure reason.").
- Blocked actions explain the missing requirement in plain language.
- Demo-only controls sit under the **Demo** menu and are not part of the production portal.

---

## 11. Adding a screen

1. `PageHeader` (title, one-line description, one primary action) on the page background.
2. Prefer lists and tables to card grids; use `SectionCard` for grouped content.
3. Use the shared pills, tabs, chips and segmented controls; never invent new colour meanings.
4. Keep one red primary action per view; never invent new colour meanings for status.
5. Gate actions with `<Can permission="…">`; provide skeleton, empty and error states.
6. Check it at 1440px, tablet and mobile, keyboard-only, and against this guide.
