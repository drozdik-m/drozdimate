# Frontend contract: Project Risks

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md) | **Research**: [../research.md](../research.md)

## Routes

| Address | Page | Breadcrumb (icon, text) | Parent |
| --- | --- | --- | --- |
| `/projects/$projectId/risks` | `ProjectRisksPage` | lucide `ShieldAlert`, "Risks" | The project |

`projectSections` gains `risks`; the menu shows it between "Work items" and "Settings". The loader fetches the risks only. Pending text: "Loading the risks…".
The pages of work items and boundaries react to `#item-{id}` and `#boundary-{id}` ([R-14](../research.md#r-14-names-of-linked-entries-and-following-a-link)).

## Components

Built first, with stories, and reviewed at checkpoint C2 (Principle V). Reused unchanged: `InlineEdit`, `InlineInput`, `Popover`, `Tooltip`, `Menu`,
`Toast`, `SortableTree`, `EmptyState`, `LoadingState`, `InlineError`, `SectionBoundary`, `UndoDeleteMenu`, `EffortSummary`.

### `components/ui`

| Component | Change | Stories |
| --- | --- | --- |
| `MatrixField`, `MatrixTable` | **New** ([R-12](../research.md#r-12-the-matrix)): the input, and its grid with axis titles, headings and colors | nothing picked; picked; with numbers; keyboard; disabled; phone width with (i) open; long explanations; for reading only |
| `ComboboxField` | **New** ([R-13](../research.md#r-13-choosing-a-work-item-or-a-boundary)). Bound as `FormComboboxField` in `lib/forms` | closed; open; filtered; no match; groups; second line; 1,000 options; long names; chosen; error; phone |
| `SelectField` | **Changed**: options can have an explanation, a second line in the open list ([R-17](../research.md#r-17-the-details-panel)) | With explanations, also at phone width; existing stories unchanged |
| `Badge` | Tones `low`, `medium`, `high`, with the colors of the matrix | One story with all tones |

### `features/projects/components`

| Component | Stories | Notes |
| --- | --- | --- |
| `TextRow`, `NewTextRow` | Covered by both kinds of rows | From `BoundaryRow` and `NewBoundaryRow` ([R-10](../research.md#r-10-a-shared-base-for-lists-of-texts)) |
| `RiskRows` | Covered by the rows | The list around the rows, which sets their sizes |
| `RiskRow` | only a text; every value; not rated; effort not known; long number; links with unknown names; saving; not saved; changed or deleted by someone else; 500 characters at phone width; touch; **500 rows** (measured) | Memoised. [R-16](../research.md#r-16-row-layout) |
| `NewRiskRow` | empty; typed; too long | Placeholder "Because of …, … may happen, which means …" |
| `RiskDetailsPanel` | empty; filled; own impact with and without a rating; nothing estimated; over the limits; lists loading, failed and empty; conflict; phone width | [R-17](../research.md#r-17-the-details-panel) |
| `RiskReserveSummary` | all rated; some not rated; nothing estimated; no work items; no risk counts; loading; failed; phone width | Beside `EffortSummary` of the project, which is left out without work items, because it needs at least one |
| `DescriptionEditor` | Existing panels | Label as a parameter |
| `RisksExplained` | with and without an expected effort; phone width | The "Risks" part of Settings ([R-20](../research.md#r-20-the-explanation-in-settings)) |
| `DeleteProjectAreaDialog` | **Changed**: no risks; 1; several; count loading; count failed | "2 risks will lose their link to a work item." With none it says nothing. While the number is unknown, deleting is disabled; when it cannot be loaded, "Try again", as for documents |

`ProjectRisksPage` (no story) wires queries, queue, details and focus. `ProjectSettingsPage` shows `RisksExplained` and accepts `#risks`.

## Logic without rendering

| Module | Content |
| --- | --- |
| `textList/` | [R-10](../research.md#r-10-a-shared-base-for-lists-of-texts): `textListQueue.ts`, `textList.ts`, `pendingTexts.ts`, `pastedLines.ts`, `shortText.ts`, `draggableGroup.ts`, `useTextListPage.ts` |
| `changes/changeQueue.ts` | `currentIdOf` for undos in other lists, `linkedFrom` to fetch the risks again, `show` for an entry in the address ([R-11](../research.md#r-11-ids-that-change-in-another-list)) |
| `risks/riskScales.ts` | Names, shares, explanations and the matrix of levels (FR-008 to FR-010, FR-018) |
| `risks/riskMatrix.ts` | The scales and levels as `MatrixField` and `MatrixTable` need them |
| `risks/riskEffort.ts` | Impact and expected extra effort of a risk; reserve with the numbers of risks that do not count (FR-013, FR-014) |
| `risks/riskQueue.ts`, `risks/pendingRisks.ts` | `RiskQueue`: `rate`, `setImpactMh`, `respond`, `noteResponse`, `linkWorkItem`, `linkBoundary`, on top of `TextListQueue` |
| `risks/riskLinks.ts` | Options for choosing, with area and parents; number of risks linked to the items of an area |
| `risks/useRiskLinks.ts` | Names of linked entries and the lists to choose from, with changes on their way; fetches the lists again, once, for an unknown id |
| `hooks/useRevealFromHash.ts` | Shows the entry named by the address, once |
| `risks/riskTexts.tsx` | Texts of the "Risks" part of Settings and of the note beside the reserve |
| `risks/riskMessages.ts` | Texts of messages and announcements |
| `risks/RisksProvider.tsx`, `risksContext.ts` | Own the queue of the visit; connect the three queues |
| `workItems/useWorkItemsView.ts` | Work items with changes on their way, for other sections |
| `workItems/useProjectEffort.ts` | Expected effort of the project with changes on their way ([R-15](../research.md#r-15-the-section)) |
| `hooks/useTypedText.ts` | One typed text that is stored when left, for `DescriptionEditor` and the own impact |
| `hooks/useRevealFromHash.ts` | Shows the entry named by the address |

## API layer

`projectKeys.risks(id)` under the project's key; `projectRisksQuery(id)`; `riskRequests.ts` with one function per change, called only by the queue. `limits.ts` repeats
`ProjectRiskLimits`; `schemas.ts` gains text, description, note and own impact. Deleting or restoring a work item or boundary, and deleting an area, invalidate the risks.

## Behaviour rules

Adding, pasting, focus, announcements, repeated clicks, conflicts, lost answers, undo, leaving and the end of a session are as for boundaries
([feature 010](../../010-project-boundaries/contracts/frontend.md#behaviour-rules), [feature 011](../../011-duplicate-boundary/contracts/frontend.md)). In addition:

- **Choices** (rating, response, links) are stored at once. Two quick choices of the same kind that have not been sent yet become one request. A refused one goes back
  with a message.
- **Typed values** (text, description, note, own impact) are stored when left. A refused one stays with its reason, and the details open again if they were closed.
- **Own impact**: empty removes it. Enter stores and keeps the focus; Escape restores the stored number.
- **Screen readers** hear a picked cell from the state of its button. The changed reserve is not announced, as totals are not (feature 008, FR-025).
- **Numbers**: `expectedText` for expected extra effort and reserve. "about 253 MH" in the matrix is a whole number from 10 MH on, and has one decimal below.
- **Row deleted by someone else**: "Save as new risk" adds the text at the end, then every other value the row last showed, each as a change of its own.

## Texts

| Place | Text |
| --- | --- |
| Under the heading | "What may happen during the project and would cost extra effort." |
| Empty list | "No risks yet. A risk is something that may or may not happen. Ask yourself: the project went badly, so what was the reason?" |
| Titles of the axes | "Likelihood", then "during this project", and "Impact", then "extra effort if it happens". The names are dark labels, so they stand out from the headings |
| Under the matrix | "Practically certain? Then it is not a risk. Add it to Work items." and "How risks are rated". "Work items" and the second text are links |
| Matrix, nothing estimated | "The impact is a share of the project's expected effort. Estimate some work items to see it in MH." |
| Own impact | Label "Impact in MH, if you know it". Description "Optional. Picking a cell is usually the better guess." |
| Response | "Lower the rating once this has worked. If it takes effort, add it as a work item too." |
| Reserve | "404.6 MH risk reserve", then "2 of 11 not rated" and "3 without an impact in MH, because nothing is estimated" where they apply |
| No risk counts | "No risk reserve yet. Rate a risk to see it." When risks are rated but nothing is estimated: "No risk reserve yet. Estimate some work items, or enter an impact in MH." |
| Undo without links | "Its work item no longer exists.", "Its boundary no longer exists." or "Its work item and boundary no longer exist." |
| Seed card and dialog | "… with documents, boundaries, areas, over 100 work items and risks …" |

The note behind the (i) of the reserve and the "Risks" part of Settings: [risk-texts.md](../risk-texts.md).

## Test obligations

| File | Covers |
| --- | --- |
| Tests of boundaries and work items | **Unchanged** after the extraction, apart from paths |
| `riskScales.test.ts`, `riskEffort.test.ts` | Every cell of FR-010, every row of FR-015, the reserve of 107.5 MH and that of the seed; wording of FR-008, FR-009 and FR-018; levels against the limits of 1 % and 3 % |
| `riskTexts.test.tsx` | Settings and the note against [risk-texts.md](../risk-texts.md) |
| `riskQueue.test.ts` | Each kind of change; choices that merge; a choice during an edit; refused, lost and late answers; restore without links; renewed ids in both directions; a risk and its linked entry deleted and restored in all four orders |
| `riskLinks.test.ts` | Paths of nested items, unknown ids, items of an area on every level |
| `projectRisks.test.tsx` (MSW, `test/risksServer.ts`) | The flows of FR-027, focus after each operation, nothing estimated, lists that cannot be loaded, leave guard, project gone, ended session |
| `projectWorkItems.test.tsx`, `projectBoundaries.test.tsx`, `projectAreas.test.tsx` (extended) | Undo sends the links; an entry from the address; the number of risks in the dialog |
| `MatrixField`, `ComboboxField`, `SelectField`, `RiskRow`, `RiskDetailsPanel`, `RiskReserveSummary`, `RisksExplained`, `DeleteProjectAreaDialog` tests | Their states; matrix by mouse and by every key |
| Tests of the settings page (extended) | The "Risks" part, and its address |
| `projectSectionMenu.test.tsx`, `breadcrumbs.test.tsx`, `SeedCard` tests (extended) | Order of the menu, breadcrumbs, text |
