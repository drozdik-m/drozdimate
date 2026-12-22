# Implementation Plan: Breadcrumbs

**Branch**: `007-breadcrumbs` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/007-breadcrumbs/spec.md`

## Summary

Every signed-in page shows one line of breadcrumbs above its heading.

- **Component**: `Breadcrumbs` in `components/ui`, free of routing, reviewed in Storybook first.
- **Definition**: each route declares its own crumb in the router's static data. The parents come from the route tree.
- **Rendering**: the application shell shows the breadcrumbs once for all pages, so no page renders them itself.
- **Rule**: the static data is a required type. A route without it does not compile. A test covers the same rule and
  limits the exemptions, and the constitution records it.
- **Domain, database, server**: no change.

## Technical Context

**Language/Version**: TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: TanStack Router 1.171, TanStack Query 5, Base UI, lucide-react. No new packages.

**Storage**: N/A.

**Testing**: Vitest with RTL and MSW (jsdom); Storybook tests in a real browser for everything that depends on layout.

**Target Platform**: evergreen browsers from 320 points wide.

**Project Type**: Web application; only the React SPA in `src/frontend` changes.

**Performance Goals**: no visible jump between the full and the shortened form.

**Constraints**: one line at every width; the heading no lower than today on project and Administration pages; no `px`;
WCAG 2.2 AA.

**Scale/Scope**: 1 UI component, 1 router component, 12 routes (6 of them pages with breadcrumbs), 1 constitution
amendment.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Domain, CQRS, controllers, policies, integration tests (I, II, IV) | Not applicable | No server change |
| Schema in the SQL project; user publishes (III) | Not applicable | No schema change, so no publish checkpoint |
| Frontend logic and components tested (IV) | Pass | [Tests](./contracts/frontend.md#tests) |
| UI components listed, Storybook, review before pages (V) | Pass | [Breadcrumbs](./contracts/frontend.md#breadcrumbs); checkpoint C1 |
| TanStack Query, no copied server state, no `any` (VI) | Pass | The project name is read from its query ([R-03](./research.md#r-03-project-name)) |
| No `useEffect` for derived state | Pass | The layout effect only measures the DOM ([R-05](./research.md#r-05-shortening-on-one-line)) |
| Relative units only | Pass | Stylelint |
| Errors visible | Pass | A failed section shows an inline error with a retry ([R-06](./research.md#r-06-errors-and-loading)) |
| Accessibility, responsive design | Pass | [Behaviour](./contracts/frontend.md#behaviour); axe on every story |
| Amendments need the user's approval | Pass | Checkpoint C2 |
| Open decisions asked, not assumed (VII) | Pass | See below |

**Gate result**: pass, before research and after design, without deviations.

## Decisions

Decided by the developer on 2026-12-22 (spec, Clarifications):

1. The section is the last crumb.
2. One line above the heading, in place of "All projects".
3. One line on phones: parents shrink to icons first, then the current crumb is cut.
4. A section that fails to load shows its error inside the project instead of replacing the application
   ([R-06](./research.md#r-06-errors-and-loading)).

Follow from the code or from research; for the developer's review with this plan:

5. Crumbs are declared on routes and rendered by the shell ([R-01](./research.md#r-01-where-a-crumb-is-defined),
   [R-02](./research.md#r-02-where-the-breadcrumbs-are-rendered)).
6. `BackLink` is deleted, because nothing uses it any more ([R-07](./research.md#r-07-backlink)).
7. Proposed icons: `Folders` for Projects, `Folder` for a project, `ShieldCheck` for Administration. Sections keep the
   icons of their menu. Decided at C1.
8. The constitution goes from 1.5.0 to 1.6.0 with the text in
   [constitution-amendment.md](./contracts/constitution-amendment.md). Decided at C2.

## Checkpoints

- **C1 (after the component and its stories)**: the developer reviews `Breadcrumbs` in Storybook at desktop and phone
  widths, including the icons, and `AppShell` with breadcrumbs above a page. No page uses them before approval. Requested changes lead to another review.
- **C2 (before the constitution changes)**: the developer approves the amendment text.

## Project Structure

### Documentation (this feature)

```text
specs/007-breadcrumbs/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/{frontend,constitution-amendment}.md
├── checklists/requirements.md
└── tasks.md                                     # created by /speckit-tasks
```

### Source Code (repository root)

```text
.specify/memory/constitution.md                  # amended after C2
src/frontend/src/
├── app/router/
│   ├── breadcrumb.ts                            # NEW: type of a route's crumb, required static data
│   ├── RouteBreadcrumbs.tsx                     # NEW: matched routes to Breadcrumbs
│   ├── breadcrumbs.test.tsx                     # NEW: every page, links, rename, exemptions, rule
│   ├── errorComponent.tsx                       # + SectionErrorComponent
│   └── routes.tsx                               # + static data on every route
├── components/
│   ├── layout/AppShell/AppShell.*               # + breadcrumbs slot
│   └── ui/
│       ├── Breadcrumbs/                         # NEW: component, styles, stories, tests, index
│       └── BackLink/                            # DELETED
└── features/
    ├── admin/pages/AdminPage.tsx                # - back link; throws a 403 instead of rendering its page
    ├── admin/admin.test.tsx                     # link name
    ├── auth/AuthenticatedLayout.tsx             # passes the slot on
    ├── errors/errors.test.tsx                   # static data in its test route
    └── projects/
        ├── sections.ts                          # NEW: icon and label of each section
        ├── components/ProjectName.tsx           # NEW: a project's current name
        ├── index.ts                             # + exports
        ├── pages/ProjectLayout.tsx              # - back link; menu built from sections.ts
        ├── projects.test.tsx                    # link name
        └── workItems/WorkItemsProvider.test.tsx # static data in its test route
```

**Structure Decision**: the existing frontend. The presentational component is in `components/ui`; what knows the
routes is in `app/router`. Features do not import from `app`, so the shell gets the breadcrumbs through a slot.

## Order of work

1. `Breadcrumbs` and the slot of `AppShell`, with stories and tests; checkpoint C1.
2. Route type, `RouteBreadcrumbs`, sections, project name.
3. Static data on all routes; back links and `BackLink` removed; section errors; tests.
4. Checkpoint C2, then the constitution.
5. Gates (`npm run lint`, `npm run build`, `npm run test`) and [quickstart](./quickstart.md).

## Library suggestions (MartinDrozdik.DDD)

None. The server does not change.

## Complexity Tracking

No violations.
