# Implementation Plan: Work Items and Work Breakdown Structure

**Branch**: `005-work-items-wbs` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-work-items-wbs/spec.md`

## Summary

A new "Work items" section lists a project's work as one tree per area, in slim rows with in-place editing,
fast adding, dragging between levels and areas, duplication, and delete with undo.

- **Domain**: `Project` stays the only aggregate root. It owns one `WorkBreakdown`, which owns the
  `ProjectWorkItem`s and the tree rules. The breakdown is loaded only when needed.
- **Database**: tables `projects.WorkBreakdown`, `projects.ProjectWorkItem` and `idempotency.IdempotentRequest`
  (checkpoint C1).
- **Safe repeats**: a reusable `Idempotency-Key` mechanism; every item change uses it.
- **Server**: `ProjectWorkItemsController` with one query and seven commands that answer with the affected items only.
  Deleting an area also deletes its items, after the person confirmed their number.
- **Frontend**: generic `SortableTree`, `InlineEdit`, `Popover`, `Tooltip` and `Menu`; the tree on screen is the
  server's list plus the changes still being sent, in order; deleted subtrees stay in the browser for undo.

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: as in feature 004. No new packages ([R-01](./research.md#r-01-packages)).

**Storage**: SQL Server through `db/DrozdimateDb`; three new tables ([data-model.md](./data-model.md)).

**Testing**: xUnit v3 (domain, integration against the Tests database); Vitest with RTL and MSW; Storybook browser tests
for dragging; manual checks ([quickstart §4](./quickstart.md#4-manual-check)).

**Target Platform**: Kestrel; evergreen browsers from 360 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: with 1,000 items, usable within 2 seconds and interactions within 0.1 second (SC-004). Each change
shows at once and is one load of the project with its breakdown and one save.

**Constraints**: typed text is never lost (FR-027); changes to different items never conflict (FR-028); rows at most 36
points high with a mouse; columns line up across levels; no `px`; WCAG 2.2 AA; agents never publish the database.

**Scale/Scope**: 2 child entities, 2 value objects, 7 new methods and 1 changed on `Project`; 3 tables; 7 commands, 1 query,
1 recurring task, 8 endpoints, 1 changed endpoint; 5 new and 1 extended shared UI components, 6 new and 1 changed feature
components, 1 page.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Tree rules in `WorkBreakdown`, area rules in `Project`; an unloaded breakdown throws instead of looking empty ([R-02](./research.md#r-02-aggregate-workbreakdown-is-a-child-entity-of-project)) |
| Child collections loaded with the root | **Deviation 1** | Approved, see Complexity Tracking |
| The domain holds no parent ids on children | **Deviation 5** | Approved; `ProjectWorkItem.ParentWorkItemId` and `AreaId` ([R-03](./research.md#r-03-tree-representation)) |
| Writes are commands, reads are queries; separate contracts (II) | Pass | [http-api](./contracts/http-api.md) |
| Schema in the SQL project; user publishes (III) | Pass | Checkpoint C1; no EF migrations |
| Unit tests for the domain; integration tests per endpoint with success, edge, failure, auth (IV) | Pass | [Test matrix](./contracts/http-api.md#test-matrix) |
| Controller actions, named policy, typed answers, OpenAPI attributes | Pass | `ApiControllerBase`; no anonymous action; no new roles |
| Database conventions | Pass | [data-model](./data-model.md#database-dbdrozdimatedbprojects); two foreign keys without cascade, because SQL Server allows one cascade path ([R-15](./research.md#r-15-database-cascades)) |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C2 |
| Relative units only | Pass | Stylelint |
| Generated API types, TanStack Query, no `any`, thin client (VI) | Pass | The client repeats tree operations only to show them early; the server decides, and the list is refetched |
| Server state not copied into other stores | Pass | Only pending changes and undo copies are client state ([R-08](./research.md#r-08-client-queue-and-optimistic-tree)) |
| React context only for UI-wide concerns | Pass | `WorkItemsProvider` is local to one project's pages, not global state |
| Forms use TanStack Form and `useAppForm` | **Deviation 2** | Approved for `InlineEdit`; the description uses `useAppForm` |
| Confirmation dialog for destructive actions | **Deviation 3** | Requested by the developer; undo replaces it |
| 401 handled once, centrally, by navigating to sign-in | **Deviation 4** | Approved; still handled in the API client, which can hold the navigation ([R-18](./research.md#r-18-end-of-the-session)) |
| Recurring task tested | Pass | `RecurringTaskSmokeTests` and the clean-up tests in the [test matrix](./contracts/http-api.md#test-matrix) |
| Memoisation needs a reason | Pass | [R-11](./research.md#r-11-one-thousand-rows) |
| Accessibility, responsive design | Pass | [R-12](./research.md#r-12-row-layout), manual check |
| Open decisions asked, not assumed (VII) | Pass | See below |

**Gate result**: pass, before research and after design, with five approved deviations.

## Decisions

Decided by the developer on 2026-12-22:

1. `WorkBreakdown` is a child entity of `Project`, loaded only when needed.
2. The browser keeps the copy of deleted items; restored items get new ids
   ([R-06](./research.md#r-06-undo-of-a-delete)).
3. Changes answer with the affected items only ([R-07](./research.md#r-07-changes-answer-with-the-affected-items-only)).
4. `InlineEdit` holds its own typed text, without TanStack Form.
5. Changes carry an `Idempotency-Key`. The mechanism is reusable, lives in the app for now, and is suggested to the
   library ([R-17](./research.md#r-17-idempotency-keys)).
6. An ended session keeps the page ([R-18](./research.md#r-18-end-of-the-session)).
7. Escape discards the text of a new item.

Follow from the spec or from research; presented to the developer on 2026-12-22 without objection:

8. Moves name a neighbor instead of a position and a version ([R-04](./research.md#r-04-moves-are-relative-to-a-neighbor)).
9. The server retries a structural change that lost a race, at most three attempts ([R-05](./research.md#r-05-versions-and-races)).
10. Leaving the section waits up to 2 seconds for running saves before asking ([R-09](./research.md#r-09-leaving-with-changes-on-the-way)).
11. No virtualisation; measured at C2 ([R-11](./research.md#r-11-one-thousand-rows)).
12. Local projects from before this feature must be deleted.
13. Stored answers are kept for 24 hours and can contain text of deleted items (spec, Assumptions).

## Checkpoints

- **C1 (after the SQL project change)**: ask *"Could you please publish the Local + Tests database?"* with **"I did it"** and
  **"Not now"**, and mention decision 12. On "Not now", continue without tests that need the new tables, and say so in every
  summary.
- **C2 (after the components and stories)**: the developer reviews all components listed in
  [frontend](./contracts/frontend.md#components) in Storybook at desktop and mobile widths, including the row with sample
  number columns and the measured 1,000-row story.

**Order risk**: the keyboard level change in `SortableTree` is unproven, so it is the first frontend task
([R-10](./research.md#r-10-sortabletree)).

## Project Structure

### Documentation (this feature)

```text
specs/005-work-items-wbs/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,frontend}.md
├── checklists/{requirements,work-items}.md
└── tasks.md
```

### Source Code (repository root)

```text
db/DrozdimateDb/
├── DrozdimateDb.sqlproj                         # + three files
├── Security/Schemas.sql                         # + idempotency
├── idempotency/IdempotentRequest.sql            # NEW
└── projects/{WorkBreakdown,ProjectWorkItem}.sql # NEW

src/
├── Drozdimate.Domain/Projects/
│   ├── Project.cs                               # + WorkBreakdown, work item methods, RemoveArea changed
│   └── WorkItems/{WorkBreakdown,ProjectWorkItem,WorkItemName,WorkItemDescription,DeletedWorkItems,RestoredWorkItems}.cs
├── Drozdimate.Domain.Tests/Projects/WorkItems/  # one class per value object, one per behaviour group
├── Drozdimate.Infrastructure/
│   ├── Idempotency/                             # NEW: entry and its configuration
│   ├── Configurations/Projects/                 # + WorkBreakdown, ProjectWorkItem; Project changed
│   └── Conversions/Projects/                    # + name, description
├── Drozdimate.Business.Api/Projects/WorkItems/  # contracts, validators, limits, codes
├── Drozdimate.Business/
│   ├── Idempotency/                             # NEW: lookup and storing, clean-up task, options
│   ├── ServiceExtensions.cs                     # + registrations
│   └── Projects/
│       ├── ProjectLoading.cs                    # + load with breakdown, ChangeWorkBreakdownAsync
│       ├── DeleteProjectCommand.cs, Areas/DeleteProjectAreaCommand.cs   # load with breakdown
│       └── WorkItems/                           # query, 7 commands, mapping
├── Drozdimate.Server/Program.cs                 # + clean-up task
├── Drozdimate.Server/Idempotency/               # NEW: reads the header
├── Drozdimate.Server/Projects/
│   ├── ProjectWorkItemsController.cs            # NEW
│   └── ProjectAreasController.cs                # + workItemCount
├── Drozdimate.Server.Tests/Idempotency/         # NEW
├── Drozdimate.Server.Tests/Projects/
│   ├── ProjectTestData.cs                       # + work items helper
│   ├── WorkItems/                               # one class per endpoint, access
│   └── DeleteProjectTests.cs, Areas/DeleteProjectAreaTests.cs           # extended
└── frontend/src/
    ├── app/router/routes.tsx                    # + work-items
    ├── lib/api/schema.d.ts                      # regenerated
    ├── lib/api/{client,sessionHold,idempotency}.ts # hold and keys
    ├── styles/tokens/themes/                    # + level and branch colors
    ├── components/ui/{sortable,SortableTree,InlineEdit,Popover,Tooltip,Menu}/   # NEW
    ├── components/ui/Toast/                     # + action
    └── features/projects/
        ├── api/, limits.ts, schemas.ts, index.ts                        # extended
        ├── workItems/                           # NEW: logic listed in contracts/frontend.md
        ├── components/                          # + work item components; area dialog changed
        ├── hooks/useUnsavedChangesGuard.ts      # + settle
        ├── pages/ProjectWorkItemsPage.tsx, ProjectLayout.tsx
        └── projectWorkItems.test.tsx
```

**Structure Decision**: the existing layered web application. Work items belong to the Projects module and the `Project`
aggregate, in a `WorkItems` subfolder of each layer.

## Library suggestions (MartinDrozdik.DDD)

An ordered-siblings helper, a retry pipeline for concurrency conflicts, and idempotency keys
([R-16](./research.md#r-16-library-suggestions-martindrozdikddd)). None blocks this feature.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| 1. `WorkBreakdown` is not loaded with every `Project` (approved 2026-12-22) | Renaming a project or saving an area would load up to 1,000 items | Always loading is wasteful; a separate root splits rules between handlers |
| 2. `InlineEdit` does not use TanStack Form (approved 2026-12-22) | Many small cells, more with estimates | One form per cell adds code without benefit for a single value |
| 3. Items are deleted without a dialog (requested in the feature description) | Deleting must take one click; undo makes it reversible for the whole visit | A dialog slows a frequent action and is clicked through by habit |
| 4. A 401 does not always navigate to sign-in (approved 2026-12-22) | Leaving the page would lose typed text and every undo of the visit | Keeping drafts in browser storage needs more code and leaves project content there |
| 5. `ProjectWorkItem` holds `ParentWorkItemId` and `AreaId` (approved 2026-12-22) | Each item knows its parent, as the feature asks, and the tree rules (cycles, levels, order) run in the domain | Shadow properties are invisible to the domain; nested child collections make moves and loading harder |
