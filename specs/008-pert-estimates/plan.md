# Implementation Plan: PERT Estimates

**Branch**: `008-pert-estimates` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/008-pert-estimates/spec.md`

## Summary

Members estimate leaves with three numbers in the row of the item. Branches, areas and the project show what the work adds
up to, areas and the project also as a range. Three settings per project control the ranges.

- **Domain**: `ProjectWorkItem` gains an optional `ThreePointEstimate`, `Project` gains `EstimationSettings`. Each has
  its own version. The domain also calculates totals and ranges.
- **Database**: four columns each in `projects.ProjectWorkItem` and `projects.Project` (checkpoint C1). No new table.
- **Server**: two new actions, one stores or removes an estimate, one saves the settings. The existing item and project
  answers carry the new data.
- **Frontend**: three inputs per leaf in the existing number columns, a table heading per area, totals with notes, an
  "Estimation" part in Settings. Estimates go through the save queue of feature 005.
- **Seed**: 86 of the 100 leaves of the test project get estimates ([seed-estimates.md](./seed-estimates.md)).

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: as in feature 007. No new packages ([R-01](./research.md#r-01-packages)).

**Storage**: SQL Server through `db/DrozdimateDb`; eight new columns
([data-model.md](./data-model.md#database-dbdrozdimatedbprojects)).

**Testing**: xUnit v3 (domain, integration against the Tests database); Vitest with RTL and MSW; Storybook browser
tests; manual checks ([quickstart §4](./quickstart.md#4-manual-check)).

**Target Platform**: Kestrel; evergreen browsers from 360 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: with 1,000 items and 800 estimates, usable within 2 seconds and typing within 0.1 second
(SC-004); totals within 1 second after a change (SC-003).

**Constraints**: typed numbers are never lost (FR-011); a name has at least 80 points on level 8; columns line up across
levels and areas; no `px`; WCAG 2.2 AA; agents never publish the database.

**Scale/Scope**: 6 value objects, 4 new methods on `Project`, 8 columns, 2 commands, 2 endpoints; 3 new and 4 extended
shared UI components, 5 new and 3 changed feature components, 2 changed pages.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Limits, order, "only leaves" and the calculation in `Projects/Estimation` and `WorkBreakdown` ([data-model](./data-model.md)) |
| Writes are commands, reads are queries; separate contracts (II) | Pass | `EstimateProjectWorkItemCommand`, `UpdateProjectEstimationSettingsCommand` |
| Schema in the SQL project; user publishes (III) | Pass | Checkpoint C1; no EF migrations |
| Unit tests for the domain; integration tests per endpoint with success, edge, failure, auth (IV) | Pass | [Test matrix](./contracts/http-api.md#test-matrix) |
| Controller actions, named policy, typed answers, OpenAPI attributes | Pass | Two actions in existing `ApiControllerBase` controllers; no anonymous action; no new roles |
| Database conventions | Pass | `DECIMAL(p, s)`, one-row rules as `CHECK` |
| Multi-value value objects as complex properties | Pass | `Estimate` (optional), `EstimationSettings` |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C2 |
| Relative units only | Pass | Stylelint; widths in [R-11](./research.md#r-11-columns-and-widths) follow from tokens |
| Breadcrumbs | Pass | No new page |
| Generated API types, TanStack Query, no `any` (VI) | Pass | `Project` and `WorkItem` are mapped once at the API edge |
| No business rules in the client (VI) | **Deviation 1** | Approved by the developer (decision 1): the browser repeats the calculation ([R-05](./research.md#r-05-totals-are-calculated-in-the-domain-and-repeated-in-the-browser)) |
| Forms use TanStack Form and `useAppForm` | **Deviation 2** | Approved by the developer (decision 4) for the inputs in rows; the settings form uses `useAppForm` |
| Memoisation needs a reason | Pass | [R-17](./research.md#r-17-one-thousand-rows) |
| Accessibility, responsive design | Pass | [R-10](./research.md#r-10-one-set-of-inputs-placed-by-css) to [R-12](./research.md#r-12-the-list-becomes-a-table-for-assistive-technology), manual check |
| "Test Project" seed extended | Pass | [seed-estimates.md](./seed-estimates.md) |
| Open decisions asked, not assumed (VII) | Pass | Nine questions asked and answered, see [Decisions](#decisions) |

**Gate result**: pass, before research and after design. The developer approved both deviations
([Complexity Tracking](#complexity-tracking)).

## Decisions

### Decided by the developer on 2026-12-23

1. **Calculation**: the domain calculates totals and ranges, and the browser repeats the calculation. Approved as
   deviation 1 ([R-05](./research.md#r-05-totals-are-calculated-in-the-domain-and-repeated-in-the-browser)).
2. **Estimate**: an optional value object in three columns of the work item, no table of its own
   ([R-02](./research.md#r-02-the-estimate-is-a-value-object-of-the-item)).
3. **Settings**: a value object in columns of the project, delivered with `ProjectModel`, no `GET` of their own
   ([R-03](./research.md#r-03-the-estimation-settings-are-a-value-object-of-the-project)).
4. **Inputs in rows**: they hold their text without TanStack Form, like `InlineEdit`. Approved as deviation 2
   ([R-10](./research.md#r-10-one-set-of-inputs-placed-by-css)).
5. **Range confidence**: four radio buttons and a checked number, no `StaticEnumeration`
   ([R-15](./research.md#r-15-the-settings-form)).
6. **Section menu**: it moves above the content on screens narrower than 1024 points, so the inputs stay in the row on
   tablets in portrait and in half-screen windows
   ([R-22](./research.md#r-22-the-section-menu-moves-above-the-content-below-64rem)).
7. **Table heading**: it stays visible while its area is scrolled
   ([R-21](./research.md#r-21-the-table-heading-stays-visible)).
8. **Expected effort of a row**: it follows the numbers while they are typed. Totals follow when they are confirmed
   ([R-10](./research.md#r-10-one-set-of-inputs-placed-by-css)).
9. **Phone**: "Done" and "Cancel" stand below the inputs
   ([R-10](./research.md#r-10-one-set-of-inputs-placed-by-css)).

### Decided by the developer on 2026-12-26

1. **Order**: optimistic, most likely, pessimistic everywhere
   ([R-23](./research.md#r-23-the-order-optimistic-most-likely-pessimistic)).
2. **Sources**: the app serves its own copies where the rights allow it, with the original beside them
   ([R-24](./research.md#r-24-own-copies-of-the-sources)).
3. **Spread divisor**: its setting shows its formula, and "How it is calculated" has a step for it.

### Follow from the spec or from research

1. An estimate change repeats itself when it loses a race; a settings change does too
   ([R-04](./research.md#r-04-versions-and-races)).
2. One `PUT` stores and removes an estimate ([R-07](./research.md#r-07-one-action-stores-and-removes-an-estimate)).
3. Decimals are read by an own parser, because the existing number field reads "0,5" as 5
   ([R-08](./research.md#r-08-typed-numbers-are-read-by-an-own-parser)).
4. Totals ignore numbers that failed to store ([R-09](./research.md#r-09-estimates-in-the-save-queue)).
5. Local projects are deleted before publishing ([R-18](./research.md#r-18-publishing-to-databases-with-projects)).

### Visible changes to earlier features, judged at C2

- On screens from 768 to 1024 points, the section menu stands above the content in all four sections of a project.
- The indent per level is smaller in lists narrower than 64rem, also at a screen width of 1280 points.
- On touch screens the four row actions stay in the menu up to 64rem.
- "Add work item" of an area moves next to its item count.
- On phones a row has a second line for its expected effort.

## Checkpoints

- **C1 (after the SQL project change)**: ask *"Could you please publish the Local + Tests database?"* with **"I did
  it"** and **"Not now"**, and say that projects in both databases have to be deleted first. On "Not now", continue
  without tests that need the new columns, and say in every later summary that the database is not published. Once the
  columns are mapped, these are all server tests that store or read a project.
- **C2 (after the components and stories)**: the developer reviews all components listed in
  [frontend](./contracts/frontend.md#components) in Storybook at desktop, tablet and phone widths, including
  `Collapsible` (FR-037) and the visible changes above, together with the measured 1,000-row story.
- **Before release**: a person opens every source link (SC-011). The original addresses of S2, S4 and S5 refuse automated requests.

**Order risks**, each proven by the first task of its layer:

- The optional complex property is the first one in this app ([data-model](./data-model.md#ef-core-mapping)).
- A thousand rows with four more cells must open within 2 seconds. An early measurement says that the cells add about 0.13
  seconds ([R-17](./research.md#r-17-one-thousand-rows)).

## Project Structure

### Documentation (this feature)

```text
specs/008-pert-estimates/
├── spec.md, settings-texts.md, seed-estimates.md
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,frontend}.md
├── checklists/{requirements,estimates}.md
└── tasks.md                                     # /speckit-tasks
```

### Source Code (repository root)

```text
db/DrozdimateDb/projects/{Project,ProjectWorkItem}.sql   # + columns and checks

src/
├── Drozdimate.Domain/Projects/
│   ├── Estimation/                              # NEW: 6 value objects, ItemEffort, EffortTotal, EffortRange
│   ├── Project.cs                               # + settings, their version, 4 methods
│   └── WorkItems/{ProjectWorkItem,WorkBreakdown,DeletedWorkItem}.cs     # + estimate
├── Drozdimate.Domain.Tests/Projects/
│   ├── Estimation/                              # NEW: one class per value object, the table of FR-018
│   └── WorkItems/                               # + estimating; copy, restore and move extended
├── Drozdimate.Infrastructure/
│   ├── Configurations/Projects/                 # + two complex properties, two tokens
│   └── Conversions/Projects/                    # + one per number
├── Drozdimate.Business.Api/Projects/
│   ├── Estimation/                              # NEW: models, request, limits, codes
│   └── ProjectModel.cs, WorkItems/              # + estimation, estimates, EstimateWorkItemRequest
├── Drozdimate.Business/
│   ├── Projects/UpdateProjectEstimationSettingsCommand.cs               # NEW
│   ├── Projects/{ProjectLoading,ProjectMapping}.cs                      # + repeated settings save, mapping
│   ├── Projects/WorkItems/EstimateProjectWorkItemCommand.cs             # NEW; mapping extended
│   └── Seeds/{SeedItem.cs,TestProject/}         # + estimates
├── Drozdimate.Server/Projects/{ProjectsController,ProjectWorkItemsController}.cs   # + one action each
├── Drozdimate.Server.Tests/
│   ├── Projects/                                # + two classes; access and existing classes extended
│   └── Admin/SeedTestProjectTests.cs            # + situations and totals
└── frontend/src/
    ├── lib/api/schema.d.ts                      # regenerated
    ├── lib/forms/                               # + radio group
    ├── components/layout/SectionLayout/         # left column from lg
    ├── components/ui/{Collapsible,Prose}/       # NEW
    ├── components/ui/{Field,InlineEdit,MarkdownView,Popover,SortableTree}/  # extended
    ├── test/workItemsServer.ts                  # + estimates
    └── features/projects/
        ├── api/, limits.ts                      # extended
        ├── estimation/                          # NEW: parsing, calculation, texts
        ├── workItems/                           # + totals; queue, tree and messages extended
        ├── components/                          # 5 new, 3 changed, RenameProjectForm
        ├── pages/{ProjectWorkItemsPage,ProjectSettingsPage}.tsx
        └── projectWorkItems.test.tsx, projectSettings.test.tsx
```

**Structure Decision**: the existing layered web application. Estimation belongs to the Projects module and the `Project`
aggregate, in an `Estimation` subfolder of each layer. What concerns single items stays in `WorkItems`.

## Library suggestions (MartinDrozdik.DDD)

`NumberValueObject.Empty` creates a 0 even where the rules refuse it, and `Create` cannot name the property
([R-20](./research.md#r-20-library-suggestions-martindrozdikddd)). None blocks this feature.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| 1. The browser repeats the calculation of totals (approved) | Totals must fit the tree on screen, which contains changes the server has not answered yet, and must follow within 1 second | Totals from the server need eight changed answers with sums per branch, go stale in stored answers, and lag behind during fast entry |
| 2. `EstimateCells` does not use TanStack Form (approved) | Up to 1,000 rows with three small inputs; the text has to survive in the save queue anyway | One form per open row adds a second owner of the typed text without a benefit |
