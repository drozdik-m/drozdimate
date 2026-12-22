# Implementation Plan: Administration Seeds

**Branch**: `006-admin-seeds` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/006-admin-seeds/spec.md`

## Summary

The Administration page gains a "Seeds" section with one card, "Test Project", and a link back to the projects.
After a confirmation, the server creates a realistic project with 12 areas and 128 work items.

- **Domain and database**: no change.
- **Server**: `SeedTestProjectCommand` builds the project through the existing domain methods and saves it once.
  `POST /api/admin/seeds/test-project` runs it, for administrators only.
- **Frontend**: a `SeedCard` reusable for further seeds, and a `BackLink` extracted from the project page.

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: as in feature 005. No new packages.

**Storage**: SQL Server; existing tables only ([data-model.md](./data-model.md)).

**Testing**: xUnit v3 integration tests against the Tests database; Vitest with RTL and MSW; Storybook.

**Target Platform**: Kestrel; evergreen browsers from 360 points wide.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: a seed finishes within 3 seconds (SC-002).

**Constraints**: all or nothing; existing data is never touched; the same text on Windows and Linux builds
([R-04](./research.md#r-04-where-the-content-lives)); no `px`; WCAG 2.2 AA.

**Scale/Scope**: 1 command, 1 endpoint, 1 controller; 2 new components, 1 mutation, 1 changed page; no domain or
schema change.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | The seed uses only public domain methods ([R-02](./research.md#r-02-building-the-project-through-the-domain)) |
| Writes are commands; separate contracts (II) | Pass | `SeedTestProjectCommand`, answers the existing `ProjectModel` |
| Schema in the SQL project; user publishes (III) | Pass | No schema change, so no publish checkpoint |
| Administrator seeds: command, admin policy, domain methods, only adds data | Pass | Constitution 1.5.0, amended for this feature on 2026-12-22 |
| Integration tests per endpoint with success, edge, failure, auth (IV) | Pass | [Test matrix](./contracts/http-api.md#test-matrix) |
| Controller actions, named policy, typed answers, OpenAPI attributes | Pass | `ApiControllerBase` and `Policies.Admin`; no anonymous action; no new roles |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C1 |
| Generated API types, TanStack Query, no `any`, thin client (VI) | Pass | [frontend](./contracts/frontend.md#data) |
| Forms use TanStack Form | Not applicable | The dialog has no field |
| Relative units only | Pass | Stylelint |
| Errors visible, no duplicate submissions | Pass | Dialog states in [frontend](./contracts/frontend.md#seedcard) |
| Accessibility, responsive design | Pass | Existing primitives; manual check |
| Open decisions asked, not assumed (VII) | Pass | See below |

**Gate result**: pass, before research and after design, without deviations.

## Decisions

Decided by the developer on 2026-12-22:

1. Every run creates another project; nothing is replaced.
2. Seeds are always on, in every environment.
3. Copies keep the same name.
4. Later features extend this seed.
5. The two limit cases stay out.
6. The constitution allows administrator seeds.

Follow from the code or from research; for the developer's review with this plan:

7. Each seed has its own command and endpoint, no generic registry ([R-01](./research.md#r-01-endpoint-per-seed)).
8. The back link reads "All projects" as on the project page. The spec was aligned.
9. No idempotency key ([R-05](./research.md#r-05-repeats-and-lost-answers)).
10. Success shows a toast with the action "Open project" ([R-07](./research.md#r-07-frontend-pieces)).

## Checkpoints

- **C1 (after the components and stories)**: the developer reviews `BackLink` and `SeedCard` in Storybook at
  desktop and mobile widths, before they are used in the pages.

## Project Structure

### Documentation (this feature)

```text
specs/006-admin-seeds/
├── spec.md, seed-content.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,frontend}.md
├── checklists/requirements.md
└── tasks.md                                     # created by /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── Drozdimate.Business/
│   ├── ServiceExtensions.cs                     # + registration
│   └── Seeds/                                   # NEW
│       ├── SeedArea.cs, SeedItem.cs
│       └── TestProject/{SeedTestProjectCommand,TestProjectSeed,TestProjectContent}.cs
├── Drozdimate.Server/
│   ├── Admin/AdminSeedsController.cs            # NEW
│   └── openapi/                                 # regenerated by the build
├── Drozdimate.Server.Tests/
│   ├── Admin/SeedTestProjectTests.cs            # NEW
│   ├── Authentication/AccessRulesTests.cs       # + three rows
│   └── Projects/{ProjectTestData,DeadlockInterceptor}.cs   # + admin session; + commands to let through
└── frontend/src/
    ├── lib/api/schema.d.ts                      # regenerated
    ├── lib/api/errors.ts                        # + isServerAnswer
    ├── components/ui/BackLink/                  # NEW
    └── features/
        ├── admin/
        │   ├── api/useSeedTestProject.ts        # NEW
        │   ├── components/SeedCard.*            # NEW
        │   ├── pages/AdminPage.*                # + back link, Seeds section
        │   └── admin.test.tsx                   # extended
        └── projects/pages/ProjectLayout.*       # uses BackLink
```

**Structure Decision**: the existing layered web application. Seeds are a module of the business layer, because
they compose domain objects of other modules and hold no rules of their own.

## Order of work

1. Content, command, endpoint and integration tests.
2. Regenerate the API types.
3. `BackLink` and `SeedCard` with stories and tests; checkpoint C1.
4. Mutation, page, `ProjectLayout`, frontend tests.
5. Gates and [quickstart](./quickstart.md).

## Library suggestions (MartinDrozdik.DDD)

None. The seed needs nothing the library lacks.

## Complexity Tracking

No deviations.
