# Frontend contract: Project Basics

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md) | **Research**: [../research.md](../research.md)

## Routes

All under the existing `_authenticated` layout (`src/app/router/routes.tsx`).

| Path | Component | Loader / guard | Notes |
| --- | --- | --- | --- |
| `/` | `HomePage` (changed) | none | Project list replaces the greeting (R-16) |
| `/projects/$projectId` | `ProjectLayout` | `params.parse` rejects a non-GUID with `notFound()`; loader `ensureQueryData(projectQuery(id))`, a 404 throws `notFound()` | Heading with the project name, `SectionLayout` with the menu, `Outlet` |
| `/projects/$projectId/` | none | `redirect` to `description` (replace) | Default section |
| `/projects/$projectId/description` | `ProjectDescriptionPage` | none | Write / Preview, save |
| `/projects/$projectId/settings` | `ProjectSettingsPage` | none | Rename form, delete area |
| `/projects/$projectId/$` | none | `redirect` to `description` (replace) | Unknown section (FR-018) |

`notFound()` renders the existing `AppNotFoundComponent` ("page not found"), so a deleted project,
an outsider and a malformed id all look the same (FR-005).

## Components

Principle V: built first, with Storybook stories, and reviewed by the developer (checkpoint C2 in
the plan) before pages use them.

### New in `components/ui`

| Component | Built on | Stories (states) | Notes |
| --- | --- | --- | --- |
| `AlertDialog` (parts: `Root`, `Trigger`, `Popup`, `Title`, `Description`, `Actions`, `Close`) | Base UI `AlertDialog` | default, danger, with form content, pending (not dismissible) | Focus trap and return by Base UI; hard-shadow popup, backdrop |
| `TextArea` + `TextAreaField` (in `Field`) | Base UI `Field` + `<textarea>` | default, focused, filled with long text, near limit, over limit (error), disabled | Monospace font token, `min-block-size` about 20 lines, vertical resize, auto-grow up to the viewport then scroll; counter `12,345 / 50,000` linked by `aria-describedby`, announced politely only near the limit |
| `Tabs` (parts: `Root`, `List`, `Tab`, `Panel`) | Base UI `Tabs` | default, second tab selected, keyboard focus | Neo-Brutalist tab row; `keepMounted` panels supported |
| `MarkdownView` | `react-markdown` + `remark-gfm`, lazy | headings, lists, code, quote, table, links, empty ("Nothing to preview"), raw HTML and script dropped, image shown as link | R-10: `skipHtml`, safe `urlTransform`, links `target="_blank" rel="noopener noreferrer"`, tables in a scroll container |
| `Toast` (`ToastProvider`, `ToastViewport`, `useToast`) | Base UI `Toast` | success, error, stacked, reduced motion | Provider in `src/app/providers.tsx` (R-17) |
| `EmptyState` | plain | with action, without action | Title, text, optional action slot |

### New in `components/layout`

| Component | Stories | Notes |
| --- | --- | --- |
| `SectionLayout` (parts: `Root`, `Nav`, `NavItem`, `Content`) | desktop (menu left), mobile (row on top), many items overflowing on mobile, long project name, keyboard focus | R-09: `<nav aria-label>`, `aria-current="page"` on the current item, current state not by colour alone; `NavItem` takes a `render` element for the router `Link` |

### Existing, reused

`Button`, `ButtonLink`, `IconButton`, `Card`, `Field`/`TextField`, `InlineError`, `Link`,
`LoadingState`, `SectionBoundary`, `AppShell`.

### Feature components in `features/projects/components`

Reviewed in Storybook with the components above (spec FR-040 names the two-step confirmation):

| Component | Stories (states) | Notes |
| --- | --- | --- |
| `DeleteProjectDialog` | step 1, step 2 not matching, step 2 matching, pending, error | Presentational: `projectName`, `open`, `onOpenChange`, `onConfirm`, `pending`, `error`; no data fetching, so it can be built and reviewed before the pages (R-14) |

Single-use, so no stories (constitution V):

| Component | Purpose |
| --- | --- |
| `ProjectList` | Loading, error with retry, empty (`EmptyState` + "New project"), list of `Card` links; long names wrap |
| `CreateProjectDialog` | `AlertDialog`-style dialog with the name form; navigates to the new project on success |
| `ProjectDescriptionForm` | `Tabs` Write / Preview, `TextAreaField`, Save, conflict and deleted-project messages |
| `RenameProjectForm` | Name field, Save |
| `DeleteProjectArea` | Danger area that opens `DeleteProjectDialog` and connects it to `useDeleteProject` |
| `UnsavedChangesDialog` | "Stay" / "Leave without saving", driven by `useUnsavedChangesGuard` |

## API layer (`features/projects/api`)

| Export | Kind | Key / effect |
| --- | --- | --- |
| `projectKeys` | query keys | `['projects']`, `['projects', 'list']`, `['projects', 'detail', id]` |
| `projectListQuery` | `queryOptions` | `GET /api/projects` |
| `projectQuery(id)` | `queryOptions` | `GET /api/projects/{id}`; `staleTime` 0 so returning to a project refetches |
| `useCreateProject` | mutation | `POST`; seeds the detail cache with the response; invalidates the list |
| `useRenameProject` | mutation | `PUT …/name`; writes the response into the detail cache; invalidates the list |
| `useUpdateProjectDescription` | mutation | `PUT …/description`; writes the response into the detail cache |
| `useDeleteProject` | mutation | `DELETE`; removes the detail cache entry; invalidates the list |
| `isProjectChanged(error)` | function | `ApiError` with code `ProjectChanged` |

Types come from `src/lib/api/schema.d.ts` (`ProjectModel`, `ProjectListModel`, requests),
regenerated after the server change. No hand-written API types.

## Shared additions

| Where | Addition |
| --- | --- |
| `src/lib/api/errors.ts` | `ApiError.errors: Record<string, string[]>` read from problem details (R-12) |
| `src/lib/forms` | `useAppForm` (`createFormHook`) binding `TextField`, `TextAreaField`, `SubmitButton`; `toFieldErrors(apiError, fieldNames)` |
| `features/projects/limits.ts` | `nameMaxLength = 100`, `descriptionMaxLength = 50_000`, matching `ProjectLimits` |
| `features/projects/schemas.ts` | Zod: `projectNameSchema` (trim, 1..100), `projectDescriptionSchema` (max 50,000) |
| `features/projects/hooks/useUnsavedChangesGuard.ts` | R-13 |

## Behaviour rules

- Save buttons are disabled when the form equals the saved value and while saving; they show
  progress while saving (FR-024, FR-035).
- After a successful save the form resets to the saved value and the new `version`; a toast
  confirms.
- A form takes its starting value and `version` from the project data when it mounts and after its
  own successful save, and at no other time. A background refetch of `projectQuery` (window focus,
  invalidation) updates the cache and the heading but never resets a form, so typed text is never
  replaced. Another member's newer save then surfaces as `ProjectChanged` on the next save.
- `ProjectChanged`: inline error with "Load latest version"; nothing typed is lost until the user
  confirms that action (FR-033).
- 404 on save or delete: inline "This project no longer exists" with a link home; the list cache is
  invalidated.
- Names and descriptions render as text, never through `dangerouslySetInnerHTML` (FR-036).
- The project name heading and list entries wrap long names (`overflow-wrap: anywhere`); no
  horizontal page overflow at 360-point width.

## Test obligations

Vitest + RTL + MSW, queried by role and label.

| File | Covers |
| --- | --- |
| `features/projects/projects.test.tsx` | List with projects (order kept), empty state, error with retry; create: success navigates to the project, empty or long name shows a field error, server field error shown on the field, cancel creates nothing; detail: Description selected by default, section links change the address, unknown section redirects, 404 shows "page not found"; description: save sends text exactly, Save disabled when unchanged, counter, over-limit error, Write / Preview shows formatted Markdown, unsaved text kept across the switch, raw HTML and `<script>` not executed, link has `target` and `rel`; rename: saves, heading and list update; unsaved changes: switching section or going home asks, "Stay" keeps text, "Leave" discards; conflict: `ProjectChanged` keeps text and offers reload; a 404 on save shows "This project no longer exists"; a background refetch does not replace unsaved text (description and name); deletion: cancelling sends no request, success navigates home with a toast, failure keeps the dialog open |
| `features/projects/components/DeleteProjectDialog.test.tsx` | Step 1 Cancel and Escape, step 2 Cancel and Escape, reset to step 1 on reopen, delete button disabled until the exact name (case and spaces matter), `onConfirm` called once, not dismissible while pending, error shown |
| `features/home` tests (updated) | Admin link only for admins; project list is the main content |
| `components/ui/AlertDialog/AlertDialog.test.tsx` | Opens, traps focus, Escape closes, returns focus |
| `components/ui/Field/TextAreaField.test.tsx` | Label, error, counter text and `aria-describedby` |
| `components/ui/Tabs/Tabs.test.tsx` | Arrow-key navigation, selected state |
| `components/ui/MarkdownView/MarkdownView.test.tsx` | GFM table, empty message, HTML dropped, `javascript:` link removed, images as links |
| `components/ui/Toast/Toast.test.tsx` | Shows and announces a message |
| `components/layout/SectionLayout/SectionLayout.test.tsx` | `aria-current` on the current item, `nav` label |
| `src/lib/forms/*.test.ts`, `src/lib/api/errors.test.ts` | `toFieldErrors` mapping (path segments, case, unknown keys to form message); `errors` parsing |
