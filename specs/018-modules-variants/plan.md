# Implementation Plan: Modules and Variants

**Branch**: `018-modules-variants` | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/018-modules-variants/spec.md`

## Summary

Members split a project into modules, assign work items, risks and boundaries to them, and compose variants from the modules. Cards compare the variants. Summary, Work items, Risks and Export show the numbers of the chosen one. Summary and Boundaries list the modules it leaves out as exclusions.

- **Domain**: `Project` gains a `VariantPlan` with modules and variants. Each entry gains an optional own module. `VariantContent` decides what a variant contains, and the existing calculations run on what it returns.
- **Database**: four new tables and two new columns in three tables (checkpoint C1).
- **Server**: two new controllers and four new actions on existing ones, 18 endpoints in total. Move, delete, restore and export change.
- **Frontend**: one new page, the chip with its choice, "Assign several", the variant switch in five sections, and one more detail in Export.
- **Seed**: the test project gets 8 modules and 3 variants ([seed-modules.md](./seed-modules.md)).

Without modules, nothing but the menu changes.

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: as in feature 017. No new packages ([R-01](./research.md#r-01-packages)).

**Storage**: SQL Server through `db/DrozdimateDb` ([data-model.md](./data-model.md#database-dbdrozdimatedbprojects)). The chosen variant stays in the browser.

**Testing**: xUnit v3 (domain, integration against the Tests database); Vitest with RTL and MSW; Storybook browser tests; manual checks ([quickstart §4](./quickstart.md#4-manual-check)).

**Target Platform**: Kestrel; evergreen browsers from 320 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: with 1,000 work items, 500 risks, 30 modules and 10 variants, a switch shows its numbers within 1 second, and editing is as responsive as before (SC-009).

**Constraints**: "All work" gives the numbers of before (FR-025); rows do not change without modules (FR-021); assigning never refuses an edit (FR-018); no `px`; WCAG 2.2 AA; agents never publish the database.

**Scale/Scope**: 3 value objects, 1 enumeration, 4 entities; 4 tables; 2 queries and 16 commands; 1 page; 12 new and 9 changed feature components.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.* Checked against version 1.11.0.

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Limits, names, order, colors, own modules and content of a variant in `Project` and `Variants/` ([data-model](./data-model.md)) |
| Writes are commands, reads are queries; separate contracts (II) | Pass | 16 commands, 2 queries ([http-api](./contracts/http-api.md)) |
| Enumerations on the API are `StaticEnumeration` with mapping tests | Pass | `ModuleColor`; `SummaryTodoKind` gains a value |
| Schema in the SQL project; user publishes (III) | Pass | Checkpoint C1; no EF migrations; no defaults |
| Database conventions | Pass | One file per table, singular names, named constraints, cascade from the root. Four keys without a cascade, as for the links of a risk ([R-03](./research.md#r-03-how-an-entry-points-to-its-module)) |
| Unit tests for the domain; integration tests per endpoint with success, edge, failure, auth (IV) | Pass | [Test matrix](./contracts/http-api.md#test-matrix), including the changed endpoints |
| Controller actions, named policy, typed answers, OpenAPI attributes | Pass | `ApiControllerBase`; no anonymous action; no new roles; no provider-specific code |
| Guarded access rules (IX) | Pass | No new `DbSet`; everything is read through `Project` with its filter. All 18 endpoints join `ProjectEndpoints`. Only modules of the loaded project are accepted |
| Children load with their root | **Deviation 1** | Approved, see [Complexity Tracking](#complexity-tracking) |
| A 401 navigates to sign-in | **Deviation 2** | Approved, see [Complexity Tracking](#complexity-tracking) |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C2 |
| Generated API types, TanStack Query, no `any`, no business rules in the client (VI) | Pass, with a note | The browser repeats the calculation for the screen, as since feature 008. Both sides test the same numbers ([R-09](./research.md#r-09-where-the-numbers-are-calculated)) |
| Forms use `useAppForm` | Pass | Details of a module (description, color): `useAppForm`. Names in rows and cards: the exception for quick editing. Ticks, chips and the switch are choices stored at once, without a form |
| React context only for UI-wide concerns | Pass, with a note | `VariantsProvider` holds queues and the chosen variant for the visit of a project. It follows the providers of work items, boundaries, risks and export, and holds no server data of its own |
| Relative units and semantic tokens only | Pass | New tokens for ten colors and for entries outside ([R-14](./research.md#r-14-colors)); Stylelint |
| Breadcrumbs | Pass | Icon, text and parent ([Routes](./contracts/frontend.md#routes-and-menu)) |
| Numbers | Pass | `formatNumber`. The Variants section uses the unit the member chose for the Summary; Work items and Risks stay in MH |
| Accessibility, responsive design | Pass | [R-12](./research.md#r-12-the-chip-in-a-row), [R-15](./research.md#r-15-entries-outside-the-variant), [R-19](./research.md#r-19-the-cards), [R-20](./research.md#r-20-assign-several), manual check |
| Memoization needs a reason | Pass | Only rows and numbers of lists with up to 1,000 entries |
| Library first, no app-side helpers (CLAUDE.md) | Pass | One suggestion, no wrapper ([R-22](./research.md#r-22-library-suggestions-martindrozdikddd)) |
| "Test Project" seed extended | Pass | [seed-modules.md](./seed-modules.md), approved |
| Open decisions asked, not assumed (VII) | Pass | [Decisions](#decisions) |

**Gate result**: pass, before research and after design. Both deviations are approved.

## Decisions

### Decided by the developer on 2027-01-01

1. **Storage**: modules and variants live in one `VariantPlan` that belongs to the project and is loaded only when needed ([R-02](./research.md#r-02-where-modules-and-variants-live)). There is no production data, so nothing is migrated and projects
   stored before are deleted.
2. **Two members assign the same entry**: each entry has a version of its own for its module, as work items have for the estimate ([R-04](./research.md#r-04-two-members-assign-the-same-entry)).
3. **Place of the chip in Work items**: a column between name and numbers from 53rem of list width on, a second line below that and on touch ([R-12](./research.md#r-12-the-chip-in-a-row)).
4. **First view**: the first variant that has a module, and "All work" until there is one (FR-023).
5. **Move**: when it removes own modules, its message offers "Undo" ([R-07](./research.md#r-07-undo-of-an-assignment-to-a-branch-and-of-a-move)).
6. **Seed**: [seed-modules.md](./seed-modules.md) with its numbers.
7. **Deviations** 1 and 2 are approved.
8. **Unit**: the Variants section has the switch between MH and MD of the Summary and shares its choice (FR-013).
9. **Totals**: in Work items and Risks, the totals of the project name the variant; those of areas do so in their note and for assistive technology (FR-026).

### Decided later, in Storybook

The shades of the module colors (FR-004), the look of entries outside the variant, and the switch as a select below the heading.

### Decided by the developer on 2027-01-02

Left-out modules also stand in Boundaries and on the Summary, Boundaries gets the switch, and its entries outside the variant are dimmed (FR-041, [R-23](./research.md#r-23-left-out-modules-in-boundaries-and-on-the-summary)).

### Follow from the spec or from research

1. A foreign key violation on a module counts as a lost race ([R-05](./research.md#r-05-an-assignment-against-the-delete-of-its-module)).
2. Undoing an assignment to a branch is one request ([R-07](./research.md#r-07-undo-of-an-assignment-to-a-branch-and-of-a-move)).
3. The calculations get filtered lists and stay as they are ([R-08](./research.md#r-08-what-a-variant-contains)).
4. Modules and variants are two lists for the browser ([R-10](./research.md#r-10-two-lists-for-the-browser)).
5. "New module…" at an entry is two requests ([R-11](./research.md#r-11-new-module-at-an-entry)).
6. An unknown choice shows no numbers instead of those of "All work" ([R-16](./research.md#r-16-the-chosen-variant)).

## Checkpoints

- **C1 (after the SQL project change)**: ask *"Could you please publish the Local + Tests database?"* with **"I did it"** and **"Not now"**, and say that all projects in both databases have to be deleted first. On "Not now", continue without
  tests that need the new schema, and say in every later summary that the database is not published.
- **C2 (after the components and stories)**: the developer reviews C2a to C2s of [frontend](./contracts/frontend.md#components) in Storybook, one component per question, at desktop and phone width.

**Order risks**, each proven by the first task of its layer:

- **Foreign keys without a cascade**: deleting a module with entries of each kind, and a project and an area with modules, are the first integration tests.
- **"All work" stays equal**: the tests of features 012, 015 and 017 pass unchanged after the calculations take a content, before any variant exists.
- **The chip in 1,000 rows**: its measured story, and the one with level 8 at 53rem, come before the choice of a module.
- **Cards**: sorting over wrapped lines comes before the page ([R-19](./research.md#r-19-the-cards)).

**Order of the stories**: modules and assigning work items (US1), variants (US2) and the switch (US3) make the first usable version. Risks and boundaries (US4), "Assign several" (US5) and Export (US6) follow.

## Project Structure

### Documentation (this feature)

```text
specs/018-modules-variants/
├── spec.md, seed-modules.md
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,frontend}.md
├── checklists/{requirements,readiness}.md
└── tasks.md                                     # /speckit-tasks
```

### Source Code (repository root)

```text
db/DrozdimateDb/
├── projects/{VariantPlan,ProjectModule,ProjectVariant,ProjectVariantModule}.sql     # NEW
├── projects/{ProjectWorkItem,ProjectRisk,ProjectBoundary}.sql                       # + ModuleId, ModuleConcurrencyToken
└── DrozdimateDb.sqlproj                         # + four files

src/
├── Drozdimate.Domain/Projects/
│   ├── Variants/                                # NEW: plan, module, variant, value objects, color, content, records
│   ├── {WorkItems,Risks,Boundaries}/            # + own module in entries, lists and copies
│   ├── Summary/                                 # takes a content; + to-do 12
│   └── Project.cs                               # + modules, variants, assigning
├── Drozdimate.Domain.Tests/Projects/Variants/   # NEW; tests of move, duplicate, delete, restore and summary extended
├── Drozdimate.Infrastructure/
│   ├── Configurations/Projects/                 # + four; the three entries and Project changed
│   └── Conversions/Projects/                    # + names, description, color
├── Drozdimate.Business.Api/Projects/
│   ├── Variants/                                # NEW: models, requests, limits, codes, enum
│   └── {WorkItems,Risks,Boundaries,Export}/     # + own module, moved item, variant, left-out modules
├── Drozdimate.Business/
│   ├── Projects/Variants/                       # NEW: 2 queries, 12 commands, mapping
│   ├── Projects/{WorkItems,Risks,Boundaries}/   # + 4 commands; restore loads the plan
│   ├── Projects/Export/, Projects/ProjectRaces.cs, ServiceExtensions.cs
│   └── Seeds/TestProject/                       # + modules and variants
├── Drozdimate.Server/Projects/
│   ├── {ProjectModulesController,ProjectVariantsController}.cs                      # NEW
│   └── Project{WorkItems,Risks,Boundaries}Controller.cs, ProjectsController.cs      # + actions, + variantId
├── Drozdimate.Server.Tests/
│   ├── Projects/Variants/                       # NEW: one class per action, races, idempotency, mapping
│   ├── Projects/{ProjectEndpoints,ProjectEndpointScenario}.cs
│   ├── Projects/{Areas,WorkItems,Risks,Boundaries,Export}/                          # + own modules, variants
│   └── Admin/SeedTestProjectTests.cs            # + situations, numbers of each variant
└── frontend/src/
    ├── lib/api/schema.d.ts                      # regenerated
    ├── app/router/routes.tsx                    # + route, + variant of the report
    ├── styles/tokens/                           # + module colors, entries outside
    ├── storybook/foundations/contrastPairs.ts   # + their pairs
    ├── test/variantsServer.ts                   # NEW; testProject.json saved anew
    ├── features/admin/                          # text of the card
    └── features/projects/
        ├── api/, limits.ts, schemas.ts, sections.ts, index.ts           # + modules, variants
        ├── variants/                            # NEW: queues, provider, content, numbers, chosen variant
        ├── changes/, workItems/, risks/, boundaries/                    # + assigning; numbers of a content
        ├── summary/, export/                    # + variant, to-do 12, left-out modules
        ├── components/                          # 12 new; rows, headings, totals, section menu, export parts, report header changed
        └── pages/                               # + ProjectVariantsPage; layout and the five sections changed
```

**Structure Decision**: the existing layered web application. Modules and variants belong to the Projects module and the `Project` aggregate, in a `Variants` subfolder of each layer, as `Risks`.

## Library suggestions (MartinDrozdik.DDD)

A base for ordered siblings ([R-22](./research.md#r-22-library-suggestions-martindrozdikddd)). It does not block this feature.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| 1. Modules and variants are not loaded with every `Project` (approved 2027-01-01) | They have a version of their own, so a tick does not refuse a rename. "Not loaded" can then be told apart from "has none" | Lists directly on `Project` would share its version and be read by every request. Work items, risks, documents and boundaries do the same as proposed here |
| 2. A 401 does not navigate to sign-in while a module or variant is not stored (approved 2027-01-01) | FR-036 takes this rule from boundaries. Leaving the page would lose typed text | Drafts in browser storage need more code and leave project content there. Approved for risks on 2026-12-28 |
