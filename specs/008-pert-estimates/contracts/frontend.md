# Frontend contract: PERT Estimates

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md) | **Research**: [../research.md](../research.md)

## Routes

No new page, so no new breadcrumb.

- `/projects/$projectId/work-items`: the loader stays. The page also reads `projectQuery`, which the project's route has
  loaded, for the settings.
- `/projects/$projectId/settings`: two places can be linked, `#estimation` and `#calculation`
  ([R-14](../research.md#r-14-notes-with-links)).

## Components

Built first, with stories, and reviewed at checkpoint C2 (Principle V). Stories whose notes contain router links use the
decorator `src/storybook/withRouter.tsx` (new).

### `components/ui`

| Component | Stories | Notes |
| --- | --- | --- |
| `Collapsible` (new) | closed; open; focus; long content; long title at phone width; reduced motion; two in a row | [R-16](../research.md#r-16-collapsible-and-prose). Title, `headingLevel`, content, `defaultOpen`, `id` |
| `Prose` (new) | lists, tables, formulas, links; small size; phone width | The typography of `MarkdownView`, which uses it from now on |
| `RadioGroupField` (new) | nothing chosen; chosen; focus; disabled; error; with description; phone width | In `Field`, bound in `useAppForm` as the other fields |
| `Popover` (extended) | formatted content; with two links | Links reachable by mouse, touch and Tab |
| `SortableTree` (extended) | as a table with column headings; heading while scrolled; dragging in it | `semantics: 'list' \| 'table'` on the root, `columnHeadings` on a group ([R-12](../research.md#r-12-the-list-becomes-a-table-for-assistive-technology)), which stay visible ([R-21](../research.md#r-21-the-table-heading-stays-visible)) |
| `InlineInput` (extended) | | `inputMode` |
| `SectionLayout` (in `components/layout`, changed) | at 768, 960 and 1024 points | Left column from `lg` instead of `md` ([R-22](../research.md#r-22-the-section-menu-moves-above-the-content-below-64rem)) |

### `features/projects/components`

| Component | Stories | Notes |
| --- | --- | --- |
| `EstimateCells` (new) | leaf: empty, estimated, open, incomplete, wrong order, not saved, changed by someone else, not stored yet; branch: sums, missing, kept, both, nothing estimated, 10,000 MH and more; each at phone width, open with "Done" and "Cancel" | [R-10](../research.md#r-10-one-set-of-inputs-placed-by-css) |
| `WorkItemColumnHeadings` (new) | four columns; two columns; a note open | Name over "MH" and the (i) icon, in small type |
| `EffortSummary` (new) | area; project; missing; nothing estimated; equal ends; large numbers; phone width; note open | [R-13](../research.md#r-13-area-headings-and-the-project-total) |
| `EstimationSettingsForm` (new) | defaults; changed; invalid; saving; changed by someone else; phone width | [R-15](../research.md#r-15-the-settings-form) |
| `CalculationExplained` (new) | closed; open; phone width | `Collapsible` with the formula texts |
| `WorkItemRow` (changed) | all existing ones with estimates; **all levels at 40, 48 and 64rem with mouse and touch sizes** (name at least 80 points); **1,000 rows** (measured) | The `cells` slot becomes data ([R-17](../research.md#r-17-one-thousand-rows)). Menu item "Estimate" on leaves, wherever the row shows its menu |
| `WorkItemAreaHeading` (changed) | with a summary; collapsed; long name; phone width | "Add work item" moves next to the count |

`WorkItemTree` sets the new breakpoints of [R-11](../research.md#r-11-columns-and-widths). `RenameProjectForm` reports
changes to the page instead of guarding them itself.

## Logic without rendering

| Module | Content |
| --- | --- |
| `estimation/parseDecimal.ts` | Text to number or to the reason why not ([R-08](../research.md#r-08-typed-numbers-are-read-by-an-own-parser)) |
| `estimation/estimate.ts` | The three texts to an estimate, "remove", "incomplete" or a broken rule, with the messages |
| `estimation/effort.ts` | Effort of an estimate, totals, range, rounding and number texts ([R-06](../research.md#r-06-how-the-numbers-are-calculated)) |
| `estimation/settingsTexts.tsx`, `notes.tsx`, `sources.ts` | The texts of [settings-texts.md](../settings-texts.md), word for word, and the own copies of the sources ([R-24](../research.md#r-24-own-copies-of-the-sources)) |
| `workItems/workItemTotals.ts` | One walk over the items: sums of branches, totals of areas and the project, missing leaves |
| `workItems/pendingWorkItems.ts`, `workItemQueue.ts`, `workItemMessages.ts` | The operation `estimate`, its draft and its messages ([R-09](../research.md#r-09-estimates-in-the-save-queue)) |
| `workItems/workItemTree.ts` | `duplicateWorkItem` copies the estimate; `nextLeaf(rows, key)` finds the leaf Enter leads to |

## API layer

- `sendEstimate` in `workItemRequests.ts`, called only by `WorkItemQueue`; `useUpdateEstimationSettings`, which writes
  its answer to `projectKeys.detail(id)`.
- `WorkItem` gains `estimate` and `estimateVersion`. `Project` becomes a mapped type, because the generated types allow
  numbers as strings.
- `limits.ts` repeats `EstimationLimits`, including the defaults for "Use defaults".
- `workItemsServer.ts`, the fake server of the tests, learns estimates with the refusals of the API.

## Behaviour rules

### Entering an estimate

| Inputs | Enter | Focus leaves all three | Escape |
| --- | --- | --- | --- |
| Unchanged | Next leaf | Close | Close |
| Valid | Store, next leaf | Store and close | Old numbers, close |
| All empty, estimate stored | Remove, next leaf | Remove and close | Old numbers, close |
| All empty, nothing stored | Next leaf | Close | Close |
| One or two filled, or a broken rule | Stay, message, focus on the number it is about | Stay open, marked "Not saved", message | Old numbers, close |

- **E while typing**: the result of the three texts, or "–" while they are incomplete or break a rule. It still belongs
  to the texts when a store failed. Totals change on Enter or when focus leaves.
- **Phone**: "Done" does what leaving the inputs does, "Cancel" does what Escape does.

- **Focus**: a click opens the inputs with focus on the clicked number, its text selected. A leaf without an estimate
  always starts with O. Enter opens the next leaf on O. After the last leaf and after Escape, focus returns to the
  button of the number that had it.
- **Next leaf**: the next visible one in display order, across areas. Branches, rows hidden in collapsed parts, rows that
  are not stored yet and deleted rows are skipped.
- **Several open rows** are possible when an earlier one holds numbers that cannot be stored.
- **Messages** stand below the row, are linked to the inputs and are announced (FR-025). Successful stores and new totals
  are silent.
- **Typed text** is a draft of the queue, so the leave guard, the session hold and collapsing treat it like an open name.
- **Retry after an undo**: a restored item has new versions. A typed change that was not stored before the delete is
  therefore based on the restored item and sent as a new request. It still conflicts when the restored item has content
  the person had not seen.

### What rows and totals show

- **Leaf**: O, M and P as entered. E with one decimal, or "–" with the hidden text "not estimated". In a narrow list, where
  E is the button that opens the inputs, it says "Estimate" instead of "–".
- **Branch**: grey sums with the hidden word "Sum". Without an estimated leaf below, all four show "–". E has a mark
  for missing estimates and a dotted underline for a kept one. The note says "2 of 7 not estimated." or "Nothing
  estimated.", and "Own estimate 32 / 48 / 112 (optimistic / most likely / pessimistic). It counts again once this item has
  no children."
- **Totals** count stored estimates and those on their way. Failed, incomplete and deleted rows do not count.
- **Range**: whole numbers when E is shown as 10.0 MH or more, else one decimal. The low end is at least 0. Equal ends
  are shown too.
- **From 10,000 MH on**, sums and expected efforts have no decimals.
- **Without items**, an area shows no total and no table heading, and a project shows no total.
- **While dragging**, rows and totals stay as they were at the start.

### Settings

- Order: Name, Estimation, Delete project.
- One leave guard for both forms. Saving one keeps the typed text of the other.
- "Use defaults" is available whenever a field differs from its default.
- After saving, a message confirms it, and Work items shows the new ranges without a reload.

## Test obligations

| File | Covers |
| --- | --- |
| `parseDecimal.test.ts`, `estimate.test.ts` | Comma and point; "1,000", "1 000", "+1", "1 MH", "1.234" refused; every row of the table above |
| `effort.test.ts` | All rows of FR-018; halves; the low end at 0; equal ends; nothing estimated; 9.94, 9.96 and 10 MH; 9,999.96, 10,000 and 1,000,000 MH |
| `workItemTotals.test.ts` | Same leaves nested differently; kept, missing and deleted ones; the totals of [seed-estimates.md](../seed-estimates.md) |
| `workItemQueue.test.ts` (extended) | Consecutive changes of one estimate; rename and estimate of one item; lost answer; 409; refused branch; item deleted while typing; save as new; undo and duplicate with estimates; an ended session |
| `EstimateCells.test.tsx` | Keyboard, focus, labels, messages, sums without inputs; E while typing, incomplete and after a failure; "Done" and "Cancel"; the signs of missing and kept estimates |
| `projectWorkItems.test.tsx` (extended) | Twenty estimates by keyboard alone; totals after each kind of change; column headings by role; notes and their links; leaving with typed numbers; an area and a project without items |
| `projectSettings.test.tsx` (new) | Texts, limits and messages; "Use defaults"; conflict; one guard for two forms; collapsed formula; both hashes with focus; every source with its copy and its original |
| `Collapsible`, `Prose`, `RadioGroupField`, `Popover`, `SortableTree`, `SectionLayout` tests and stories | States, keyboard, roles; `MarkdownView` unchanged; the heading stays visible and never covers the focused row; where the menu stands at 768 and 1024 points |
| Texts | One test compares the rendered texts with `settings-texts.md`, so the two cannot drift apart. `vitest.config.ts` has to allow reading that folder |
