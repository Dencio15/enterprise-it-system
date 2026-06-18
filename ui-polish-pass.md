# UI Polish Pass — Enterprise IT System

## Goal
One consistency pass across all list/detail pages: shared primitives, unified
headers/filters/badges/dialogs, and visual polish for Employees, Tasks, Inventory,
Users, Forms, and Profile. Not separate one-off redesigns — one coordinated sweep.

---

## Phase 1 — Shared Primitives

Build these once; every other phase consumes them.

- `PageHeader` — title + subtitle + right-side action slot (consistent h1 + spacing)
- `TableToolbar` — search input + filter row + optional status strip (reusable shell)
- `StatusBadge` — canonical badge map for statuses across all entities (employee,
  task, inventory, form) so colors never drift
- `EmptyState` — icon + heading + body + optional CTA (used by every list page)
- Shared `FilterBar` pattern — shadcn Select group for department / status / type
  filters that compose consistently

---

## Phase 2 — Sidebar & AppLayout

- Group nav into labeled sections: **Operations** (Floor Plan, Tasks), **People**
  (Employees, Users), **Resources** (Inventory, Forms)
- Improve active state — stronger highlight, not just text color
- Improve collapsed-mode tooltips (use shadcn Tooltip consistently)
- Move theme toggle into footer area (icon button or settings popover)
- Count badges on nav items: pending tasks, pending form approvals
  (read from existing TanStack Query cache — no new endpoints needed)
- Route-aware breadcrumb support in AppLayout (optional, lower priority)

---

## Phase 3 — List Pages

### Employees
- Status summary cards above table: Total / Active / On Leave / Terminated
- Stronger filter controls: department Select, position Select, status Select
- Make rows clickable (navigate to `/employees/:id`) — edit stays as secondary action
- Row identity: avatar initials chip + name + position/dept subtext (matches EmployeeDetail)

### Tasks
- Tabs: All / Pending / Running / Completed / Failed (with counts)
- Search + filter: by action type, machine hostname, status
- Denser table columns: status badge, action, machine, created, output preview
- Right-side **task detail drawer** (instead of modal) for fast review without losing
  list context
- Failed / Running tasks floated to top within their tab

### Inventory
- Summary strip: Total / Available / In Use / Under Repair / Lost
- Filters: status, condition, assignment target (machine vs employee)
- Split add/edit dialog into tab sections: **Item**, **Purchase**, **Assignment**, **Notes**
- Assignment chip shows actual machine hostname or employee name (not just an ID)
- Warranty-expiring-soon amber indicator (within 30 days)

### Users
- Summary: active, inactive, linked to employee, unlinked counts
- Replace raw `<select>` for employee linking with shadcn `Select` / combobox
- Row identity: avatar initials + "you" badge for current user
- Search by username / email / linked employee name
- Deactivation confirmation copy: explain what access is removed

---

## Phase 4 — Forms & FormComposer

### FormsPage
- Default to **Pending Approval** tab when pending items exist; otherwise All
- Tab counts for All too (not just filtered tabs)
- Stronger pending approval visual — amber left border or highlight row
- Row click opens detail **drawer** (approval note, payload summary, PDF link)
- Split action buttons by workflow stage: draft actions (Edit, Delete) vs approval
  actions (Approve, Reject) vs output actions (Download PDF)
- Search by title, employee name, form type

### FormComposer
- Sticky top action bar: Cancel | Save Draft | (Submit later)
- Recipient picker → reusable combobox (shadcn `Command` + popover)
- Better subject row spacing and label alignment
- Rich-text toolbar in a fixed compact strip (grouped: format / insert / attach)
- Attachment count summary near toolbar
- Unsaved-change confirmation on navigate-away (use `useBeforeUnload` + dialog)

### ImageDropZone
- Replace all `slate-*` hardcoding with CSS token equivalents
- File count display: "3 / 5 images"
- Per-file validation feedback (not just a single error line)
- Thumbnail hover actions: preview (lightbox) + remove button
- Distinct drag-active, disabled, and full (max-files-reached) visual states

---

## Phase 5 — ProfilePage

Redesign as an account settings page:

- Header: avatar initials circle, username, email, role badge
- Two-column desktop layout: **Account details** (left) | **Security** (right)
- Password change: add confirmation field; disable submit unless both new-password
  fields match and differ from current
- Inline success/error messages (not relying solely on mutation loading state)
- Save button disabled unless fields are actually dirty (compare to initial values)

---

## Phase 6 — Final Consistency Pass

- Audit all dialogs: every confirm/destructive dialog uses the same pattern
  (AlertDialog with red action, cancel on left)
- Audit all empty states: every list page uses `EmptyState` component
- Audit spacing: `gap-3` / `gap-4` / `gap-5` used consistently per context
- Audit badge colors: `StatusBadge` used everywhere, no inline color strings
- Loading skeletons: at minimum a pulse placeholder for every table/list
- Review all `onInteractOutside` dialogs — add `e.preventDefault()` on any
  form dialog that has required fields

---

## Implementation Notes

- All new components go in `components/ui/` (primitives) or `components/shared/`
  (composed patterns like `PageHeader`, `EmptyState`)
- No new API endpoints required for Phase 1–3 — all data already fetched
- Task drawer (Phase 3) uses existing `useTasks` + `useTask(id)` hooks
- Form drawer (Phase 4) uses existing `useForms` hooks
- Sidebar badge counts read from existing query caches (no polling)
- Theme toggle: move from wherever it currently lives into sidebar footer

---

## Status

Not started. Resume from Phase 1.
