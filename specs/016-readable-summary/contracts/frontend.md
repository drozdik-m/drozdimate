# Frontend contract: Readable Summary and Numbers

**Feature**: [../spec.md](../spec.md) | **Research**: [../research.md](../research.md) | **Rules**: [../data-model.md](../data-model.md)

Paths without a folder are below `src/frontend/src/features/projects`.

## Numbers: `src/lib/numbers`

| Export | Contract |
| --- | --- |
| `numberLocale` | `'en'`. Stands alone in `numberLocale.ts`, the one place of FR-002 |
| `formatNumber(value, decimals?)` | A rounded number in the number format. `decimals`: a number for exactly as many, or `{ max }` for at most as many. Without it, whole |
| `roundHalfUp(value, decimals)` | The rounding of `effort.ts`, moved here |
| `withUnit(text, unit)` | "2,529.0 MH", "20 %", with a space that does not break |
| `formatPercent(value, decimals?)` | `withUnit` of a formatted number and "%" |
| `plainNumber(value)` | Digits and a point, for input fields, CSS values, ids and heading levels |
| `parseDecimal(text, maxDecimals)` | See [Reading a typed number](../data-model.md#reading-a-typed-number) |
| `wholeNumberOf(text)` | The number for steps, previews and "unsaved changes", or `undefined` |
| `separatorsMessage(plain)` | "Type the number without separators: 1000." Used only when the field would accept that number |

`eslint/noPlainNumbers.js` enforces their use ([R-04](../research.md#r-04-finding-numbers-that-go-around-the-format)) in `src/**` without tests, stories, `src/test` and `src/storybook`. Its message names `formatNumber` and `plainNumber`.

`estimation/effort.ts`, `summary/effortUnit.ts` and `risks/riskEffort.ts` keep their functions and call `formatNumber`. New in `effortUnit.ts`: `extraEffortIn(unit, effort)` with the plus.

## Menu and default section

`projectSections` and `ProjectSectionMenu` start with `summary`. `/projects/$projectId` and an unknown section redirect to `/projects/$projectId/summary`, and the project's crumb links there (FR-031).

## Components

Built first, with stories, and reviewed one by one at checkpoint C1.

| Component | Review | Stories (each also at phone width) |
| --- | --- | --- |
| `components/ui/Field/NumberField` **changed** | C1a | Existing ones; "2,5" and "1,000" with their messages |
| `SummarySection` **new** | C1b | With and without an icon; guidance background; heading level 4; long heading; links |
| `FinalNumbers` **changed**, with `RiskRange` **changed** beside it | C1c | Complete; with the warning; one missing estimate; warranty 0 %; MD; 1,000,000 MH; no risk counts; nothing to add up; loading; each failed |
| `TodoList` **changed** | C1d | All eleven; those of the Test Project; each with 1; without areas; nothing left; some checks not made |
| `AreaEffortTable` **changed** | C1e | Test Project; with the average; share total not 100 %; all on target; every area with effort; nothing estimated; long names; 1,000,000 MH; MD; loading; failed |
| `WidestEstimates` **new** | C1f | Five of nine, then all; long names and places; nothing stands out; MD; loading; failed |
| `CostliestRisks` **new** | C1g | Test Project; seven, then all; texts of 500 characters; nothing stands out; MD; loading; failed |
| `RiskHeatMap` **changed**, with `RiskFigures` **new** beside it | C1h | Test Project; 1, 5, 6 and 500 risks in a cell; an open cell; without MH; no reserve; keyboard |
| `BoundarySummary` **changed** | C1i | Test Project; no exclusions; empty groups; outdated source; 500 characters; 500 exclusions |

Changed without a review of their own, because they are seen in the stories above: `Collapsible` (optional `count`, and then without a frame), `MatrixTable` (optional `info` and `isPale`), `Remark` (a link at its end), `PartLink` (taken out of `TodoList`), `StandoutTable` (shared by C1f and C1g).
`Collapsible` and `MatrixTable` get a story for the new property.

New in `StandoutWorkItem`: `min` and `max`, for the bar.

Removed: `StandoutList`; the properties `unit` and `share` of `RiskReserveSummary`; `description` of `SummaryBoundary`.

### Properties worth fixing

| Component | Contract |
| --- | --- |
| `NumberField` | `value: string`, `onValueChange(text: string)`. Steps from the number it reads, whole steps, within `min` and `max`; no step while the text is no number. Keys, buttons, names and look as before |
| `SummarySection` | `title`, `level?: 3 \| 4`, `id?`, `icon?`, `note?`, `links?`, `guidance?`, `children`. The icon is decoration and hidden from screen readers. The heading can take the focus from a link |
| `FinalNumbers` | `aside`: what stands beside the numbers. It puts the warning and "Risks are not included." below both. Side by side from a container width of `md`, with the same height |
| `RiskRange` | A `table` with a heading row in ink; its first heading is "If risks happen" with the (i) icon. While it loads, fails or has no cases, a box of the same size says so |
| `AreaEffortTable` | Calculates nothing. A badge and a colored bar only for "A bit off" and "Far off"; "On target" is text for screen readers (FR-016). No remark about shifting shares any more (FR-018). Holds whether the average is shown. The button says "Show average" or "Hide average" and has `aria-expanded` |
| `WidestEstimates`, `CostliestRisks` | Columns and blocks of the [data model](../data-model.md#columns-and-blocks) (FR-019, FR-020, FR-026). One button "Show all 9" and "Show the first 5", which keeps the focus |
| `RiskFigures` | The reserve with its (i) icon, its percentage and the badges by level. Beside the matrix from a container width of `md`, else below it (FR-022) |
| `RiskHeatMap` | A cell with risks is one button. The dots and the "+" are hidden from screen readers. The header looks as in the matrix that picks a rating, with the explanations of the steps where they fit. The dots stand above the level. One (i) icon beside "Likelihood" opens the note, which explains every step for narrow screens too |
| `BoundarySummary` | Exclusions unfolded at first. Folded groups are not remembered. The browser's page search still finds folded text |

## Addresses

| Address | Effect |
| --- | --- |
| `/summary#to-do`, `/summary#estimation`, `/summary#widest-estimates` | Focus on the heading of the part. `#blow-up` is gone |
| `/boundaries#assumptions` | Unfolds the group and focuses the button in its heading |

## Wording

**Headings**: Summary; Final numbers; To do before you send it; Estimation; Widest estimates; Risks; Costliest on average; Boundaries.

**Final numbers**: "14 of 100 work items are not estimated, see to-do"; "1 of 100 work items is not estimated, see to-do"; "Risks are not included."

**If risks happen**: "If risks happen", "Extra MH", "Without warranty", "With warranty"; "No risk", "On average", "Every risk". The sentence without a risk that counts stays.

**Names of (i) icons**, for screen readers: "About If risks happen", "About Widest estimates", "About Costliest on average". The others keep theirs.

**To-dos**: the table in FR-014 of the spec. The two groups keep their headings "Numbers are incomplete" and "Worth a check". The other forms are:

| # | Finding and advice | Link |
| --- | --- | --- |
| 1, one missing | **1** of 100 work items has no estimate. The price is too low without it. | Estimate it |
| 2, one area | **1** area has a target but no work items. Add its work, or set the target to 0 %. | Open Work items |
| 3, one risk | **1** of 12 risks is not rated. The risk range is too low without it. | Rate it |
| 5, several areas | **2** areas are far off their targets. Check their estimates or the targets. | Show the areas |
| 6, one item | **1** work item could blow up. Split it, or ask the client. | Show the work item |
| 7, one risk | **1** Medium or High risk has no response. Decide what to do about it. | Open Risks |
| 9, one assumption | **1** assumption is not confirmed. Ask the client, then make it a Constraint. | Open Assumptions |
| 10, one boundary | **1** boundary comes from an outdated document. Check whether it still holds. | Open Boundaries |

"of 1 work item" and "of 1 risk" where there is only one in all.

**Estimation**: "Area", "Expected MH", "Share / target", "Min MH", "Most likely MH", "Max MH", "Average MH"; "2 of 22 not estimated"; "A bit off", "Far off"; "3 areas without effort: Data migration (target 4 %), …"; "1 area without effort: …"; "Show average", "Hide average".

**Widest estimates**: "Split these work items, or ask the client about them."; "Work item", "Min to max MH", "Expected MH", "Gap MH", "Of the project".

**Risks**: "Likelihood" with "during this project", "Impact" with "extra effort if it happens", "Minor 1 %" with "25 MH"; "Risk reserve", "16.0 % of the estimate"; "Level", "Risk", "Extra effort MH", "Of the project"; "Likely 70 % × Major 252.9 MH"; "7 risks".

**Boundaries**: the name with its count, such as "Exclusions 5"; "No exclusions yet. Write down what the price does not include.", "No assumptions yet.", "No constraints yet." Explanations and the badge "Outdated source" as they are.

## Tests

| File | Covers |
| --- | --- |
| `src/lib/numbers/*.test.ts` | Every row of FR-005 in both formats, every row of FR-008 and of the reading table, rounding |
| `eslint/noPlainNumbers.test.ts` | What the rule reports and what it lets through, `ReactNode` included |
| `src/lib/numbers/czech.test.tsx` | [R-14](../research.md#r-14-testing-the-czech-format) |
| `components/ui/Field/NumberField.test.tsx` | Text in and out; steps from "2,5", "" and "12a"; browser in Czech and in English |
| `schemas.test.ts`, `estimation/estimate.test.ts` | "1,000" and "2,5" in each of the six fields: the message about separators or the usual one |
| `projectAreas.test.tsx`, `warranty` tests | "2,5" is refused and not stored; "Use default" and unsaved changes with "20" and "20 "; "1,000" is not stored as 1 |
| `summary/todos.test.ts` | Each text of FR-014, read from the spec, and the other forms of [Wording](#wording) |
| `summary/notes.test.tsx` | The changed `summary-texts.md` |
| `components/*.test.tsx` | Names, roles, links, keyboard; cells with 0, 1, 5 and 6 risks |
| `projectSummary.test.tsx` | FR-025; the link of the warning; all links; each part loading and failed; the average; the groups; no removed text left |
| `projectBoundaries.test.tsx` | `#assumptions`, with the group folded and unfolded, and while the boundaries still load |
