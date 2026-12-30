# Data Model: Project Export

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

Nothing new is stored, so there is no database publish.

## Server: `Drozdimate.Domain/Projects/Summary`

`ProjectSummary` gets one property:

| Property | Type | Meaning |
| --- | --- | --- |
| `WorkItems` | list of `WorkItemSummary` | Every work item, by area and then from top to bottom as Work items shows them |

| `WorkItemSummary` | Meaning |
| --- | --- |
| `Item` | The `ProjectWorkItem` |
| `Level` | 1 for the top level of an area, up to 8 |
| `IsBranch` | Whether it has children |
| `LeafCount`, `EstimatedLeafCount` | Of the leaves below a branch. For a leaf 1, and 1 or 0 |
| `Numbers` | `EffortNumbers?`: the estimate of a leaf, or the sums of the leaves below a branch. `null` when nothing there is estimated |

`ShareStatus`, `RiskLevel` (in `Projects/Risks`) and `SummaryTodoKind` are sent to the browser now. They change from C# enums to `StaticEnumeration`, with the same members and rules:

| Type | Names |
| --- | --- |
| `ShareStatus` | `on-target`, `bit-off`, `far-off` |
| `RiskLevel` | `low`, `medium`, `high` |
| `SummaryTodoKind` | `estimate-work-items`, `fill-areas`, `rate-risks`, `complete-shares`, `check-areas-far-off`, `check-work-items`, `respond-to-risks`, `add-risks`, `confirm-assumptions`, `check-outdated-sources`, `add-exclusions` |

An estimate that a branch kept from the time it was a leaf does not count, as everywhere else.

## The answer

`ProjectExportModel` and its parts: [HTTP contract](./contracts/http-api.md#models). Numbers are exact and in MH.

## Browser: parts

`export/exportParts.ts` holds the table of FR-004 once: id, group, name, description, parent, internal, and whether Client ticks it. The ids are also those in the address.

| Id | Parent | Internal | Client |
| --- | --- | --- | --- |
| `final-numbers` | | | ✔ |
| `warranty-split` | `final-numbers` | ✔ | |
| `if-risks-happen` | | ✔ | |
| `effort-by-area` | | ✔ | |
| `ranges-and-targets` | `effort-by-area` | ✔ | |
| `to-do` | | ✔ | |
| `work-items` | | | |
| `work-item-details` | `work-items` | ✔ | |
| `widest-estimates` | | ✔ | |
| `risk-overview` | | ✔ | |
| `risk-list` | | ✔ | |
| `boundaries` | | | ✔ |
| `boundary-details` | `boundaries` | | |
| `documents` | | | |

Developer has all of them.

## Browser: the choice

`ExportChoice` = `preset`, `ticks`, and `ownTicks`, which is missing until the member changes a tick.

| Action | `preset` | `ticks` | `ownTicks` |
| --- | --- | --- | --- |
| Start | Client | those of Client | missing |
| Choose Developer or Client | that preset | its parts | unchanged |
| Choose Custom | Custom | `ownTicks`, or unchanged while missing | unchanged |
| Change a tick | Custom | with the change; unticking a part also unticks its detail | equal to `ticks` |

A detail cannot be ticked while its part is not.

The note stands beside the choice: at most 1,000 characters. Spaces and empty lines at both ends are left out of the export, and a note that has nothing else is empty.

## When a part is empty

| Part | Empty when |
| --- | --- |
| Final number, Warranty split, Effort by area | Nothing is estimated |
| If risks happen | Nothing is estimated, or no risk counts |
| Ranges and targets | Effort by area is empty |
| To do before you send it | No to-do applies, or every other part is empty ([R-13](./research.md#r-13-when-a-part-is-empty)) |
| Work items | There are none |
| Descriptions and ranges | No work item has a description or an estimate |
| Widest estimates | None stands out |
| Risk overview, Risk list | There are no risks |
| Boundaries | There are none |
| Descriptions and sources | No boundary has a description or a source |
| Documents | None is current |

The buttons are available when at least one ticked part is not empty, or not known to be empty, and the note is not too long.

## Blocks

A section has a title, a level (2 for a part, 3 within one) and blocks:

| Kind | Content | Used by |
| --- | --- | --- |
| `paragraph` | Text | Remarks, explanations, "Risks are not included." |
| `figures` | Name, number, unit and range | Final number |
| `table` | Columns (text or number), rows (normal, total or light), cells | If risks happen, Effort by area, To do, Widest estimates, Costliest on average, risks by level |
| `tree` | Items with level, name, effort, details and description | Work items |
| `entries` | Title, facts (name and value), quote | Boundaries, Risk list |
| `matrix` | Both axes, and per cell its level and number of risks | Risk overview |
| `documents` | Name, short description, origin, last change, content | Documents |

A text is either the app's own or typed by a person. A cell can also have a tone (`low`, `medium`, `high`) with its word, or a bar. Bars repeat numbers of the same row, so the Markdown leaves them out.

## Content of the parts

Refines FR-014. Efforts in the chosen unit; "at 80 %" is the confidence of the project.

While estimates are missing, the first ticked part with content among Final number with its Warranty split, If risks happen and Effort by area ends with the `paragraph` "14 of 100 work items are not estimated."

| Part | Blocks |
| --- | --- |
| Final number | `figures`: "Expected effort", which is the number with the warranty. `paragraph`: the lines that explain the unit and the range |
| ↳ Warranty split | Replaces the above. The title is "Final numbers". `figures`: "Without warranty", "With warranty of 20 %". `paragraph`: "Risks are not included." `paragraph`: the lines that explain the unit, the range and the warranty |
| If risks happen | `table`: No risk, On average, Every risk; Extra, Without warranty, With warranty |
| Effort by area | `table`: Area, Expected; total without warranty, warranty, total with warranty. `paragraph`: the areas that are not estimated |
| ↳ Ranges and targets | More columns: Share, Target, Min, Most likely, Max. Under the name of an area how many of its work items are not estimated. The word "A bit off" or "Far off". `paragraph`: the areas without work items, with their targets. When the targets do not total 100 %, a `paragraph` says so |
| To do before you send it | A `table` for each of the two groups: number and finding, advice. The number of areas, which one text needs, comes from the list of areas |
| Work items | A section for each area with work items and its expected effort; a `tree`. "not estimated" on a leaf; on a branch "2 of 5 not estimated" |
| ↳ Descriptions and ranges | Min, most likely and max on each item with numbers; descriptions as quotes |
| Widest estimates | `table`: Work item with its place, Min, Max, Expected, Gap, Of the project |
| Risk overview | `matrix`, with the name and percentage of each step, and the effort of each impact while something is estimated; without the explanations of the steps. `paragraph`: the reserve with its percentage. `table`: the number of risks by level, with those not rated. Section "Costliest on average" with a `table`: Risk, Rating, If it happens, On average, Of the project |
| Risk list | `entries`: text; level, likelihood and impact or "Not rated"; extra effort if it happens and on average, and whether the impact was entered; response and its note; linked work item or boundary; description |
| Boundaries | A section for each group that has any, with its explanation; `entries` |
| ↳ Descriptions and sources | "Source" or "Source (outdated)", description |
| Documents | `documents` |

## States

**Copy Markdown**: ready → copying → copied, refused with the text (dialog), nothing to export or failed. Pressing again while copying does nothing.

**Report**: loading → failed with "Try again", nothing to export, or shown → preparing documents → ready. It prints once when it was opened by "Export PDF" and is ready.
