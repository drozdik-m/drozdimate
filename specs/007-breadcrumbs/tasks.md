---

description: "Task list for feature 007: Breadcrumbs"
---

# Tasks: Breadcrumbs

**Input**: Design documents from `specs/007-breadcrumbs/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/frontend.md](./contracts/frontend.md),
[contracts/constitution-amendment.md](./contracts/constitution-amendment.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-020) and the constitution. Within a phase, write the tests first and see them fail.

**Organization**: Tasks are grouped by user story. US2 and US3 come before US1, although all three are P1: the
developer approves the finished component, shortening included, before any page uses it (FR-016).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: the user story the task belongs to (US1 to US4)
- Paths are relative to the repository root. Commands run in `src/frontend`. `R-xx` refers to
  [research.md](./research.md).

---

## Phase 1: Setup

**Purpose**: Start from a sound base. No packages, no server or schema change.

- [X] T001 Run `npm run lint`, `npm run build` and `npm run test` in `src/frontend` and confirm that all pass before any change

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The component that every story builds on, still without shortening.

- [X] T002 Write `src/frontend/src/components/ui/Breadcrumbs/Breadcrumbs.test.tsx`: `nav` named "Breadcrumbs" with an ordered list; the last item has `aria-current="page"` and is no link; every other item is a link with its `href` and text as name; `render` replaces the `<a>`; the separator is hidden from assistive technology; one item gives no link; parent links are reached with Tab; an empty list renders nothing (FR-002, FR-009, FR-013, FR-014)
- [X] T003 Create `Breadcrumbs.tsx`, `Breadcrumbs.module.scss` and `index.ts` in `src/frontend/src/components/ui/Breadcrumbs/` with the props and structure of `contracts/frontend.md`: line height and touch extension of R-08, link states as in `src/frontend/src/components/ui/Link/Link.module.scss`, current crumb bold and without underline (FR-007, FR-012, FR-023; after T002)

**Checkpoint**: the component shows crumbs that fit.

---

## Phase 3: User Story 2 - Use breadcrumbs on a phone (Priority: P1)

**Goal**: The breadcrumbs stay on one line, and every parent stays one tap away.

**Independent Test**: In Storybook at 320 and 360 points, the story with the long name shows icons for all parents, and
the page does not scroll sideways. The check in the application (quickstart rows 8 and 9) follows with US1.

### Tests for User Story 2

- [X] T004 [US2] Create `src/frontend/src/components/ui/Breadcrumbs/Breadcrumbs.stories.tsx` with the stories "long project name", "long name on a phone", "short name on a phone" and "four crumbs", and `play` functions that check in the browser: one line and no overflow, also with four crumbs at 320 points; all parents become icons together; the current text is cut only after that; all texts show when they fit; texts return after widening and after a shorter name; a hidden text stays the link's accessible name; the tooltip opens on hover and focus only for an icon-only crumb; the target is at least 24 by 24 points; at 40rem wide with a doubled root font size it is still one line (FR-010 to FR-013; after T003)

### Implementation for User Story 2

- [X] T005 [US2] Create `src/frontend/src/components/ui/Breadcrumbs/useCompactWhenOverflowing.ts`: measure with all texts laid out and set or remove `data-compact` on the list; repeat through `ResizeObserver` and `MutationObserver` before paint; disconnect on unmount; do nothing where `ResizeObserver` is missing (R-05; after T004)
- [X] T006 [US2] Use the hook in `src/frontend/src/components/ui/Breadcrumbs/Breadcrumbs.tsx`, wrap parent crumbs in `Tooltip` with `when` tied to `data-compact` and `describe={false}`, and add the compact styles (parents' texts visually hidden, current text with ellipsis) to `Breadcrumbs.module.scss` in the same folder (after T005)

**Checkpoint**: `npm run test:storybook` passes for the Breadcrumbs stories.

---

## Phase 4: User Story 3 - Approve the breadcrumbs before they are used (Priority: P1)

**Goal**: The developer has seen every example of FR-015 and approved the component, alone and in the application shell.

**Independent Test**: Go through the stories listed in `contracts/frontend.md` in Storybook.

- [X] T007 [US3] Complete `src/frontend/src/components/ui/Breadcrumbs/Breadcrumbs.stories.tsx` with the remaining stories of `contracts/frontend.md` (one, two and three crumbs, hover, pressed, focus), using the icons of `data-model.md`; axe reports no violations (after T006)
- [X] T008 [P] [US3] Extend `src/frontend/src/components/layout/AppShell/AppShell.test.tsx` and `AppShell.stories.tsx` in the same folder: the slot renders above the page inside `main`; without content it takes no space; a `play` function checks that line and gap together take at most 2.5rem (SC-004; after T003)
- [X] T009 [US3] Add the optional `breadcrumbs` slot to `src/frontend/src/components/layout/AppShell/AppShell.tsx` and `AppShell.module.scss` with the gap of R-08, and an optional one passed through `src/frontend/src/features/auth/AuthenticatedLayout.tsx` (R-02; after T008)
- [X] T010 [US3] **Checkpoint C1**: run `npm run lint` and `npm run test` in `src/frontend`, then ask the developer with `AskUserQuestion` to review `src/frontend/src/components/ui/Breadcrumbs/` and `src/frontend/src/components/layout/AppShell/` in Storybook (`npm run storybook`) at desktop and phone widths: look, icons, parents shrinking together. After requested changes, ask again. No page uses them before the approval (after T007, T009)

**Checkpoint**: component approved. If icons change, update `specs/007-breadcrumbs/data-model.md`.

---

## Phase 5: User Story 1 - See where I am and go back (Priority: P1) 🎯 MVP

**Goal**: Every page shows its breadcrumbs, and every parent page is one click away.

**Independent Test**: Open the six pages of FR-003, compare them with the table and follow each parent crumb
(quickstart rows 1 to 7, 11 and 12).

### Tests for User Story 1

- [X] T011 [US1] Write `src/frontend/src/app/router/breadcrumbs.test.tsx` with the cases of the test table in `contracts/frontend.md` for breadcrumbs per page and parent addresses, `aria-current`, rename, unsaved text in Description, exempt pages, loading, and failed sections (FR-001, FR-003 to FR-006, FR-020 to FR-022). The rule about the route tree follows in T021 (after T010)

### Implementation for User Story 1

- [X] T012 [P] [US1] Create `src/frontend/src/features/projects/sections.ts` with icon and label of the four sections, build the menu in `src/frontend/src/features/projects/pages/ProjectLayout.tsx` from it, and export it from `src/frontend/src/features/projects/index.ts` (FR-006; after T010)
- [X] T013 [US1] Create `src/frontend/src/features/projects/components/ProjectName.tsx`, which receives `params` and shows the name from `projectQuery`, and export it from `src/frontend/src/features/projects/index.ts` (R-03; after T012)
- [X] T014 [P] [US1] Create `src/frontend/src/app/router/breadcrumb.ts` with the type and the required static data of `contracts/frontend.md`; fields `RouteBreadcrumb.icon`, `RouteBreadcrumb.text` and `RouteBreadcrumb.opens` as defined in `data-model.md` (FR-017, R-01; after T010)
- [X] T015 [US1] Create `src/frontend/src/app/router/RouteBreadcrumbs.tsx`: matched routes to `items`, skipping `'inherited'` and `'none'`; addresses with `opens`, links through `createLink` that drop `aria-current` (R-04); nothing while a route with a text component has not loaded (R-06); a `Suspense` boundary without fallback content (after T013, T014)
- [X] T016 [US1] Declare `staticData.breadcrumb` on every route in `src/frontend/src/app/router/routes.tsx` with the values of `data-model.md` section "Routes", and give `AuthenticatedLayout` the `RouteBreadcrumbs`. Add `'none'` to the test routes in `src/frontend/src/features/errors/errors.test.tsx` and `src/frontend/src/features/projects/workItems/WorkItemsProvider.test.tsx` (after T009, T015)
- [X] T017 [US1] Add `SectionErrorComponent` to `src/frontend/src/app/router/errorComponent.tsx` and use it on the Areas and Work items routes in `src/frontend/src/app/router/routes.tsx`: inline error with "Try again" and reference code; the text of feature 003 without "Try again" for a 404; errors that `isForbidden` or `isServiceUnavailable` recognise passed on to the root (FR-021, R-06; after T016)
- [X] T018 [US1] Remove the back link from `src/frontend/src/features/projects/pages/ProjectLayout.tsx` and from `src/frontend/src/features/admin/pages/AdminPage.tsx`, and let `AdminPage` throw a 403 of the figures instead of rendering `ForbiddenPage` (FR-008, R-02; after T016)
- [X] T019 [US1] Change the link name "All projects" to "Projects" in `src/frontend/src/features/projects/projects.test.tsx` and `src/frontend/src/features/admin/admin.test.tsx`, keeping what the tests check (after T018)
- [X] T020 [US1] Delete `src/frontend/src/components/ui/BackLink/` after a search shows no further use (R-07; after T018)

**Checkpoint**: `npm run lint`, `npm run build` and `npm run test` pass. The feature is usable.

---

## Phase 6: User Story 4 - Every future page has breadcrumbs (Priority: P2)

**Goal**: A page without breadcrumbs is noticed before release, and the rule is written down.

**Independent Test**: Remove `staticData` from one route: the build fails at that route, and the unit test names it
(quickstart, "The rule for future pages").

- [X] T021 [US4] Add the rule to `src/frontend/src/app/router/breadcrumbs.test.tsx`: walk the route tree; every route has a value; `'none'` only on the root and "sign-in failed"; `'inherited'` only on index and redirecting routes; each failure names the route (FR-018; after T016)
- [X] T022 [US4] Remove `staticData` from one route in `src/frontend/src/app/router/routes.tsx`, see `npm run build` and `npm run test:unit` fail with that route named, and restore it (SC-005; after T021)
- [X] T023 [US4] **Checkpoint C2**: show the developer the text of `specs/007-breadcrumbs/contracts/constitution-amendment.md` and ask for approval with `AskUserQuestion`. Do not change the constitution before the approval
- [X] T024 [US4] Run `/speckit-constitution` with the approved text to amend `.specify/memory/constitution.md`: section "Breadcrumbs", check list item, version 1.6.0 and date (FR-019; after T023)

**Checkpoint**: the rule holds in code and in the constitution.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T025 [P] Review comments and documents changed by this feature in `src/frontend/src` and `.specify/memory/constitution.md` with `/stop-slop` (Principle VIII; after T024)
- [X] T026 Run the gates `npm run lint`, `npm run build` and `npm run test` in `src/frontend` (after T025)
- [X] T027 Go through `specs/007-breadcrumbs/quickstart.md` in the running application, including the four widths and the comparison of the heading's position. Report what could not be checked, such as a real touch device (after T026)

---

## Dependencies & Execution Order

```text
Setup (T001) → Component (T002, T003) → US2 (T004-T006) → US3 with C1 (T007-T010)
                                                              ↓
                                       US1 (T011-T020) → US4 with C2 (T021-T024) → Polish (T025-T027)
```

- **US2** and **US3** need only the component. **US1** waits for C1.
- **US4** needs the routes of US1. T023 can be asked at any time, so its answer need not hold up the work.
- Tasks in the same file run one after another: `routes.tsx` (T016, T017, T022), `ProjectLayout.tsx` (T012, T018),
  `projects/index.ts` (T012, T013), `Breadcrumbs.stories.tsx` (T004, T007).

## Parallel Example: User Story 1

```text
After C1:
  T011 breadcrumbs.test.tsx
  T012 sections.ts, then T013 ProjectName.tsx
  T014 breadcrumb.ts
Then T015 → T016 → T017 → T018 → T019, T020
```

T014 makes the static data mandatory, so the build fails from T014 until T016 is done. Do not stop or commit in between.

## Implementation Strategy

- **MVP**: phases 1 to 5. US1 cannot ship alone, because the component must be finished and approved first.
- **Then** US4, which protects the result, and the polish phase.
- Commit only when the developer asks. Good points are after C1, after US1 and after US4.
