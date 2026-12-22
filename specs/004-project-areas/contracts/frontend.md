# Frontend contract: Project Areas

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md) |
**Research**: [../research.md](../research.md)

## Routes

Added under the existing `projectRoute` in `src/app/router/routes.tsx`.

| Path | Component | Loader | Notes |
| --- | --- | --- | --- |
| `/projects/$projectId/areas` | `ProjectAreasPage` | `ensureQueryData(projectAreasQuery(projectId))` | A new section; `pendingComponent` is `LoadingState` "Loading the areas…" |

- `ProjectLayout` gains a nav item "Areas" (lucide `Layers` icon) between "Description" and
  "Settings" (FR-010).
- The unknown-section redirect and the default section (Description) are unchanged.

## Components

Principle V: new components are built first with Storybook stories. The developer reviews them
(checkpoint C2 in the plan) before the page uses them.

### New in `components/ui`

| Component | Built on | Stories (states) | Notes |
| --- | --- | --- | --- |
| `SortableList` (parts: `Root`, `Item`, `Handle`) | `@dnd-kit/react` (`DragDropProvider`, `useSortable`), `IconButton` | idle; dragging with drop placeholder; keyboard move in progress (play function); disabled handle; single item; empty; long list scrolling; reduced motion | [R-11](../research.md#r-11-the-reusable-sortablelist). Generic over items with `id`. `onMove({ id, fromIndex, toIndex })` fires once per drop, only on change. English announcements with item labels and 1-based positions. No area knowledge |
| `NumberField` (in `Field`) | Base UI `NumberField` + `Field` | default; with suffix `%`; focused; error; disabled; min and max reached | [R-13](../research.md#r-13-share-input). Whole numbers, increment and decrement buttons, label, description, error. Bound into `useAppForm` as `field.NumberField` |

### Feature components in `features/projects/components`

Non-trivial, so they get stories and are part of the C2 review:

| Component | Stories (states) | Notes |
| --- | --- | --- |
| `ProjectAreaRow` | saved and unchanged; changed ("Unsaved changes" label, Save enabled); saving; field errors; name taken; conflict with "Load latest"; draft (Discard, handle disabled); deleted by someone else (draft with the note); maximum-length text; narrow container | Presentational form row. Props: `area` (values + version) or `draft`; `onSave(values, version) → Promise`; `onDelete()`; `onDiscard()`; `onDirtyChange(dirty)`; `handle` slot. It owns its `useAppForm` and Zod schema, not the mutations ([R-12](../research.md#r-12-row-editing-dirty-state-and-conflicts)) |
| `AreaShareTotal` | 100 % (complete); under (90 %, 10 % missing); over (110 %, 10 % over); with an unsaved preview ("With unsaved changes: 100 %"); no areas (hidden) | `role="status"`; icon plus text, never color alone; exact wording of FR-014 (FR-013, FR-014) |
| `AreaTemplatePicker` | two templates; applying (pending, both disabled); error with retry | Inside `EmptyState`: a short explanation of areas, one card per template listing its area names and shares, an "Add an area yourself" action (FR-019) |
| `DeleteProjectAreaDialog` | default; with unsaved changes; pending; error | `AlertDialog` naming the area: "Delete the area "Design"?"; for a changed row it adds that the unsaved changes will be lost (FR-016) |

Single-use, so no stories:

| Component | Purpose |
| --- | --- |
| `ProjectAreasPage` (pages) | Loads `projectAreasQuery`. Shows `AreaTemplatePicker` when there are no areas and no drafts; otherwise `AreaShareTotal`, the `SortableList` of `ProjectAreaRow`s, and "Add area" (disabled at 20 with the reason). Wires the mutations, the drafts, the dirty set and `useUnsavedChangesGuard`, plus `UnsavedChangesDialog` |

### Existing, reused

`AlertDialog`, `Button`, `IconButton`, `Card`, `EmptyState`, `Field`/`TextField`/`TextAreaField`,
`InlineError`, `LoadingState`, `SectionBoundary`, `Toast`, `UnsavedChangesDialog`,
`useUnsavedChangesGuard`, `LoadLatestDialog`, `useAppForm`, `toFieldErrors`.

## API layer (`features/projects/api`)

| Export | Kind | Key / effect |
| --- | --- | --- |
| `projectKeys.areas(id)` | query key | `['projects', 'detail', id, 'areas']`. Under the project's key, so removing or invalidating a project covers its areas |
| `projectAreasQuery(id)` | `queryOptions` | `GET …/areas`; `staleTime` 0 |
| `useSetUpProjectAreas(id)` | mutation | `POST …/areas/setup`; writes the response into the areas cache |
| `useAddProjectArea(id)` | mutation | `POST …/areas`; writes the response |
| `useUpdateProjectArea(id)` | mutation | `PUT …/areas/{areaId}`; writes the response |
| `useDeleteProjectArea(id)` | mutation | `DELETE …/areas/{areaId}?version=`; writes the response |
| `useMoveProjectArea(id)` | mutation | `PUT …/areas/{areaId}/position`. `onMutate` writes the reordered list (optimistic) and keeps the previous one; `onError` restores it; `onSuccess` writes the response; a 409 invalidates the areas query |
| All five mutations | - | Before the response is written, a read of the areas still running is cancelled, so an older list cannot replace it |
| `isProjectAreaChanged(error)` | function | `ApiError` with code `ProjectAreaChanged` or `ProjectAreasChanged` |
| `ProjectAreas`, `ProjectArea` | types | From `schema.d.ts` (`ProjectAreasModel`, `ProjectAreaModel`) |

## Shared additions

| Where | Addition |
| --- | --- |
| `package.json` | `@dnd-kit/react` ^0.5.4, `@dnd-kit/helpers` ^0.5.4 |
| `src/lib/forms/useAppForm.ts`, `FormFields.tsx` | `FormNumberField`, registered as `NumberField` |
| `features/projects/limits.ts` | `areaNameMaxLength = 100`, `areaDescriptionMaxLength = 1_000`, `areaShareMin = 0`, `areaShareMax = 100`, `maxAreas = 20` (equal to `ProjectAreaLimits`) |
| `features/projects/schemas.ts` | Zod `projectAreaFormSchema`: name trimmed 1..100 and unique among the other rows (case-insensitive, for quick feedback), description ≤ 1,000, share an integer 0..100 |
| `features/projects/areaTemplates.ts` | `areaTemplates`: `full-software-development` and `only-implementation` with the exact content of spec FR-021 ([R-07](../research.md#r-07-templates-live-in-the-frontend)) |
| `features/projects/index.ts` | Exports `ProjectAreasPage` and `projectAreasQuery` for the router |

## Behaviour rules

- **Row Save** is disabled when the row equals its saved values and while it saves. It shows
  progress while saving. Enter in the name or share field submits the row. A changed row or a draft
  shows an "Unsaved changes" label. On success the row resets to the response's values and version,
  a toast says "Area saved", and focus stays where it was: on Save, or in the field after Enter
  (FR-012, FR-028).
- **Row starting values** come from the area when the row mounts, from its own saves, from "Load
  latest" after a conflict, and from a refetch only while the row is unchanged. A background
  refetch never replaces typed values.
- **"Add area"** appends a draft at the end with focus in its name field. The share is 100 when the
  project has no stored areas and no drafts, else 0. Several drafts may exist and count toward 20.
  "Discard" removes a draft without confirmation (FR-015).
- **Focus after delete or discard**: the next row's handle, else the previous row's, else the
  section heading (FR-016).
- **"Delete"** on a saved row opens `DeleteProjectAreaDialog`. The confirm button shows progress,
  and the dialog stays open on failure with the message (FR-016).
- **Leaving** the section, the project or the tab with any changed row or any draft asks first
  (FR-017). A confirmed project delete (Settings) is not affected.
- **Moving** works only from the handle. A drop writes the new order at once and focus stays on
  the moved handle. While a move or a delete is pending, dragging is unavailable. On failure the
  order reverts and a toast explains why; on 409 the list reloads, keeping changed rows (FR-022 to
  FR-025).
- **Template choice**: both template cards are disabled while one applies. On any 409
  (`ProjectAreasNotEmpty`, or `ProjectAreasChanged` when another member applied a template at the
  same moment) the list refetches and shows the areas another member added (FR-020).
- **Share total** shows the stored total with its difference from 100 %. When typed shares differ
  from the stored ones (drafts included), it adds "With unsaved changes: T %" (FR-013, FR-014).
- **Conflict in a row** (`ProjectAreaChanged` or `ProjectAreasChanged`): an inline message in the
  row, the typed values kept, and "Load latest" with the confirmation of feature 003 (FR-027).
- **Area deleted by someone else**: a 404 on a row save, or a refetch without the area, turns a
  changed row into a draft that keeps the typed values, with the note "This area was deleted by
  someone else". An unchanged row leaves the list. A 404 on delete just removes the row. If the
  project itself is gone, feature 003's "This project no longer exists" appears with the way home.
- **Names and descriptions** render as text only (FR-029). Long values wrap inside their fields.
- **Small screens**: a container query stacks the row beside its handle column: name, share,
  description, then the footer with the unsaved label and the actions ([R-14](../research.md#r-14-layout-of-a-row-and-small-screens)). No horizontal
  overflow at 360 points.

## Test obligations

Vitest + RTL + MSW in jsdom, plus the Storybook browser project for drag and keyboard moves.
Elements are queried by role and label.

| File | Covers |
| --- | --- |
| `features/projects/projectAreas.test.tsx` | The Areas nav item and address. Empty state with both templates; applying each sends the template content and shows the rows; a template conflict (409) shows the current areas. Editing a row: Save enabled only when changed, the request body, the toast, field errors from the client and the server (name taken, share out of range), decimals rejected. "Add area": focus, pre-filled 100 or 0, save appends, discard, disabled at 20. Delete: confirm sends the request with the version, cancel sends nothing. Share total texts for under, over and 100 %. Move: a failed move restores the order (driven through `onMove`, since jsdom has no layout), and a 409 refetches while a changed row keeps its values; dragging disabled while a move or a delete is pending. Unsaved-changes prompt on leaving with a changed row or a draft. Row conflict with "Load latest" and its confirmation. Unsaved-total preview. Focus after save, delete and discard; Enter saves from the name field. An area deleted by someone else (404 on save, and missing after a refetch) becomes a draft with the note; a 404 when the project is gone |
| `features/projects/areaTemplates.test.ts` | Each template: names unique, shares total 100, descriptions within the limit, exact order and content of FR-021 |
| `features/projects/schemas.test.ts` (extended) | `projectAreaFormSchema`: trimming, empty and long names, duplicate name in other case, description limit, share bounds and integers |
| `components/ui/SortableList/SortableList.test.tsx` | Handle labels and description, a disabled handle that still takes focus, a new order from the caller |
| `components/ui/SortableList/SortableList.stories.tsx` (play functions, browser) | Keyboard: pick up, move down two, drop, `onMove` with indexes, announcements in the live region; Escape cancels without `onMove`; pointer drag reorders; a disabled item cannot be picked up |
| `components/ui/Field/NumberField.test.tsx` | Label wiring, the error linked to the input (`aria-invalid`, `aria-describedby`) so it is announced, arrow-key stepping, bounds, empty value |
| `features/projects/components/ProjectAreaRow.test.tsx` | Dirty reporting, Save and Discard states, server field errors on the right fields and linked to their inputs, reset after save |
| `features/projects/components/AreaShareTotal.test.tsx` | The three total texts of FR-014, and the unsaved preview shown only when given |
| `features/projects/components/DeleteProjectAreaDialog.test.tsx` | Cancel and Escape call nothing; Confirm calls `onConfirm` once |
