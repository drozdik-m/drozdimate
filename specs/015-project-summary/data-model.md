# Data Model: Project Summary

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

Nothing new is stored. The database and the HTTP API stay as they are, so there is no publish checkpoint and no `contracts/http-api.md`.

## Server: `Drozdimate.Domain/Projects/Summary`

`Project.CalculateSummary()` returns a `ProjectSummary`. It needs the work items, risks, boundaries and documents (without their contents) and throws
`InvalidOperationException` when one is not loaded. All numbers are exact and in MH.

### `ProjectSummary`

| Property | Type | Meaning |
| --- | --- | --- |
| `Areas` | list of `AreaSummary` | One for each area, in their order |
| `Total` | `EffortTotal` | As `CalculateEffort()` |
| `WithoutWarranty`, `Warranty`, `WithWarranty` | `EffortNumbers?` | The last three rows of the table; `null` when nothing is estimated |
| `FinalWithoutWarranty`, `FinalWithWarranty` | `FinalNumber?` | FR-010; `null` when nothing is estimated |
| `Risks` | `RiskSummary` | FR-011, FR-017 |
| `WorkItemsThatStandOut` | list of `StandoutWorkItem` | FR-013: all of them, in the order of FR-015 |
| `RisksThatStandOut` | list of `StandoutRisk` | FR-014: all of them, in the order of FR-015 |
| `Todos` | list of `SummaryTodo` | FR-012, in its order |

### Parts

| Type | Properties |
| --- | --- |
| `EffortNumbers` | `Min`, `MostLikely`, `Max`, `Expected`; `Average` = (Min + MostLikely + Max) / 3. `Times(factor)` multiplies all of them |
| `FinalNumber` | `Expected`, `Low`, `High` |
| `AreaSummary` | `Area`, `Total` (`EffortTotal`), `Numbers?`, `ActualShare?` in percent, `Status?`, `Difference?` in points with one decimal; positive means over |
| `ShareStatus` | `OnTarget`, `BitOff`, `FarOff` |
| `RiskSummary` | `Reserve` (`RiskReserve`), `ReserveShare?` in percent of the expected effort, `CountByLevel`, `Cases` (none without an estimate or without a risk that counts) |
| `RiskCase` | `Kind` (`NoneHappens`, `OnAverage`, `AllHappen`), `ExtraEffort`, `WithoutWarranty`, `WithWarranty` |
| `StandoutWorkItem` | `Item`, `Gap`, `Expected`, `ShareOfProject` in percent |
| `StandoutRisk` | `Risk`, `Impact`, `Expected`, `ShareOfProject` in percent |
| `SummaryTodo` | `Kind`, `Count`, `OutOf?` |
| `SummaryTodoKind` | `EstimateWorkItems`, `FillAreas`, `RateRisks`, `CompleteShares`, `CheckAreasFarOff`, `CheckWorkItems`, `RespondToRisks`, `AddRisks`, `ConfirmAssumptions`, `CheckOutdatedSources`, `AddExclusions` |

`SummaryTodo` 1 to 3 belong to "Numbers are incomplete", the others to "Worth a check". `Count` is the number the sentence names: for `CompleteShares` the share total (0 also without areas), for `AddRisks` and
`AddExclusions` 0. `OutOf` is set for kinds 1 and 3.

### `SummaryLimits`

| Constant | Value | Used by |
| --- | --- | --- |
| `OnTargetPoints` | 3 | FR-008 |
| `BitOffPoints` | 10 | FR-008 |
| `WorkItemGapPercent` | 3 | FR-013 |
| `RiskEffortPercent` | 1 | FR-014 |

Hours per man-day (8) and the five entries shown first belong to the page and exist in the browser only.

### Changed types

- `WorkBreakdown`: a method for the leaves in the order of the section ([R-03](./research.md#r-03-shape-of-the-calculation-in-the-domain)).
- `Warranty` and `Project.Warranty`: the remarks say that the summary uses it.

## Browser: `features/projects/summary`

`projectSummary.ts` has the same rules as plain functions over the lists on screen. Differences to the server:

- Each function takes only the lists it needs, because a part of the page can be missing ([below](#states-of-the-parts)).
- An entry that stands out carries its place, such as "Integrations › Billing system", and its id for the link.
- `WorkItemTotal` gains `optimistic`, `mostLikely` and `pessimistic`, the sums over the estimated leaves.

### Unit

| Value | Shown as | Conversion |
| --- | --- | --- |
| `mh` (default) | MH | none |
| `md` | MD | divided by 8, then rounded |

### States of the parts

| Part | Cannot be shown without | Also uses, and what happens without it |
| --- | --- | --- |
| Final numbers | Project, work items | Areas: only decide where the next step leads when there are no work items |
| Possible risk range | Work items, risks | |
| To-dos | | Everything. A check whose data is missing is left out, the list says that some checks could not be made, and it never says that nothing is left |
| Estimation | Areas, work items | |
| What could blow up: work items | Areas, work items | |
| What could blow up: risks | Work items, risks | |
| Risks | Risks | Work items: without them, no MH beside the headings, no reserve and no percentage. The part says so and offers another try |
| Boundaries | Boundaries | Documents: without them, an outdated source is not marked |

A part fails only when it has no data at all. When a refresh fails, the data it has stays.

### What a part says when there is nothing to show

| Situation | Final numbers | Estimation | Others |
| --- | --- | --- | --- |
| No areas | "Nothing to add up yet. Set up the areas of the project first." → Areas | "No areas yet." → Areas | Shown |
| No work items | "Nothing to add up yet. Add work items and estimate them." → Work items | Areas with "No work items", without the last three rows | Shown |
| Nothing estimated | "Nothing is estimated yet. Estimate the work items to see the final numbers." → Work items | Areas with "Nothing estimated", without the last three rows | Nothing stands out; the risk range is left out |
| 0 MH | 0.0 | No shares and no status | Nothing stands out; the reserve has no percentage |

## Cases both sides test

Besides FR-016 and FR-028:

**Share status**, target 10 %, in a project whose shares total 100 %:

| # | Actual share | Shown | Difference | Status |
| --- | --- | --- | --- | --- |
| 1 | 13.04 | 13.0 | 3.0 over | On target |
| 2 | 13.05 | 13.1 | 3.1 over | A bit off |
| 3 | 7.0 | 7.0 | 3.0 under | On target |
| 4 | 6.9 | 6.9 | 3.1 under | A bit off |
| 5 | 20.04 | 20.0 | 10.0 over | A bit off |
| 6 | 20.05 | 20.1 | 10.1 over | Far off |
| 7 | 10.0 | 10.0 | 0.0 | On target |
| 8 | 13.05, share total 90 % | 13.1 | not judged | none |

**Risks that stand out**, expected effort of the project 1000.0 MH:

| # | Rating | Own impact | Expected extra effort | Stands out |
| --- | --- | --- | --- | --- |
| 1 | Possible, Moderate | – | 12.0 | yes |
| 2 | Likely, Minor | – | 7.0 | no |
| 3 | Possible, Minor | 25 | 10.0 | yes, exactly on the limit |
| 4 | Possible, Minor | 24.99 | 9.996 | no |
| 5 | Likely, Severe | 0 | 0.0 | no |
| 6 | – | 500 | – | no |

**Final numbers**, expected effort 1000.0 MH, range 900 to 1100: warranty 0 % gives 1000.0 (900 to 1100), 20 % gives 1200.0 (1080 to 1320), 100 % gives 2000.0 (1800 to 2200).

**Risk range**, the same project with a warranty of 20 % and risks 1, 5 and 6 of the table above: 0, 12.0 and 30.0 of extra effort; with warranty 1200.0, 1212.0 and 1230.0; 1 of 3 risks does not count.

**To-dos**: each kind once where it applies and once where it does not. `RespondToRisks` counts Medium and High, but not Low. `FillAreas` leaves out an area with a target of 0 %. A project without areas gives `CompleteShares` with 0.
