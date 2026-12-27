# Implementation Plan: Duplicate a Boundary

**Branch**: `011-duplicate-boundary` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/011-duplicate-boundary/spec.md`

## Summary

Every boundary gets "Duplicate", which puts a copy with the same type, text, description and source directly after it and opens the text of the copy.

- **Domain**: `Project.DuplicateBoundary`. It shares the insertion with the undo of a delete.
- **Server**: one new action, `POST …/boundaries/{boundaryId}/duplicate`, built like the one of work items.
- **Frontend**: one new kind of change in the boundary queue, one button and one menu entry in the row. The page opens the text of the copy.
- **Database**: no change, so nothing to publish.

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: as in feature 010. No new packages.

**Storage**: SQL Server; the tables of feature 010 unchanged.

**Testing**: xUnit v3 (domain, integration against the Tests database); Vitest with RTL and MSW; Storybook browser tests; manual checks
([quickstart](./quickstart.md)).

**Target Platform**: Kestrel; evergreen browsers from 360 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: with 500 boundaries usable within 2 seconds and answering within 0.1 second (feature 010, SC-003). Every row gains a button, so
the story with 500 rows is measured again ([R-06](./research.md#r-06-one-more-action-in-the-row)).

**Constraints**: typed text is never lost; a repeat never makes a second copy; no `px`; WCAG 2.2 AA; agents never publish the database.

**Scale/Scope**: 1 method on `Project`; 1 command; 1 endpoint; 1 kind of change in the queue; 1 changed component; 1 changed page.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Limit, place and content of the copy in `BoundaryList` ([data-model](./data-model.md)) |
| Writes are commands; separate contracts (II) | Pass | `DuplicateProjectBoundaryCommand` answers with the existing `ProjectBoundaryModel` |
| Schema in the SQL project; user publishes (III) | Pass | No schema change, no checkpoint |
| Unit tests for the domain; integration tests with success, edge, failure, auth (IV) | Pass | [Test matrix](./contracts/http-api.md#test-matrix) |
| Controller action, named policy, typed answers, OpenAPI attributes | Pass | In `ProjectBoundariesController`, an `ApiControllerBase`. No anonymous action, no new role, no provider-specific code |
| Guarded access rules (IX) | Pass | The project is loaded through its query filter. The endpoint joins `ProjectEndpoints`, whose test fails without it. No new entity |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C1 |
| Relative units only | Pass | One factor in a `calc()` changes |
| Breadcrumbs | Pass | No new page |
| Generated API types, TanStack Query, no `any`, no business rules in the client (VI) | Pass | The server decides about the limit; the browser only shows its refusal |
| Accessibility, responsive design | Pass | Label names the boundary; focus and announcement ([R-04](./research.md#r-04-opening-the-text-of-the-copy)); manual check |
| Open decisions asked, not assumed (VII) | Pass | None are open. The user asked for the behaviour of work items; the rest is listed below |

**Gate result**: pass, before research and after design. No new deviations. Those approved for feature 010 (children not loaded with every project, a 401
that keeps the page, `InlineEdit` instead of a form) apply to the same code and do not grow.

## Decisions

All follow from the spec, from work items or from research:

1. A separate endpoint, not an add with more values ([R-01](./research.md#r-01-an-endpoint-of-its-own)).
2. The server copies what is stored at that moment. The request carries no content and no version ([R-01](./research.md#r-01-an-endpoint-of-its-own)).
3. The documents are not loaded, because a stored source always exists ([R-02](./research.md#r-02-the-source-of-the-copy)).
4. On screen, the copy leaves out text of the original that could not be stored ([R-03](./research.md#r-03-the-copy-before-the-server-answers)).
5. When the copy fails, its message replaces "Duplicated …", and typed text says that the copy could not be made
   ([R-05](./research.md#r-05-a-copy-that-fails)).

## Checkpoint

- **C1 (after the row and its stories)**: the developer reviews `BoundaryRow` in Storybook at desktop, tablet and phone widths, before the page uses it
  (FR-011). The story with 500 rows is measured before the review.

**Order**: domain, command and endpoint with their tests, regenerated API types, queue, row with stories, C1, page.

## Project Structure

### Documentation (this feature)

```text
specs/011-duplicate-boundary/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,frontend}.md
├── checklists/requirements.md
└── tasks.md                                      # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── Drozdimate.Domain/Projects/
│   ├── Boundaries/BoundaryList.cs                # + Duplicate; insertion shared with Restore
│   └── Project.cs                                # + DuplicateBoundary
├── Drozdimate.Domain.Tests/Projects/Boundaries/
│   ├── DuplicateBoundaryTests.cs                 # NEW
│   └── BoundariesLoadingTests.cs                 # + the method
├── Drozdimate.Business/
│   ├── Projects/Boundaries/DuplicateProjectBoundaryCommand.cs   # NEW
│   └── ServiceExtensions.cs                      # + registration
├── Drozdimate.Server/
│   ├── Projects/ProjectBoundariesController.cs   # + action
│   └── OpenApi/Drozdimate.Server.json            # regenerated by the build
├── Drozdimate.Server.Tests/Projects/
│   ├── Boundaries/DuplicateProjectBoundaryTests.cs              # NEW
│   ├── Boundaries/BoundaryActions.cs             # + "duplicate": access, CSRF, idempotency
│   └── ProjectEndpoints.cs                       # + endpoint
└── frontend/src/
    ├── lib/api/schema.d.ts                       # regenerated
    ├── test/boundariesServer.ts                  # + duplicate
    └── features/projects/
        ├── api/boundaryRequests.ts               # + sendDuplicateBoundary
        ├── boundaries/{boundaryList,pendingBoundaries,boundaryQueue}.ts   # + duplicate, with tests
        ├── components/BoundaryRow.tsx            # + action, textOpen; stories and tests
        ├── components/BoundaryGroups.module.scss # width of four buttons
        ├── components/{BoundaryDemo.tsx,boundaryDemoData.ts}    # stories only
        ├── pages/ProjectBoundariesPage.tsx       # + handler, opens the text of the copy
        └── projectBoundaries.test.tsx            # + duplicating
```

**Structure Decision**: the existing layered web application. Every change extends the boundaries of feature 010 in place.

## Library suggestions (MartinDrozdik.DDD)

None.

## Complexity Tracking

No violations to justify.
