# Implementation Plan: Project Risks

**Branch**: `012-project-risks` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/012-project-risks/spec.md`

## Summary

A project gets a list of risks. Members type or paste them, rate them in a 4×4 matrix or with a known number of hours, choose a response, and link them to a work item
and a boundary. The section shows a risk reserve beside the expected effort, without changing any estimate.

- **Domain**: `Project` gains a `RiskList` with up to 500 `ProjectRisk` items and calculates the reserve. Deleting work items and boundaries clears links; undo brings
  them back.
- **Database**: two new tables (checkpoint C1).
- **Server**: one new controller with 14 actions; six existing requests also handle links.
- **Frontend**: first the general part of the boundary list is extracted without a change in behaviour. Then come one new page, a matrix, a searchable choice, and an
  explanation of the matrix in Settings.
- **Seed**: the test project gets 11 risks ([seed-risks.md](./seed-risks.md)).

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: as in feature 010. No new packages ([R-01](./research.md#r-01-packages)).

**Storage**: SQL Server through `db/DrozdimateDb`; two new tables ([data-model.md](./data-model.md#database-dbdrozdimatedbprojects)).

**Testing**: xUnit v3 (domain, integration against the Tests database); Vitest with RTL and MSW; Storybook browser tests; manual checks
([quickstart §4](./quickstart.md#4-manual-check)).

**Target Platform**: Kestrel; evergreen browsers from 360 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: with 500 risks usable within 2 seconds; typing and dragging within 0.1 second (SC-009).

**Constraints**: typed text is never lost (SC-007); boundaries and work items behave as before; estimates never change (FR-016); no `px`; WCAG 2.2 AA; agents never
publish the database.

**Scale/Scope**: 5 value objects, 3 enumerations, 2 entities; 14 new and 5 changed methods on `Project`; 2 tables; 1 query and 13 commands; 1 page; 3 new and 2 changed
shared components; 5 new, 2 extracted and 2 changed feature components; 1 extracted base for lists of texts.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.* Checked against version 1.8.0.

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Scales, levels, calculation, limit, order and links in `Project` and `Risks/` ([data-model](./data-model.md)) |
| Writes are commands, reads are queries; separate contracts (II) | Pass | 13 commands, 1 query ([http-api](./contracts/http-api.md)) |
| Schema in the SQL project; user publishes (III) | Pass | Checkpoint C1; no EF migrations |
| Unit tests for the domain; integration tests per endpoint with success, edge, failure, auth (IV) | Pass | [Test matrix](./contracts/http-api.md#test-matrix), including the changed endpoints |
| Controller actions, named policy, typed answers, OpenAPI attributes | Pass | `ApiControllerBase`; no anonymous action; no new roles; no provider-specific code |
| Guarded access rules (IX) | Pass | No new `DbSet`; risks are read through `Project` with its filter. All 14 endpoints join `ProjectEndpoints`. Links only accept entries of the loaded project. No banned member is used |
| Database conventions | Pass | One file per table, singular names, named constraints, cascade from the root |
| Children load with their root | **Deviation 1** | Approved, see [Complexity Tracking](#complexity-tracking) |
| A 401 navigates to sign-in | **Deviation 2** | Approved, see [Complexity Tracking](#complexity-tracking) |
| Forms use TanStack Form and `useAppForm` | Pass | Details: `useAppForm`. Texts in rows: the exception for quick editing of version 1.8.0. `MatrixField` is a choice stored at once, bound by the panel |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C2 |
| Shared code when a second consumer appears | Pass | [R-10](./research.md#r-10-a-shared-base-for-lists-of-texts) |
| Relative units and semantic tokens only | Pass | Three new pairs of risk level tokens; Stylelint |
| Breadcrumbs | Pass | [Routes](./contracts/frontend.md#routes) with text, icon and parent. No new `'none'` |
| Generated API types, TanStack Query, no `any`, no business rules in the client (VI) | Pass, with a note | The browser repeats the calculation for the screen, as for totals since feature 008. The domain holds the rules, and both sides test the same table ([R-09](./research.md#r-09-where-the-numbers-are-calculated)) |
| Accessibility, responsive design | Pass | [R-12](./research.md#r-12-the-matrix), [R-16](./research.md#r-16-row-layout), manual check |
| "Test Project" seed extended | Pass | [seed-risks.md](./seed-risks.md), approved |
| Open decisions asked, not assumed (VII) | Pass | See [Decisions](#decisions) |

**Gate result**: pass, before research and after design. Both deviations are approved.

## Decisions

### Decided by the developer on 2026-12-28

1. **Shared code**: the general part of the boundary list is extracted, not copied ([R-10](./research.md#r-10-a-shared-base-for-lists-of-texts)).
2. **Existing projects**: deleted before the publish, no migration ([R-02](./research.md#r-02-risks-have-a-container-of-their-own)).
3. **Deviations** 1 and 2 are approved.
4. **Quick editing**: the constitution allows editing in place in list rows since version 1.8.0, so this is no deviation any more.
5. **Texts**: [seed-risks.md](./seed-risks.md) and [risk-texts.md](./risk-texts.md) are approved.
6. **Matrix**: percentages in the headings, titles on both axes, cells in the color of their level, and explanations behind an (i) icon where there is no room
   ([R-12](./research.md#r-12-the-matrix)).
7. **Settings** explain the matrix in full ([R-20](./research.md#r-20-the-explanation-in-settings)).
8. **Undo**: when a risk and its linked entry were both deleted, the link may be lost in one order of the undos ([R-06](./research.md#r-06-links-return-with-an-undo)).
9. **Response**: a select whose options show their explanations ([R-17](./research.md#r-17-the-details-panel)).

### Follow from the spec or from research

1. A foreign key violation on a link counts as a lost race, instead of a shared version ([R-05](./research.md#r-05-a-link-against-a-delete-at-the-same-moment)).
2. The browser keeps the removed links with its copy of a delete ([R-06](./research.md#r-06-links-return-with-an-undo)).
3. One request per value ([R-08](./research.md#r-08-one-request-per-value)).
4. The API returns no calculated numbers ([R-09](./research.md#r-09-where-the-numbers-are-calculated)).
5. Arrow keys in the matrix move without picking ([R-12](./research.md#r-12-the-matrix)).
6. Deleting a project loads its risks, because EF deletes the work items one by one ([R-04](./research.md#r-04-the-links-in-the-database)).

## Checkpoints

- **C1 (after the SQL project change)**: ask *"Could you please publish the Local + Tests database?"* with **"I did it"** and **"Not now"**, and say that all projects in
  both databases have to be deleted first. On "Not now", continue without tests that need the new schema, and say in every later summary that the database is not
  published. Those are all server tests that store a project.
- **C2 (after the components and stories)**: the developer reviews the components listed in [frontend](./contracts/frontend.md#components) in Storybook at desktop, tablet and
  phone widths, together with the measured story of 500 rows.

**Order risks**, each proven by the first task of its layer:

- **Foreign keys without a cascade**: deleting a linked work item, its branch, its area, a linked boundary and a project with linked risks are the first integration tests.
- **Extraction**: the tests of boundaries and work items pass unchanged before any risk code uses the shared base.
- **Matrix at 360 points**: four columns and the row headings have to fit. Its story comes before the details panel.

## Project Structure

### Documentation (this feature)

```text
specs/012-project-risks/
├── spec.md, seed-risks.md, risk-texts.md
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,frontend}.md
├── checklists/{requirements,readiness}.md
└── tasks.md                                     # /speckit-tasks
```

### Source Code (repository root)

```text
db/DrozdimateDb/
├── projects/{RiskList,ProjectRisk}.sql          # NEW
└── DrozdimateDb.sqlproj                         # + two files

src/
├── Drozdimate.Domain/Projects/
│   ├── Risks/                                   # NEW: list, risk, value objects, enumerations, reserve, undo records
│   ├── Boundaries/DeletedBoundary.cs, WorkItems/DeletedWorkItems.cs     # + links
│   └── Project.cs                               # + risks; removing and restoring entries, RemoveArea
├── Drozdimate.Domain.Tests/Projects/Risks/      # NEW; tests of removing and restoring extended
├── Drozdimate.Infrastructure/
│   ├── Configurations/Projects/                 # + two; ProjectConfiguration changed
│   ├── Conversions/Projects/                    # + text, description, note, own impact
│   └── Databases/SqlForeignKeyViolation.cs      # NEW
├── Drozdimate.Business.Api/Projects/
│   ├── Risks/                                   # NEW: models, requests, limits, codes, enums
│   └── {WorkItems,Boundaries}/                  # Deleted… models and Restore… requests: + links
├── Drozdimate.Business/
│   ├── Projects/Risks/                          # NEW: 1 query, 13 commands, mapping
│   ├── Projects/{WorkItems,Boundaries}/         # delete and restore load the risks
│   ├── Projects/Areas/DeleteProjectAreaCommand.cs, Projects/DeleteProjectCommand.cs
│   ├── Projects/ProjectLoading.cs               # + risks, lost races on links
│   └── Seeds/{SeedRisk.cs,TestProject/}         # + risks
├── Drozdimate.Server/Projects/ProjectRisksController.cs                 # NEW
├── Drozdimate.Server.Tests/
│   ├── Projects/Risks/                          # NEW: one class per action, access, idempotency, races, mapping
│   ├── Projects/{ProjectEndpoints,ProjectEndpointScenario,ProjectTestData,DeleteProjectTests}.cs
│   ├── Projects/{Areas,WorkItems,Boundaries}/   # delete and restore with links
│   └── Admin/SeedTestProjectTests.cs            # + situations, reserve
└── frontend/src/
    ├── lib/api/schema.d.ts                      # regenerated
    ├── lib/forms/                               # + FormComboboxField
    ├── app/router/routes.tsx                    # + route
    ├── styles/tokens/themes/                    # + risk level tokens
    ├── components/ui/Field/{MatrixField,MatrixTable,ComboboxField}.tsx  # NEW
    ├── components/ui/Field/SelectField.tsx      # + explanations of options
    ├── components/ui/Badge/                     # + tones
    ├── storybook/foundations/contrastPairs.ts   # + risk level tokens
    ├── test/risksServer.ts                      # NEW; workItemsServer, boundariesServer: + links
    ├── features/admin/pages/AdminPage.tsx       # text of the card
    └── features/projects/
        ├── api/, limits.ts, schemas.ts, sections.ts, index.ts           # + risks
        ├── textList/                            # NEW: from boundaries/, shared by both lists
        ├── boundaries/                          # on top of textList/; links in deletes
        ├── changes/changeQueue.ts               # + renewed ids
        ├── workItems/                           # + links in deletes, useProjectEffort
        ├── risks/                               # NEW: scales, texts, effort, links, queue, provider
        ├── hooks/useRevealFromHash.ts           # NEW
        ├── components/                          # 5 new; TextRow, NewTextRow extracted; area dialog, DescriptionEditor, section menu changed
        ├── pages/ProjectRisksPage.tsx           # NEW
        └── pages/{ProjectLayout,ProjectWorkItemsPage,ProjectBoundariesPage,ProjectAreasPage,ProjectSettingsPage}.tsx
```

**Structure Decision**: the existing layered web application. Risks belong to the Projects module and the `Project` aggregate, in a `Risks` subfolder of each layer, as
`Boundaries` and `WorkItems`.

## Library suggestions (MartinDrozdik.DDD)

Ordered siblings and recognising foreign key violations ([R-21](./research.md#r-21-library-suggestions-martindrozdikddd)). Neither blocks this feature.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| 1. The risks are not loaded with every `Project` (approved 2026-12-28) | Renaming a project or saving an area would load up to 500 risks with two long texts each | Always loading is wasteful; a separate root would move the rules on links and the reserve into handlers. Work items, documents and boundaries do the same |
| 2. A 401 does not navigate to sign-in while a risk is not stored or a delete can be undone (approved 2026-12-28) | FR-004 takes this rule from boundaries. Leaving the page would lose typed text | Drafts in browser storage need more code and leave project content there |
