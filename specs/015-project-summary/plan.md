# Implementation Plan: Project Summary

**Branch**: `015-project-summary` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/015-project-summary/spec.md`

## Summary

A new page for reading shows the final numbers for the client, the estimate by area, what could blow up, the risks in a matrix, the boundaries and what is left to do. An (i) icon explains every number and
every selection.

- **Domain**: `Project.CalculateSummary()` with all rules, tested. The later export will call it. No query, endpoint or schema change now.
- **Frontend**: the page, eight new components and a changed one for review, and the same rules repeated for the screen, so the numbers include changes that are still being stored.
- **Existing sections**: areas and risks can be opened by a link. Their numbers stay as they are.

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: TanStack Router and Query, Base UI, lucide-react. No new packages.

**Storage**: unchanged. The chosen unit is kept in `localStorage`.

**Testing**: xUnit v3 for the domain and the seed; Vitest with RTL and MSW; Storybook browser tests; manual checks ([quickstart](./quickstart.md)).

**Target Platform**: Kestrel; evergreen browsers from 320 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: with 1,000 work items, 500 risks and 500 boundaries, usable within 2 seconds; the unit switches within 0.1 second (SC-008).

**Constraints**: numbers equal those in Work items and Risks at any moment; every part loads and fails on its own; no `px`; WCAG 2.2 AA.

**Scale/Scope**: 1 page, 1 route, 9 reviewed components, 15 notes, 1 domain method with about 10 small types.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | All rules in `Domain/Projects/Summary`; the calculation changes nothing |
| Writes are commands, reads are queries; separate contracts (II) | Pass | None added ([R-02](./research.md#r-02-no-endpoint-yet)) |
| Schema in the SQL project; user publishes (III) | Pass | No schema change, no publish checkpoint |
| Unit and integration tests (IV) | Pass | [Domain tests](./contracts/domain.md#tests); the seeded project is compared with FR-028. No endpoint |
| Endpoints, policies, access guards (IX) | Pass | None added or changed. The page uses reads that refuse non-members |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C1 |
| Generated API types, TanStack Query, no `any` (VI) | Pass | Existing reads |
| No business rules in the client (VI) | Pass, with a note | The browser repeats the calculation of the domain for the screen, as the developer approved for features 008 and 012. Both sides test the same cases ([R-01](./research.md#r-01-where-the-rules-live)) |
| Relative units only | Pass | Existing tokens and mixins |
| Every new page declares its breadcrumb | Pass | `ChartColumn`, "Summary", below the project |
| New project settings have a page with "Use default" | Pass | No new setting. The unit belongs to the device, not to the project |
| Accessibility, responsive design | Pass | [R-09](./research.md#r-09-the-table-on-a-phone), [R-10](./research.md#r-10-the-matrix-with-dots), manual check |
| Memoization needs a reason | Pass | [R-14](./research.md#r-14-speed-with-large-projects) |
| Library first, no app-side helpers (`CLAUDE.md`) | Pass | None needed |
| Open decisions asked, not assumed (VII) | Pass | Place of the rules, judging with missing estimates, bars for the shares and the texts of the notes asked and answered |

**Gate result**: pass, before research and after design. No deviations.

## Decisions

1. The rules live in the domain now, for the later export; the browser repeats them (decided by the developer, [R-01](./research.md#r-01-where-the-rules-live)).
2. No endpoint until the export needs one ([R-02](./research.md#r-02-no-endpoint-yet)).
3. Limits are compared with a tiny tolerance, the share status by whole tenths ([R-04](./research.md#r-04-comparing-with-a-limit)).
4. Every part of the page loads on its own; the route waits for none ([R-06](./research.md#r-06-loading-in-parts)).
5. The matrix of the risks is reused, with one button per cell ([R-10](./research.md#r-10-the-matrix-with-dots)).
6. Rules and notes read the same limits, and a test compares the notes with the specification ([R-12](./research.md#r-12-notes-and-their-texts)).

## Checkpoints

- **C1 (after each component and its stories, one question each)**: C1a `SegmentedControl`, C1b `FinalNumbers`, C1c `RiskRange`, C1d `TodoList`, C1e `AreaEffortTable`, C1f `StandoutList`, C1g `RiskHeatMap`,
  C1h `BoundarySummary`, C1i `RiskReserveSummary` (changed). The page uses a component after its approval.
- **C2 (done)**: the developer approved [summary-texts.md](./summary-texts.md) on 2026-12-29. A later change of a text needs a new approval.

**Order**: domain with its tests; shared parts of the browser, with the existing tests green after each; rules and unit in the browser; then by story: final numbers, table, to-dos, what could blow up,
matrix, boundaries. Each component comes with its notes, so it is reviewed as it will be used. The route and the menu entry come with the first story.

## Project Structure

### Documentation (this feature)

```text
specs/015-project-summary/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── summary-texts.md                              # C2: exact texts of the notes
├── contracts/{domain,frontend}.md
├── checklists/requirements.md
└── tasks.md                                      # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── Drozdimate.Domain/Projects/
│   ├── Project.cs                                # + CalculateSummary
│   ├── Warranty.cs                               # remarks
│   ├── WorkItems/WorkBreakdown.cs                # + leaves in order
│   └── Summary/                                  # NEW: records, enums, SummaryLimits
├── Drozdimate.Domain.Tests/Projects/Summary/     # NEW
├── Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs        # + FR-028
└── frontend/src/
    ├── app/router/routes.tsx, breadcrumbs.test.tsx              # + summary
    ├── components/ui/SegmentedControl/           # NEW
    ├── test/testProject.json                     # NEW: answers for the seeded project
    └── features/projects/
        ├── sections.ts, limits.ts, index.ts
        ├── api/loadable.ts                       # NEW
        ├── summary/                              # NEW: rules, to-dos, unit, notes, useProjectSummary
        ├── pages/ProjectSummaryPage.tsx          # NEW
        ├── pages/Project{Areas,WorkItems,Risks,Boundaries}Page.tsx   # focus on the heading; new hashes
        ├── components/                           # NEW: FinalNumbers, RiskRange, TodoList, AreaEffortTable, StandoutList,
        │                                         #      RiskHeatMap, BoundarySummary, SettingsLink, ProjectGoneNotice
        │   └── ProjectSectionMenu.tsx            # + Summary
        ├── hooks/{useUnknownAreas,useRevealFromHash}.ts
        ├── risks/{useRisksView,useRiskLinks,riskEffort,riskMatrix,riskTexts}
        ├── boundaries/useBoundariesView.ts       # NEW, from useRiskLinks
        ├── workItems/{workItemTotals,useProjectEffort}.ts
        └── projectSummary.test.tsx               # NEW
```

**Structure Decision**: the existing structure. The summary belongs to the aggregate `Project` and to the `projects` feature, because it reads all of their parts.

## Library suggestions (MartinDrozdik.DDD)

None.

## Findings outside this feature

- **`NumberField` has no locale**, so the shares of areas read "2,5" as 25 in an English browser. A wrong target would now show up as "far off" on the Summary. Open since feature 013; this plan does not change it.
- **Seeding several projects at the same moment** can answer with 500 (seen while testing feature 014).

## Complexity Tracking

No violations to justify.
