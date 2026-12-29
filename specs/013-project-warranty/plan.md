# Implementation Plan: Project Warranty

**Branch**: `013-project-warranty` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/013-project-warranty/spec.md`

## Summary

Every project gets a warranty in whole percent, 20 by default, which members change in a new part of Settings. Nothing calculates with it yet.

- **Domain**: a value object `Warranty` and `Project.ChangeWarranty`, with a version of its own.
- **Database**: two columns on `[projects].[Project]`, without defaults. The developer publishes them.
- **Server**: one command and one action, `PUT /api/projects/{id}/warranty`. `ProjectModel` gains two fields.
- **Frontend**: one new form, `WarrantyForm`, between "Risks" and "Delete project".

Everything follows the estimation settings of feature 008.

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: MartinDrozdik.DDD, EF Core, FluentValidation; TanStack Form and Query, Zod, Base UI. No new packages.

**Storage**: SQL Server; two new columns on `[projects].[Project]`.

**Testing**: xUnit v3 (domain, integration against the Tests database); Vitest with RTL and MSW; Storybook browser tests; manual checks
([quickstart](./quickstart.md)).

**Target Platform**: Kestrel; evergreen browsers from 360 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: none of its own. The project row is loaded already, and no query is added.

**Constraints**: no existing number changes; a typed value is never lost or silently read as another number; no `px`; WCAG 2.2 AA; agents never publish the
database.

**Scale/Scope**: 1 value object; 1 method on `Project`; 2 columns; 1 command; 1 endpoint; 1 new component; 1 changed page.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Limits in `Warranty`, outdated changes in `Project` ([data-model](./data-model.md)) |
| Writes are commands; separate contracts (II) | Pass | `UpdateProjectWarrantyCommand` with its own request; answers with `ProjectModel` |
| Command pipeline: handler does not save | Pass | Registered with `projectChange`; `CommandRegistrationTests` checks the steps ([R-02](./research.md#r-02-two-saves-at-the-same-moment)) |
| Schema in the SQL project; user publishes (III) | Pass | Checkpoint P1. The invariant is repeated as a `CHECK` |
| Unit tests for the domain; integration tests with success, edge, failure, auth (IV) | Pass | [Test matrix](./contracts/http-api.md#test-matrix) |
| Controller action, named policy, typed answers, OpenAPI attributes | Pass | In `ProjectsController`, an `ApiControllerBase` |
| Guarded access rules (IX) | Pass | The project is loaded through its query filter. The endpoint joins `ProjectEndpoints`, whose test fails without it. No new entity |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C1 |
| Generated API types, TanStack Query, no `any`, no business rules in the client (VI) | Pass | The form repeats the limits for feedback only |
| Seed extended by features that add data (Administrator seeds) | Pass | The seeded project has the default, which a test asserts. The spec leaves the seed as it is |
| Accessibility, responsive design | Pass | Existing field; phone story; manual check |
| Library first, no app-side helpers (`CLAUDE.md`) | Pass | `NumberValueObject`, `ErrorBuilder` and the pipelines of the library. No new helper |
| Open decisions asked, not assumed (VII) | Pass | The developer chose the name and the version column on 2026-12-29 |

**Gate result**: pass, before research and after design. No deviations.

## Decisions

1. A version column of its own for the warranty, chosen by the developer ([R-01](./research.md#r-01-noticing-outdated-changes)).
2. The warranty is not a part of `EstimationSettings` ([R-01](./research.md#r-01-noticing-outdated-changes)).
3. Two flat fields in `ProjectModel` ([R-03](./research.md#r-03-shape-in-the-api)).
4. No database defaults and no data migration, chosen by the developer at P1. Local projects are deleted before the publish ([R-04](./research.md#r-04-existing-projects)).
5. The field always reads a comma as a decimal separator ([R-05](./research.md#r-05-the-field-and-the-decimal-comma)).

## Checkpoints

- **P1 (after the SQL and the mapping)**: the agent asks "Could you please publish the Local + Tests database?" and runs no integration test before the answer.
- **C1 (after `WarrantyForm` and its stories)**: the developer reviews the form in Storybook at desktop and phone width, including the text of FR-004, before
  Settings uses it (FR-012).

**Order**: domain with tests, SQL and mapping, P1, command and endpoint with tests, regenerated API types, form with stories, C1, page.

`ProjectModel` gains required fields, so the frontend fixtures change together with the regenerated types.

## Project Structure

### Documentation (this feature)

```text
specs/013-project-warranty/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,frontend}.md
├── checklists/requirements.md
└── tasks.md                                      # /speckit-tasks
```

### Source Code (repository root)

```text
db/DrozdimateDb/projects/Project.sql              # + 2 columns

src/
├── Drozdimate.Domain/Projects/
│   ├── Warranty.cs                               # NEW
│   └── Project.cs                                # + value, version, ChangeWarranty
├── Drozdimate.Domain.Tests/Projects/
│   ├── WarrantyTests.cs                          # NEW
│   └── ProjectWarrantyTests.cs                   # NEW: default, change, outdated version, other numbers stay
├── Drozdimate.Infrastructure/
│   ├── Conversions/Projects/WarrantyConversion.cs               # NEW
│   └── Configurations/Projects/ProjectConfiguration.cs          # + 2 properties
├── Drozdimate.Business.Api/Projects/
│   ├── UpdateProjectWarrantyRequest.cs           # NEW, with validator
│   └── {ProjectModel,ProjectLimits,ProjectErrorCodes}.cs
├── Drozdimate.Business/
│   ├── Projects/UpdateProjectWarrantyCommand.cs                 # NEW
│   ├── Projects/ProjectMapping.cs                # + 2 fields
│   └── ServiceExtensions.cs                      # + registration
├── Drozdimate.Server/
│   ├── Projects/ProjectsController.cs            # + action
│   └── OpenApi/Drozdimate.Server.json            # regenerated by the build
├── Drozdimate.Server.Tests/
│   ├── Projects/UpdateProjectWarrantyTests.cs    # NEW
│   ├── Projects/{ProjectEndpoints,ProjectEndpointScenario,ProjectOutsiderTests}.cs
│   ├── Projects/{CreateProjectTests,GetProjectTests}.cs
│   └── Admin/SeedTestProjectTests.cs             # + default
└── frontend/src/
    ├── lib/api/schema.d.ts                       # regenerated
    ├── test/msw.ts                               # + default warranty; fixtures in 11 test files use it
    └── features/projects/
        ├── api/{types,errors,index,useUpdateWarranty}.ts        # last one NEW
        ├── {limits,schemas}.ts
        ├── components/WarrantyForm.tsx           # NEW, with stories and tests
        ├── components/SaveProblem.tsx            # + subject
        ├── pages/ProjectSettingsPage.tsx         # + part
        └── projectSettings.test.tsx              # + warranty
```

**Structure Decision**: the existing layered web application. The warranty belongs to the project itself, so its files are in `Projects`, not in `Estimation`.

## Library suggestions (MartinDrozdik.DDD)

None.

## Findings outside this feature

- **Shares of areas read "2,5" as 25 in an English browser.** They use the same `NumberField` without a locale
  ([R-05](./research.md#r-05-the-field-and-the-decimal-comma)). Setting the locale inside `NumberField` would correct both places. This plan does not change it
  without the developer's word.

## Complexity Tracking

No violations to justify.
