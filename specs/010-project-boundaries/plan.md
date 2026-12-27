# Implementation Plan: Project Boundaries

**Branch**: `010-project-boundaries` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/010-project-boundaries/spec.md`

## Summary

A project gets three quick lists: constraints, assumptions and exclusions. Members type or paste them, move them between groups, add a
description and a source document, and copy them with the context for AI.

- **Domain**: `Project` gains a `BoundaryList` with up to 500 `ProjectBoundary` items. Deleting a document removes it as a source. The context
  includes the boundaries.
- **Database**: two new tables (checkpoint C1).
- **Server**: one new controller with nine actions; the context and the delete of a document change inside.
- **Frontend**: first the general part of the work item queue is extracted without a change in behaviour. Then come one new page, a new
  `SelectField`, and inline editing of texts that wrap.
- **Seed**: the test project gets 14 boundaries ([seed-boundaries.md](./seed-boundaries.md)).

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: as in feature 009. No new packages ([R-01](./research.md#r-01-packages)).

**Storage**: SQL Server through `db/DrozdimateDb`; two new tables ([data-model.md](./data-model.md#database-dbdrozdimatedbprojects)).

**Testing**: xUnit v3 (domain, integration against the Tests database); Vitest with RTL and MSW; Storybook browser tests; manual checks
([quickstart §4](./quickstart.md#4-manual-check)).

**Target Platform**: Kestrel; evergreen browsers from 360 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: with 500 boundaries usable within 2 seconds; typing, collapsing and dragging within 0.1 second (SC-003).

**Constraints**: typed text is never lost (SC-005); work items behave as before; no `px`; WCAG 2.2 AA; agents never publish the database.

**Scale/Scope**: 2 value objects, 1 enumeration, 2 entities, 8 new and 2 changed methods on `Project`; 2 tables; 1 query and 8 commands; 1 page; 1 new and
3 changed shared components, 4 new and 2 changed feature components, 1 extracted base class.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Limit, order, sources, undo and the context in `Project` and `Boundaries/` ([data-model](./data-model.md)) |
| Writes are commands, reads are queries; separate contracts (II) | Pass | 8 commands, 1 query ([http-api](./contracts/http-api.md)) |
| Schema in the SQL project; user publishes (III) | Pass | Checkpoint C1; no EF migrations |
| Unit tests for the domain; integration tests per endpoint with success, edge, failure, auth (IV) | Pass | [Test matrix](./contracts/http-api.md#test-matrix) |
| Controller actions, named policy, typed answers, OpenAPI attributes | Pass | `ApiControllerBase`; no anonymous action; no new roles; no provider-specific code |
| Guarded access rules (IX) | Pass | No new `DbSet`; boundaries are read through `Project` with its filter. All nine endpoints join `ProjectEndpoints`, and the comparison there covers boundaries. No use of a banned member |
| Database conventions | Pass | One file per table, singular names, named constraints, cascade from the root |
| Children load with their root | **Deviation 1** | Approved, see [Complexity Tracking](#complexity-tracking) |
| A 401 navigates to sign-in | **Deviation 2** | Approved, see [Complexity Tracking](#complexity-tracking) |
| Forms use TanStack Form and `useAppForm` | **Deviation 3** | Details panel: pass. Texts in the row: approved, see [Complexity Tracking](#complexity-tracking) |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C2 |
| Relative units only | Pass | Stylelint |
| Breadcrumbs | Pass | [Routes](./contracts/frontend.md#routes) with text, icon and parent. No new `'none'` |
| Generated API types, TanStack Query, no `any`, no business rules in the client (VI) | Pass | The client's checks of length and limit are feedback; the server decides |
| Accessibility, responsive design | Pass | [R-12](./research.md#r-12-row-layout), [R-13](./research.md#r-13-focus-after-a-move-from-the-menu), manual check |
| "Test Project" seed extended | Pass | [seed-boundaries.md](./seed-boundaries.md), approved on 2026-12-27 |
| Open decisions asked, not assumed (VII) | Pass | See [Decisions](#decisions) |

**Gate result**: pass, before research and after design. The developer approved the three deviations. Feature 005 has all of them too, feature 009
the first two.

## Decisions

### Decided by the developer on 2026-12-27

1. **Data shape**: boundaries have a container row of their own ([R-02](./research.md#r-02-boundaries-have-a-container-of-their-own)).
2. **Queue in the browser**: a shared base class is extracted from the work item queue ([R-08](./research.md#r-08-a-shared-queue-in-the-browser)).
3. **Context**: a Markdown list with quoted descriptions ([R-16](./research.md#r-16-boundaries-in-the-context-for-ai)).
4. **Seed texts**: approved as written in [seed-boundaries.md](./seed-boundaries.md).
5. **Deviations**: all three in [Complexity Tracking](#complexity-tracking) are approved.
6. **Pasted lists**: bullets and numbers are removed when several lines are pasted ([R-05](./research.md#r-05-adding-takes-several-texts)).
7. **Rejected assumptions**: the menu only moves them; rewording is up to the member ([spec, Clarifications](./spec.md#clarifications)).

### Follow from the spec or from research

1. The container is called `BoundaryList`, because table names are singular ([R-02](./research.md#r-02-boundaries-have-a-container-of-their-own)).
2. Pasted lines are added by one request, all or nothing ([R-05](./research.md#r-05-adding-takes-several-texts)).
3. A pasted line that is too long stands at the end of the group, where it goes once it is shortened ([R-05](./research.md#r-05-adding-takes-several-texts)).
4. A move from the menu names no neighbor, so other members' changes never refuse it ([R-06](./research.md#r-06-two-kinds-of-moves)).
5. Deleting a document always renews the version of the list, so a source chosen at the same moment cannot fail in the database
   ([R-03](./research.md#r-03-versions-and-races)).
6. Description and source are stored separately ([R-14](./research.md#r-14-the-details-panel)).
7. The API returns the id of the source, and the browser knows the name ([R-15](./research.md#r-15-the-name-of-the-source-comes-from-the-document-list)).

## Checkpoints

- **C1 (after the SQL project change)**: ask *"Could you please publish the Local + Tests database?"* with **"I did it"** and **"Not now"**,
  and say that all projects in both databases have to be deleted first. On "Not now", continue without tests that need the new schema, and
  say in every later summary that the database is not published. Those are all server tests that store a project.
- **C2 (after the components and stories)**: the developer reviews the components listed in [frontend](./contracts/frontend.md#components) in Storybook at desktop,
  tablet and phone widths, together with the measured story of 500 rows.

**Order risks**, each proven by the first task of its layer:

- **Extraction of the queue**: work items must not change. The existing tests pass unchanged before anything is built on the base class.
- **Foreign key without a cascade**: deleting a document that is a source, and a project with such a document, are the first integration tests
  ([R-04](./research.md#r-04-the-source-in-the-database)).
- **500 rows of different height**: `content-visibility` was measured only with rows of equal height. The story comes before the page.

## Project Structure

### Documentation (this feature)

```text
specs/010-project-boundaries/
├── spec.md, seed-boundaries.md
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,frontend}.md
├── checklists/{requirements,boundaries}.md
└── tasks.md                                     # /speckit-tasks
```

### Source Code (repository root)

```text
db/DrozdimateDb/
├── projects/{BoundaryList,ProjectBoundary}.sql  # NEW
└── DrozdimateDb.sqlproj                         # + two files

src/
├── Drozdimate.Domain/Projects/
│   ├── Boundaries/                              # NEW: list, boundary, value objects, type, undo records, context part
│   ├── Documents/ProjectContext.cs              # + boundaries
│   ├── LineBreaks.cs                            # from Documents/
│   └── Project.cs                               # + boundaries; RemoveDocument, ComposeContext
├── Drozdimate.Domain.Tests/Projects/Boundaries/ # NEW; ComposeContextTests, RemoveDocumentTests extended
├── Drozdimate.Infrastructure/
│   ├── Configurations/Projects/                 # + two; ProjectConfiguration changed
│   └── Conversions/Projects/                    # + text, description
├── Drozdimate.Business.Api/Projects/
│   ├── Boundaries/                              # NEW: models, requests, limits, codes, type
│   └── Documents/ProjectContextModel.cs         # + boundaryCount
├── Drozdimate.Business/
│   ├── Projects/Boundaries/                     # NEW: 1 query, 8 commands, mapping
│   ├── Projects/Documents/{GetProjectContextQuery,DeleteProjectDocumentCommand}.cs
│   ├── Projects/ProjectLoading.cs               # + boundaries
│   └── Seeds/{SeedBoundary.cs,TestProject/}     # + boundaries
├── Drozdimate.Server/Projects/ProjectBoundariesController.cs             # NEW
├── Drozdimate.Server.Tests/
│   ├── Projects/Boundaries/                     # NEW: one class per action, access, idempotency, races
│   ├── Projects/{ProjectEndpoints,ProjectEndpointScenario,ProjectTestData,DeleteProjectTests}.cs
│   ├── Projects/Documents/{GetProjectContext,DeleteProjectDocument}Tests.cs
│   └── Admin/SeedTestProjectTests.cs            # + situations
└── frontend/src/
    ├── lib/api/schema.d.ts                      # regenerated
    ├── lib/forms/                               # + FormSelectField
    ├── app/router/routes.tsx                    # + route
    ├── components/ui/Field/SelectField.tsx      # NEW
    ├── components/ui/{InlineEdit,SortableTree,Toast}/ # wrap and pasted lines; no levels when flat; close(id)
    ├── lib/lines.ts                             # NEW: splits text into lines
    ├── test/{boundariesServer.ts,MemoryRouter.tsx}                      # NEW
    ├── features/admin/pages/AdminPage.tsx       # text of the card
    └── features/projects/
        ├── api/, limits.ts, schemas.ts, sections.ts, index.ts           # + boundaries
        ├── changes/                             # NEW: from workItems/, shared by both queues
        ├── workItems/                           # queue and provider on top of changes/
        ├── boundaries/                          # NEW: types, list, pasted lines, queue, provider
        ├── components/                          # 5 new; dialog, copy button, section menu changed; 5 extracted or renamed
        ├── hooks/useNewRowInput.ts              # from NewWorkItemRow
        ├── pages/ProjectBoundariesPage.tsx      # NEW
        └── pages/{ProjectLayout,ProjectDocumentsPage,ProjectDocumentPage}.tsx
```

**Structure Decision**: the existing layered web application. Boundaries belong to the Projects module and the `Project` aggregate, in a `Boundaries`
subfolder of each layer, as `Areas`, `Documents` and `WorkItems`.

## Library suggestions (MartinDrozdik.DDD)

A helper for ordered siblings and a `SingleLine()` step in `TextRules` ([R-20](./research.md#r-20-library-suggestions-martindrozdikddd)). Neither blocks this feature.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| 1. The boundaries are not loaded with every `Project` | Renaming a project or saving an area would load up to 500 boundaries with 2.5 MB of text | Always loading is wasteful; a separate root would move the rules on sources into handlers. Work items and documents do the same |
| 2. A 401 does not navigate to sign-in while a boundary is not stored or a delete can be undone | FR-007 takes this rule from work items (feature 005, FR-039). Leaving the page would lose typed text | Drafts in browser storage need more code and leave project content there |
| 3. The text in a row uses `InlineEdit`, not a TanStack form | One value in one of 500 rows, stored when it is left. The component was approved for work items in feature 005 | A form per row adds state to every row and gives nothing for a single value |
