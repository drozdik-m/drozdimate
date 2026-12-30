# Implementation Plan: Readable Summary and Numbers

**Branch**: `016-readable-summary` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/016-readable-summary/spec.md`

## Summary

The Summary gets the layout of the approved mockup, and all numbers of the app get one shared format.

- **Numbers**: a small module `src/lib/numbers` formats and reads all numbers. A lint rule reports every number that goes around it; a trial found 200 places in 62 files.
- **Input fields**: typed thousands separators get a helpful message. The target of an area no longer turns "2,5" into 25, nor the warranty "1,000" into 1.
- **Summary**: seven components change and four are new. The rules and calculations of feature 015 stay.
- **Server**: eleven messages get separators. No endpoint, contract or schema changes.

## Technical Context

**Language/Version**: TypeScript ~5.9 strict, React 19.2; C# on .NET 11 for the messages.

**Primary Dependencies**: the existing ones, among them Base UI, lucide-react and typescript-eslint. `Intl.NumberFormat` of the browser. No new packages.

**Storage**: unchanged.

**Testing**: Vitest with RTL and MSW; Storybook browser tests; ESLint with a rule of our own; xUnit v3 for the messages; manual checks ([quickstart](./quickstart.md)).

**Target Platform**: evergreen browsers from 320 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: as before (SC-009): the Summary usable within 2 seconds with 1,000 work items, the unit switches within 0.1 second.

**Constraints**: values stay equal to those before; number format in one place; nothing scrolls sideways; no `px`; WCAG 2.2 AA.

**Scale/Scope**: 1 page, 9 reviews of components, 6 number fields, about 200 places that show a number.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | No rule changes. Only the wording of messages |
| Writes are commands, reads are queries; separate contracts (II) | Pass | None added or changed |
| Schema in the SQL project; user publishes (III) | Pass | No schema change, no publish checkpoint |
| Unit and integration tests (IV) | Pass | [Tests](./contracts/frontend.md#tests); domain tests for the messages. No endpoint |
| Endpoints, policies, access guards (IX) | Pass | None added or changed |
| UI components listed, Storybook, review before pages (V) | Pass | [Components](./contracts/frontend.md#components); checkpoint C1 |
| Generated API types, TanStack Query, no `any` (VI) | Pass | Existing reads |
| Relative units only; two tiers of tokens | Pass | Two semantic tokens ([R-08](./research.md#r-08-sections)) |
| Every new page declares its breadcrumb | Pass | No new page |
| New project settings have a page with "Use default" | Pass | No new setting. The number format is no setting |
| Accessibility, responsive design | Pass | [R-09](./research.md#r-09-tables-that-become-blocks), [R-10](./research.md#r-10-the-matrix), manual check |
| Memoization needs a reason | Pass | Only the formatters are kept ([R-16](./research.md#r-16-speed)) |
| Library first, no app-side helpers (`CLAUDE.md`) | Pass | MartinDrozdik.DDD is not concerned |
| Open decisions asked, not assumed (VII) | Pass | Design decided in the mockup. [Decision 3](#decisions) follows from the spec and is pointed out to the developer |

**Gate result**: pass, before research and after design. No deviations.

## Decisions

1. One constant names the language of the numbers, and one function formats them ([R-01](./research.md#r-01-one-place-for-the-number-format)).
2. A typed lint rule keeps it that way. It makes `npm run lint` slower, up to about 17 seconds more by the trial ([R-04](./research.md#r-04-finding-numbers-that-go-around-the-format)).
3. `NumberField` passes on the typed text instead of a number, so the forms of areas and warranty change inside ([R-06](./research.md#r-06-the-number-field-of-shares-and-warranty)).
4. Widest estimates and Costliest on average share one table and replace `StandoutList` ([R-09](./research.md#r-09-tables-that-become-blocks)).
5. The matrix of the Summary is the existing one with one (i) icon and paler cells; the one that picks a rating does not change ([R-10](./research.md#r-10-the-matrix)).
6. The boundaries on the Summary are a plain list with the look of the rows, not the editable rows ([R-12](./research.md#r-12-boundaries)).

## Checkpoints

- **C1 (FR-029, after each component and its stories, one question each)**: C1a `NumberField`, C1b `SummarySection`, C1c `FinalNumbers` with `RiskRange`, C1d `TodoList`, C1e `AreaEffortTable`, C1f `WidestEstimates`, C1g `CostliestRisks`,
  C1h `RiskHeatMap` with `RiskFigures`, C1i `BoundarySummary`. The page uses a component after its approval. The changed ones are in use already, so they are not committed before their review, as in feature 014.
- **C2 (done)**: the texts of FR-014 and FR-024 belong to the spec, which the developer took over on 2026-12-30. The start of the note of the matrix was approved separately. A later change of a text needs a new approval.
- **C3 (any time after the lint rule is on)**: the developer approves the [amendment](./contracts/constitution-amendment.md) (FR-030).

**Order**:

1. `src/lib/numbers` with its tests, then `effort.ts` and its neighbors, together with the numbers in `summary-texts.md`. From here on the existing pages show separators.
2. The lint rule, then all places it reports, folder by folder. Tests and stories get the new numbers in the same step.
3. Reading numbers: the message about separators, then `NumberField` and its two forms. This part can be released alone.
4. The names and places in `summary-texts.md` (FR-024), `SummarySection` and the tokens, then the parts from top to bottom. The page stays usable after each, because each part is replaced as a whole.
5. The Czech test, measurements and the manual check.

Steps 1 and 2 cover User Story 1, step 3 covers User Story 6, and step 4 covers the Stories 2 to 5.

## Project Structure

### Documentation (this feature)

```text
specs/016-readable-summary/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/{frontend,constitution-amendment}.md
├── checklists/{requirements,readiness}.md
└── tasks.md                                      # /speckit-tasks

specs/015-project-summary/summary-texts.md        # changed by FR-024, before the notes
.specify/memory/constitution.md                   # C3: rule and check list item
```

### Source Code (repository root)

```text
src/
├── Drozdimate.Domain/                            # eleven messages with numbers
├── Drozdimate.Domain.Tests/                      # their texts
└── frontend/
    ├── eslint.config.js                          # + typed rule for src
    ├── eslint/noPlainNumbers.js                  # NEW, with its test
    ├── vitest.config.ts                          # + the test of the rule, + specs/016 for the to-do texts, − the Base UI number field
    └── src/
        ├── lib/numbers/                          # NEW: numberLocale, formatNumber, parseDecimal (moved)
        ├── styles/tokens/themes/_light.scss      # + guidance-surface, highlight-surface
        ├── components/ui/
        │   ├── Field/NumberField.tsx             # text in and out
        │   ├── Field/MatrixTable.tsx             # + info, isPale
        │   └── Collapsible/Collapsible.tsx       # + count
        ├── lib/forms/FormFields.tsx              # NumberField bound to text
        └── features/projects/
            ├── schemas.ts                        # separators; shares and warranty from text
            ├── estimation/{effort,estimate}.ts
            ├── risks/{riskEffort,riskMatrix}.ts
            ├── summary/                          # effortUnit, todos, notes, projectSummary (both ends of a wide estimate; boundaries without descriptions)
            ├── pages/ProjectSummaryPage.tsx      # new order, SummarySection
            ├── pages/ProjectBoundariesPage.tsx   # #assumptions
            ├── pages/ProjectAreasPage.tsx        # preview of the total from text
            └── components/                       # NEW: SummarySection, WidestEstimates, CostliestRisks, StandoutTable, RiskFigures, PartLink
                                                  # changed: FinalNumbers, RiskRange, TodoList, AreaEffortTable, RiskHeatMap, BoundarySummary,
                                                  #          RiskReserveSummary, Remark, WarrantyForm, ProjectAreaRow
                                                  # removed: StandoutList
```

**Structure Decision**: the existing structure. Numbers move to `src/lib`, because `components/ui` and the feature both use them.

## Library suggestions (MartinDrozdik.DDD)

None.

## Findings outside this feature

- **Targets that were stored wrongly**: typed in an English browser, "2,5" became 25. The app cannot tell them from intended values. A wrong one shows up as "Far off", or in a share total that is not 100 %.

## Complexity Tracking

No violations to justify.
