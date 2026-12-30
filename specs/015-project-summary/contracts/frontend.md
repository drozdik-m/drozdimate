# Frontend contract: Project Summary

**Feature**: [../spec.md](../spec.md) | **Research**: [../research.md](../research.md) | **Notes**: [../summary-texts.md](../summary-texts.md)

Paths without a folder are below `src/frontend/src/features/projects`.

## Addresses and breadcrumbs

| Address | Page | Crumb (icon, text) | Parent |
| --- | --- | --- | --- |
| `/projects/$projectId/summary` | `ProjectSummaryPage` | lucide `ChartColumn`, "Summary" | The project |

`projectSections` gains `summary`; the menu shows it between "Risks" and "Settings". The loader starts four reads and waits for none ([R-06](../research.md#r-06-loading-in-parts)).

| New hash | Effect |
| --- | --- |
| `/work-items#area-{id}` | Expands the area, focuses the button in its heading |
| `/risks#risk-{id}` | Focuses the handle of the risk |
| `/summary#estimation`, `/summary#blow-up` | Focuses the heading of the part |

## Components

Built first, with stories, and reviewed one by one at checkpoint C1. Reused unchanged: `MatrixTable`, `Popover`, `InfoTrigger`, `Badge`, `Card`, `Collapsible`, `Button`, `Link`, `Prose`,
`LoadingState`, `InlineError`, `SectionBoundary`, `EmptyState`.

| Component | Review | Stories (each also at phone width) |
| --- | --- | --- |
| `components/ui/SegmentedControl` **new** | C1a | Both choices, hover, focus, keyboard, disabled |
| `FinalNumbers` **new** | C1b | Complete; with missing estimates; warranty 0 %; MD; large numbers; nothing to add up; loading; failed |
| `RiskRange` **new** | C1c | Three cases; some risks do not count; none counts; loading; failed |
| `TodoList` **new** | C1d | All eleven; those of the Test Project; nothing left; some checks not made |
| `AreaEffortTable` **new** | C1e | Test Project; share total not 100 %; single area; long names; no areas; nothing estimated; MD; loading; failed |
| `StandoutList` **new** | C1f | Work items; risks; five of nine, then all; nothing stands out; long names; loading; failed |
| `RiskHeatMap` **new** | C1g | Test Project; an open cell; 1, 8, 9 and 500 risks in a cell; without MH; keyboard |
| `BoundarySummary` **new** | C1h | Test Project; no exclusions; empty groups; outdated source; 500 characters; 500 exclusions |
| `RiskReserveSummary` **changed** | C1i | Existing ones; with a percentage; MD |
| `SettingsLink` **new** | – | Used by the notes, seen in the stories above |
| `ProjectGoneNotice` **new** | – | The existing message of Work items, Risks and Boundaries, now used four times. The Summary shows it when one of the three queues says that the project is gone |

`ProjectSummaryPage` (no story) wires reads, unit and parts.

### Properties worth fixing

| Component | Contract |
| --- | --- |
| `SegmentedControl<Value>` | `label`, `options: { value, label, description? }[]`, `value`, `onValueChange`. `description` is the full name for screen readers, such as "man-hours" |
| `FinalNumbers`, `RiskRange`, `AreaEffortTable`, `StandoutList`, `RiskHeatMap` | Take calculated values and the unit. They calculate nothing themselves |
| `AreaEffortTable` | Columns from a container width of `md`, below that blocks in the order of FR-022. Without an estimate in the project, the last three rows are left out. The bar of FR-008 stands in the Share column and is hidden from screen readers |
| `RiskReserveSummary` | Optional `unit` and `share`. Risks passes neither and looks as before |
| `BoundarySummary` | The text of a boundary is the link to it |
| `ProjectSummaryPage` | To-dos stand beside the final numbers from a container width of `md`, else below the risk range |
| All parts | Take `Loadable<T>`: `loading`, `failed` with `onRetry` and `retrying`, or `loaded` |
| `RiskHeatMap` | A cell with risks is one button named "*likelihood*, *impact*, *level*: *n* risks". The popover lists text, expected extra effort and response; each text links to its risk. The number of risks with each level and not rated stands above the matrix as `Badge`s |

## Logic without rendering

| Module | Content |
| --- | --- |
| `summary/projectSummary.ts` | The rules of FR-006 to FR-015, equal to the domain |
| `summary/todos.ts` | FR-012: kinds, counts and the sentences below |
| `summary/effortUnit.ts`, `summary/useEffortUnit.ts` | Conversion and formatting ([R-05](../research.md#r-05-units)); the choice and its memory |
| `summary/notes.tsx` | The notes of [summary-texts.md](../summary-texts.md) |
| `summary/useProjectSummary.ts` | Reads the lists with changes on their way and returns the parts as `Loadable` |
| `limits.ts` | + the four numbers of `SummaryLimits` |
| `api/loadable.ts` | `Loadable<T>` and the helper from `useRiskLinks`; `ProjectEffort` and `LinkChoices` use it |
| `risks/useRisksView.ts`, `boundaries/useBoundariesView.ts` | The lists with changes on their way |
| `hooks/useUnknownAreas.ts` | From `ProjectWorkItemsPage` ([R-07](../research.md#r-07-numbers-with-changes-on-their-way)) |
| `hooks/useRevealFromHash.ts` | + prefix `risk-` |
| `workItems/workItemTotals.ts` | `WorkItemTotal` with the sums of the three numbers |
| `risks/riskEffort.ts`, `risks/riskMatrix.ts` | `aboutText` and `impactAxis` with a unit; MH by default |
| `risks/riskTexts.tsx` | `reserveNote` with an optional last point |

## Wording

**Headings**: Summary; Final numbers; To do before you send it; Estimation; What could blow up (Work items, Risks); Risks; Boundaries.

**Final numbers**: "Without warranty", "With warranty of 20 %", "2179 to 2879 MH at 80 %", "Risks are not included.", "14 of 100 work items are not estimated, so the numbers are too low."

**Risk range**: heading "If risks happen"; columns "Extra effort", "Project without warranty", "Project with warranty"; "No risk happens", "On average", "Every risk happens"; "2 of 11 risks do not count, because they are not rated."; "No risk counts yet. Rate your risks to see
the range."

**To-dos**. The number decides between singular and plural.

| # | Sentence |
| --- | --- |
| 1 | 14 of 100 work items have no estimate. Estimate them, or the price is too low. |
| 2 | 2 areas have a target but no work items. Add their work, or set the target to 0 %. |
| 3 | 2 of 11 risks are not rated. Rate them, or the risk range is too low. |
| 4 | The targets of the areas total 90 %. Change them to total 100 %. Without areas: There are no areas yet. Set them up first. |
| 5 | 1 area is far off its target. Check its estimates or the target. |
| 6 | 9 work items could blow up. Split them, or ask the client about them. |
| 7 | 3 Medium or High risks have no response. Decide what to do about them. |
| 8 | There are no risks. Ask yourself what could go wrong. |
| 9 | 5 assumptions are not confirmed. Ask the client, then move the confirmed ones to Constraints. |
| 10 | 1 boundary comes from an outdated document. Check whether it still holds. |
| 11 | There are no exclusions. Write down what the price does not include. |

"Nothing is left to do." when none applies; "Some checks could not be made, because a part of the project could not be loaded." with another try when data is missing.

**Table**: "On target, 1.7 points under", "A bit off, 5.6 points under", "Far off, 12.4 points over"; "Nothing estimated"; "No work items"; "The areas are not compared with their targets, because the targets total 90 %."; "14 of 100 work items are not estimated, so
the shares can still shift."

**What could blow up**: "5 of 9", "Show all 9", "Show the first 5"; "Nothing stands out."

**Risks**: "3 High", "2 Medium", "4 Low", "2 not rated"; "404.6 MH risk reserve, 16.0 % of the estimate".

**Boundaries**: "Assumptions (5)", "Constraints (5)"; "No exclusions yet. Write down what the price does not include."

## Tests

| File | Covers |
| --- | --- |
| `summary/projectSummary.test.ts` | [Cases both sides test](../data-model.md#cases-both-sides-test), FR-016 and the numbers of FR-028 |
| `summary/todos.test.ts` | Each kind with and without its reason, order, groups, singular and plural, missing data |
| `summary/effortUnit.test.ts`, `summary/useEffortUnit.test.ts` | Rounding after the conversion; memory, blocked storage, an unknown value |
| `summary/notes.test.tsx` | Every note equals `summary-texts.md`; the limits come from the constants; a note without known numbers |
| `components/*.test.tsx` | What the stories cannot show: names, roles, links, keyboard |
| `projectSummary.test.tsx` | The page with the Test Project, empty and with 0 MH; each part loading, failed and tried again while the others stay; the switch and its memory; every link of FR-020; a cell; the folded groups; "Show all"; a change on its way; a project that is gone; someone who is not a member |
| `projectWorkItems.test.tsx`, `projectRisks.test.tsx` | The new hashes, with a collapsed area and an unknown id |
| `projectSectionMenu.test.tsx`, `app/router/breadcrumbs.test.tsx` | The new section |
