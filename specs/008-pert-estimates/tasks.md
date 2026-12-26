---

description: "Task list for feature 008: PERT Estimates"
---

# Tasks: PERT Estimates

**Input**: Design documents from `specs/008-pert-estimates/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md),
[contracts/frontend.md](./contracts/frontend.md), [settings-texts.md](./settings-texts.md),
[seed-estimates.md](./seed-estimates.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-029 to FR-032) and the constitution. Within a story, write the tests first and see
them fail.

**No data migration**: no production data exists. No task writes a migration script, a SQL default for existing rows or
code that reads old rows. Local projects are deleted before the publish (R-18).

**Organization**: Tasks are grouped by user story. The Setup phase holds the schema, the Foundational phase holds the
mapping, the read side and all reviewed components, because the constitution orders both checkpoints (C1 database publish,
C2 Storybook review) before any page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to (US1 to US6)
- Paths are relative to the repository root. `R-xx` refers to [research.md](./research.md).
- `data-model.md` is the source of every limit and constraint; tasks cite its fields instead of repeating them.

---

## Phase 1: Setup

**Purpose**: A known starting point and the published schema. No packages are added (R-01).

- [X] T001 Run the gates of `specs/004-project-areas/quickstart.md` section 5 on the unchanged code and note anything that already fails, so later failures can be told apart
- [X] T002 [P] Add the four columns and `CK_ProjectWorkItem_Estimate` to `db/DrozdimateDb/projects/ProjectWorkItem.sql` as in `data-model.md` (`ProjectWorkItem.EstimateOptimistic`, `ProjectWorkItem.EstimatePessimistic`, `ProjectWorkItem.EstimateMostLikely`, `ProjectWorkItem.EstimateConcurrencyToken`), without defaults
- [X] T003 [P] Add the four columns and their three named checks to `db/DrozdimateDb/projects/Project.sql` as in `data-model.md` (`Project.ItemCorrelation`, `Project.SpreadDivisor`, `Project.RangeConfidence`, `Project.EstimationConcurrencyToken`), without defaults
- [X] T004 **Checkpoint C1**: ask with `AskUserQuestion`: "Could you please publish the Local + Tests database?" with "I did it" and "Not now", for the project `db/DrozdimateDb/DrozdimateDb.sqlproj`. Say that all projects in both databases have to be deleted first, because the publish fails while the tables contain rows, and that creating projects fails until T015 is done. Never publish it yourself. On "Not now", continue without tests that need the columns, which from T015 on are all server tests that store or read a project, and say so in every summary (after T002, T003)
- [X] T005 [P] Prepare the frontend tests: in `src/frontend/vitest.config.ts`, allow reading `specs/008-pert-estimates`, because tests compare texts and seed numbers with the documents, and pre-bundle `@tanstack/react-router` and the Base UI parts `collapsible`, `radio` and `radio-group`, because a dependency found during a browser run fails that run. Add the story decorator `src/frontend/src/storybook/withRouter.tsx`: the notes contain router links, and no story has a router yet

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Everything the stories share. **No user story can start before this phase is done.**

### Domain

- [X] T006 [P] Write `src/Drozdimate.Domain.Tests/Projects/Estimation/ManHoursTests.cs` and `src/Drozdimate.Domain.Tests/Projects/Estimation/ThreePointEstimateTests.cs`: both sides of every limit, decimals with and without trailing zeros, 0 / 0 / 0, three equal numbers, P below O reported before M, equality
- [X] T007 [P] Write in `src/Drozdimate.Domain.Tests/Projects/Estimation/`: `ItemCorrelationTests.cs`, `SpreadDivisorTests.cs`, `RangeConfidenceTests.cs` (each allowed value with its factor, all others refused) and `EstimationSettingsTests.cs` (defaults, equality)
- [X] T008 [P] Create `src/Drozdimate.Domain/Projects/Estimation/ManHours.cs` and `src/Drozdimate.Domain/Projects/Estimation/ThreePointEstimate.cs` with the rules, codes and detail keys of `data-model.md` (`ManHours`, `ThreePointEstimate.Optimistic`, `ThreePointEstimate.Pessimistic`, `ThreePointEstimate.MostLikely`; after T006)
- [X] T009 [P] Create in `src/Drozdimate.Domain/Projects/Estimation/`: `ItemCorrelation.cs`, `SpreadDivisor.cs`, `RangeConfidence.cs` and `EstimationSettings.cs` with the rules, codes and defaults of `data-model.md` (`ItemCorrelation`, `SpreadDivisor`, `RangeConfidence`, `RangeConfidence.Factor`, `EstimationSettings.Correlation`, `EstimationSettings.SpreadDivisor`, `EstimationSettings.RangeConfidence`, `EstimationSettings.Default`; after T007)
- [X] T010 Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/EstimateWorkItemTests.cs`: stored, replaced, removed; new estimate version with the item's own version and the breakdown token unchanged; unknown item, branch (also for removing a kept estimate) and outdated version, checked in this order; a leaf again after its last child left. Add `EstimateWorkItem` to `src/Drozdimate.Domain.Tests/Projects/WorkItems/WorkBreakdownLoadingTests.cs` (after T008)
- [X] T011 Add the estimate to `src/Drozdimate.Domain/Projects/WorkItems/ProjectWorkItem.cs` with the members of `data-model.md` (`ProjectWorkItem.Estimate`, `ProjectWorkItem.EstimateConcurrencyToken`), `Estimate` to `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs` and `EstimateWorkItem` to `src/Drozdimate.Domain/Projects/Project.cs`, with the codes `WorkItemIsBranch` and `WorkItemEstimateChanged` (after T010)
- [X] T012 Add `DeletedWorkItem.Estimate` of `data-model.md` to `src/Drozdimate.Domain/Projects/WorkItems/DeletedWorkItem.cs` and carry it through `ToDeleted` and `Insert` in `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs`, which duplicate and restore share. Add `EstimateConcurrencyToken` to the exceptions of the reflection test in `src/Drozdimate.Domain.Tests/Projects/WorkItems/RemoveWorkItemTests.cs`, adjust `Copy` in `src/Drozdimate.Domain.Tests/Projects/WorkItems/RestoreWorkItemsTests.cs`, and pass `null` in `ToDeletedWorkItems` of `src/Drozdimate.Business/Projects/WorkItems/ProjectWorkItemMapping.cs` until T060 (after T011)
- [X] T013 Add `Project.EstimationSettings` and `Project.EstimationConcurrencyToken` of `data-model.md` to `src/Drozdimate.Domain/Projects/Project.cs`, set in `Project.Create`, with a case for the defaults in `src/Drozdimate.Domain.Tests/Projects/ProjectTests.cs` (after T009)

### Mapping and read side

- [X] T014 [P] Create in `src/Drozdimate.Infrastructure/Conversions/Projects/`: `ManHoursConversion.cs`, `ItemCorrelationConversion.cs`, `SpreadDivisorConversion.cs` and `RangeConfidenceConversion.cs` (after T008, T009)
- [X] T015 Map `Estimate` as an optional and `EstimationSettings` as a required complex property, and both tokens, in `src/Drozdimate.Infrastructure/Configurations/Projects/ProjectWorkItemConfiguration.cs` and `src/Drozdimate.Infrastructure/Configurations/Projects/ProjectConfiguration.cs`, as in the "EF Core mapping" section of `data-model.md` (after T011, T013, T014)
- [X] T016 Write `src/Drozdimate.Server.Tests/Projects/WorkItems/WorkItemEstimateMappingTests.cs`: an item goes from no estimate to one, to another and back to none, each read in a new context; the check refuses one or two missing numbers and a wrong order, written with SQL past the domain. **If EF Core cannot switch an optional complex property between `null` and a value, stop and ask the developer**: decision 2 of the plan depends on it (after T004, T015)
- [X] T017 [P] Create in `src/Drozdimate.Business.Api/Projects/Estimation/`: `ThreePointEstimateModel.cs`, `EstimationSettingsModel.cs` and `EstimationLimits.cs`, and extend `src/Drozdimate.Business.Api/Projects/ProjectModel.cs` and `src/Drozdimate.Business.Api/Projects/WorkItems/ProjectWorkItemModel.cs`, with the fields of `data-model.md` (`ThreePointEstimateModel.Optimistic`, `ThreePointEstimateModel.Pessimistic`, `ThreePointEstimateModel.MostLikely`; `EstimationSettingsModel.Correlation`, `EstimationSettingsModel.SpreadDivisor`, `EstimationSettingsModel.RangeConfidence`, `EstimationSettingsModel.Version`; `EstimationLimits`; `ProjectModel.Estimation`; `ProjectWorkItemModel.Estimate`, `ProjectWorkItemModel.EstimateVersion`)
- [X] T018 Let `src/Drozdimate.Server.Tests/Projects/ProjectTestData.cs` create estimated items through the domain, and extend `src/Drozdimate.Server.Tests/Projects/GetProjectTests.cs`, `src/Drozdimate.Server.Tests/Projects/CreateProjectTests.cs` and `src/Drozdimate.Server.Tests/Projects/WorkItems/GetProjectWorkItemsTests.cs` with the rows "Get and create project" and "Get items" of the test matrix in `specs/008-pert-estimates/contracts/http-api.md` (after T016, T017)
- [X] T019 Fill the new fields in `src/Drozdimate.Business/Projects/ProjectMapping.cs` and `src/Drozdimate.Business/Projects/WorkItems/ProjectWorkItemMapping.cs` (after T012, T013, T017)
- [X] T020 Build the server and run `npm run generate:api` in `src/frontend` to update `src/frontend/src/lib/api/schema.d.ts` (after T019). Repeat after every story's endpoints

### Frontend plumbing

- [X] T021 Turn `Project` into a mapped type with `toProject`, and add `estimate` and `estimateVersion` to `WorkItem` and `toWorkItems` in `src/frontend/src/features/projects/api/types.ts`. `toWorkItems` copies fields one by one, so a forgotten one is lost silently: cover both functions in a new `src/frontend/src/features/projects/api/types.test.ts`. Use `toProject` wherever an answer enters the cache: `projectQueries.ts`, `useCreateProject.ts`, `useRenameProject.ts` and `useUpdateProjectDescription.ts` in `src/frontend/src/features/projects/api/`, and `src/frontend/src/features/admin/api/useSeedTestProject.ts`. Repeat `EstimationLimits` in `src/frontend/src/features/projects/limits.ts`, give new items and copies an empty `estimateVersion` wherever `src/frontend/src/features/projects/workItems/` empties their `version` (`pendingWorkItems.ts`, `workItemQueue.ts`, `workItemTree.ts`), and complete the fixtures in `src/frontend/src/test/workItemsServer.ts` and in the tests and stories that no longer compile (after T020)
- [X] T022 [P] Create `src/frontend/src/features/projects/estimation/parseDecimal.ts` with `parseDecimal.test.ts` as in R-08: comma and point, typed decimals counted, "1,000", "1 000", "+1", "1 MH" and "1.234" refused
- [X] T023 [P] Create `src/frontend/src/features/projects/estimation/estimate.ts` with `estimate.test.ts`: three texts become an estimate, "remove", "unchanged", "incomplete" or a broken rule, each with its message and the number it is about (after T021, T022)
- [X] T024 [P] Create `src/frontend/src/features/projects/estimation/effort.ts` with `effort.test.ts`: E of an estimate, rounding with halves up, and the texts for O, M, P, sums, E and a given range, following FR-023 and R-06, including 9.94, 9.96, 10, 9,999.96, 10,000 and 1,000,000 MH (after T021)

### Shared components

- [X] T025 [P] Show the left column of `src/frontend/src/components/layout/SectionLayout/SectionLayout.module.scss` from `lg` instead of `md`, with stories and tests at 768, 960 and 1024 points (R-22, FR-040)
- [X] T026 [P] Build `src/frontend/src/components/ui/Collapsible/` (component, styles, stories, tests, index) on Base UI as in R-16 and FR-037
- [X] T027 [P] Build `src/frontend/src/components/ui/Prose/` (component, styles, stories, tests, index) from the typography of `src/frontend/src/components/ui/MarkdownView/MarkdownView.module.scss`, and use it in `src/frontend/src/components/ui/MarkdownView/MarkdownRenderer.tsx` without a visible change (R-16)
- [X] T028 [P] Let `src/frontend/src/components/ui/Popover/Popover.tsx` hold formatted content with links that Tab reaches while it stays open, with stories and tests; plain text keeps its line breaks (R-14)
- [X] T029 [P] Build `RadioGroupField.tsx` with styles, stories and tests in `src/frontend/src/components/ui/Field/`, and bind it in `src/frontend/src/lib/forms/FormFields.tsx` and `src/frontend/src/lib/forms/useAppForm.ts` (R-15)
- [X] T030 [P] Add `inputMode` to `src/frontend/src/components/ui/InlineEdit/InlineInput.tsx`, with a test
- [X] T031 Extend `src/frontend/src/components/ui/SortableTree/SortableTreeParts.tsx` and `src/frontend/src/components/ui/SortableTree/SortableTree.module.scss` with `semantics: 'list' | 'table'` (default `list`) and `columnHeadings` on a group: roles as in R-12, the heading row stays visible while its group is scrolled and never covers the focused row (R-21), full-width rows for panels and messages. Extend `src/frontend/src/components/ui/SortableTree/SortableTree.stories.tsx` with both, dragging included, as browser tests

### Feature components

- [X] T032 Replace the `cells` slot of `src/frontend/src/features/projects/components/WorkItemRow.tsx` by optional data, and create `EstimateCells.tsx` with styles in the same folder in its **closed** state only: leaf with three button-like cells, each named after its column, item and number (R-12), and E; branch with four grey sums. Add "Estimate" to the row's menu for leaves whose page handles it. Set the breakpoints and indents of R-11 in `src/frontend/src/features/projects/components/WorkItemTree.module.scss` and in the row's styles, and fit `contain-intrinsic-size` of the row to its second line below 40rem, so the page does not jump while scrolling. Extend `src/frontend/src/features/projects/components/WorkItemRow.stories.tsx` with all levels at 40, 48 and 64rem for mouse and touch, asserting a name of at least 80 points, equal column positions and room for "1000.25". Rows must stay memoized: one keystroke renders one row (R-17; after T021, T024, T031)
- [X] T033 Measure `ThousandRows` of `src/frontend/src/features/projects/components/WorkItemRow.stories.tsx` with these cells and the table roles, as in the early measurement, and add the numbers to R-17 of `specs/008-pert-estimates/research.md`. If opening exceeds 2 seconds or typing 0.1 second, stop and ask the developer about `@tanstack/react-virtual` (after T032)
- [X] T034 [P] Create `settingsTexts.tsx`, `notes.tsx` and `sources.ts` in `src/frontend/src/features/projects/estimation/` with the exact texts of `specs/008-pert-estimates/settings-texts.md`, and `texts.test.tsx`, which reads that file and compares every text, table, link title and address. The "→" lines of the notes are router links to `#estimation` and `#calculation` in Settings (R-14; after T005, T027)
- [X] T035 Add the **open** state to `src/frontend/src/features/projects/components/EstimateCells.tsx`: the three inputs as one group, the table "Entering an estimate" of `specs/008-pert-estimates/contracts/frontend.md`, E from the typed numbers, messages below the row, "Done" and "Cancel" and visible labels below 40rem (R-10), the signs and note of missing and kept estimates. Create `EstimateCells.stories.tsx` with all stories of the contract and `EstimateCells.test.tsx` (after T023, T028, T030, T032)
- [X] T036 [P] Build `src/frontend/src/features/projects/components/WorkItemColumnHeadings.tsx` with styles, stories and tests: four or two columns, "MH", the (i) icons with their notes and touch size (FR-038; after T028, T031, T034)
- [X] T037 [P] Build `src/frontend/src/features/projects/components/EffortSummary.tsx` with styles, stories and tests: area and project, missing estimates, nothing estimated, large numbers, and an optional range with equal ends, (i) icon and note with links (R-13, FR-038; after T024, T028, T034)
- [X] T038 Give `src/frontend/src/features/projects/components/WorkItemAreaHeading.tsx` an optional summary in the grid of the rows, and move "Add work item" next to the count, with styles, stories and tests (R-13; after T037)
- [X] T039 [P] Build `src/frontend/src/features/projects/components/CalculationExplained.tsx` with stories and tests from `Collapsible`, `Prose` and the formula texts (after T026, T034)
- [X] T040 [P] Build `src/frontend/src/features/projects/components/EstimationSettingsForm.tsx` with styles, stories and tests on `useAppForm`, with a Zod schema and its limits in `src/frontend/src/features/projects/schemas.ts`: three fields with description, guidance, example and sources; limits and messages; "Use defaults"; "Save"; changed by someone else. It reports unsaved changes through a prop (R-15; after T021, T022, T029, T034)
- [X] T041 **Checkpoint C2**: ask the developer with `AskUserQuestion` to review the components listed in `specs/008-pert-estimates/contracts/frontend.md` in Storybook at desktop, tablet and phone widths, name the "Visible changes to earlier features" of `specs/008-pert-estimates/plan.md`, and report the numbers of T033. Wait for approval (after T025 to T040)

**Checkpoint**: schema published, components approved, estimates and settings are read. Stories can start.

---

## Phase 3: User Story 1 - Estimate items quickly (Priority: P1) 🎯 MVP

**Goal**: Three numbers per leaf in its row, entered down the list with the keyboard, with E beside them.

**Independent Test**: In a project with ten leaves, estimate all of them using only the keyboard after the first click,
reload, and see the same numbers and the expected effort of each.

### Tests for User Story 1

- [X] T042 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/WorkItems/EstimateProjectWorkItemTests.cs` from the row "Estimate" of the test matrix, including two items at once and an estimate beside a rename of the same item
- [X] T043 [US1] Add the scenarios of User Story 1 to `src/frontend/src/features/projects/projectWorkItems.test.tsx`: twenty estimates by keyboard alone, skipping branches, hidden and unsaved rows, removing, incomplete and wrongly ordered numbers with focus, Escape, failed store with retry, outdated estimate with "Load latest", an item that got children or was deleted meanwhile, "Save as new item" with a valid and an incomplete estimate, leaving with typed numbers, a list refreshed while typing, the end of the session, column headings by role

### Implementation for User Story 1

- [X] T044 [US1] Create `src/Drozdimate.Business.Api/Projects/WorkItems/EstimateWorkItemRequest.cs` with its validator and the fields of `data-model.md` (`EstimateWorkItemRequest.Estimate`, `EstimateWorkItemRequest.Version`), add the codes of estimates to `src/Drozdimate.Business.Api/Projects/WorkItems/WorkItemErrorCodes.cs`, create `src/Drozdimate.Business/Projects/WorkItems/EstimateProjectWorkItemCommand.cs` on `ChangeWorkBreakdownAsync`, and register it in `src/Drozdimate.Business/ServiceExtensions.cs` (after T042)
- [X] T045 [US1] Add `PUT /{itemId}/estimate` to `src/Drozdimate.Server/Projects/ProjectWorkItemsController.cs` with the header and every status of `specs/008-pert-estimates/contracts/http-api.md`; add the action to `src/Drozdimate.Server.Tests/Projects/WorkItems/WorkItemActions.cs`, which the access and idempotency theories use; regenerate `src/frontend/src/lib/api/schema.d.ts` (after T044)
- [X] T046 [US1] Teach `src/frontend/src/test/workItemsServer.ts` to store estimates with their versions, the idempotency key and the refusals of the API (after T045)
- [X] T047 [P] [US1] Add `nextLeaf` to `src/frontend/src/features/projects/workItems/workItemTree.ts`, with cases in `src/frontend/src/features/projects/workItems/workItemTree.test.ts` for the end of an area, collapsed parts and rows that cannot be estimated
- [X] T048 [US1] Add the operation `estimate` and its draft to `src/frontend/src/features/projects/workItems/pendingWorkItems.ts`, `src/frontend/src/features/projects/workItems/workItemQueue.ts` and `src/frontend/src/features/projects/workItems/workItemMessages.ts`, and `sendEstimate` to `src/frontend/src/features/projects/api/workItemRequests.ts`, as in R-09, with the queue cases of `specs/008-pert-estimates/contracts/frontend.md`, except undo and duplicate (T056), in `src/frontend/src/features/projects/workItems/workItemQueue.test.ts` (after T023, T045, T046)
- [X] T049 [US1] Wire `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx`: `SortableTree` as a table with `WorkItemColumnHeadings` in areas with items, `EstimateCells` in every row, Enter leading to the next leaf, focus, messages, "Load latest" and "Save as new item". Change the list queries of `src/frontend/src/features/projects/projectWorkItems.test.tsx` to the table roles (after T041, T047, T048)

**Checkpoint**: quickstart E1 to E5 (without totals), E8 and E17 pass.

---

## Phase 4: User Story 2 - See what the work adds up to (Priority: P1)

**Goal**: Sums on branches, expected effort of areas and the project, and how many leaves are not estimated.

**Independent Test**: Estimate some leaves on several levels in two areas, add the expected efforts by hand, and compare
them with the branches, areas and project. Count the leaves without an estimate and compare that too.

### Tests for User Story 2

- [X] T050 [P] [US2] Write `src/frontend/src/features/projects/workItems/workItemTotals.test.ts`: sums of O, M, P and E, counts, the same leaves nested in different ways, kept, missing and deleted ones, areas and projects without items, unchanged sums keep their identity (R-17), and the leaves, missing leaves and expected efforts of `specs/008-pert-estimates/seed-estimates.md`
- [X] T051 [US2] Add the scenarios of User Story 2 to `src/frontend/src/features/projects/projectWorkItems.test.tsx`: totals right after Enter and again after a failed store, nothing estimated, no total without items, sums that open no input, collapsed branches and areas

### Implementation for User Story 2

- [X] T052 [US2] Create `src/frontend/src/features/projects/workItems/workItemTotals.ts`: one walk over the items on screen, counting confirmed changes that are on their way and never failed, incomplete or deleted ones (after T050)
- [X] T053 [US2] Show the sums and the sign of missing estimates on branches, `EffortSummary` in the area headings and the project's total above the areas in `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx`, without the range and its note until T070 (after T049, T052)

**Checkpoint**: quickstart E2, E5 and E10 pass, except for ranges. For E10, enter some estimates by hand.

---

## Phase 5: User Story 3 - Rearrange without losing estimates (Priority: P1)

**Goal**: Splitting, moving, duplicating, deleting and undoing keep every estimate. Moving needs no new code (R-02).

**Independent Test**: Estimate a leaf, add a child to it, delete the child, and see the original estimate. Then delete,
undo, duplicate and move an estimated branch and compare all numbers.

### Tests for User Story 3

- [X] T054 [P] [US3] Extend in `src/Drozdimate.Domain.Tests/Projects/WorkItems/`: `AddWorkItemTests.cs` (the parent's estimate is kept, same version), `MoveWorkItemTests.cs`, `DuplicateWorkItemTests.cs`, `RemoveWorkItemTests.cs` and `RestoreWorkItemsTests.cs` with estimated leaves and kept estimates; copies get new versions
- [X] T055 [P] [US3] Extend in `src/Drozdimate.Server.Tests/Projects/WorkItems/`: `AddProjectWorkItemTests.cs`, `MoveProjectWorkItemTests.cs`, `DuplicateProjectWorkItemTests.cs`, `DeleteProjectWorkItemTests.cs` and `RestoreProjectWorkItemsTests.cs` with the rows "Add", "Move", "Duplicate" and "Delete, restore" of the test matrix
- [X] T056 [P] [US3] Add estimates, kept ones included, to the cases of `src/frontend/src/features/projects/workItems/deletedWorkItems.test.ts`, to duplicating in `src/frontend/src/features/projects/workItems/workItemTree.test.ts`, and to undo and duplicate in `src/frontend/src/features/projects/workItems/workItemQueue.test.ts`
- [X] T057 [US3] Add the scenarios of User Story 3 to `src/frontend/src/features/projects/projectWorkItems.test.tsx`: first child, last child deleted and moved away, undo, a duplicate whose estimates count at once, move into another area, the note of a kept estimate, and a duplicate and an undo while typed numbers are not stored

### Implementation for User Story 3

- [X] T058 [US3] Make the domain tests of T054 pass in `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs`; T012 already copies the estimate, so expect corrections only (after T054)
- [X] T059 [US3] Add `DeletedWorkItemModel.Estimate` to `src/Drozdimate.Business.Api/Projects/WorkItems/DeletedWorkItemModel.cs` and `RestoreWorkItemRequest.Estimate` to `src/Drozdimate.Business.Api/Projects/WorkItems/RestoreWorkItemRequest.cs`, both as in `data-model.md` (after T055)
- [X] T060 [US3] Map both directions in `src/Drozdimate.Business/Projects/WorkItems/ProjectWorkItemMapping.cs`, replacing the `null` of T012, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T059)
- [X] T061 [US3] Copy the estimate, but not its version, in `duplicateWorkItem` of `src/frontend/src/features/projects/workItems/workItemTree.ts`, and carry it through delete and undo in `src/frontend/src/features/projects/workItems/workItemQueue.ts` and `src/frontend/src/test/workItemsServer.ts` (after T056, T060)
- [X] T062 [US3] Show the sign and the note of a kept estimate, alone and together with missing ones, in `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx` (after T053, T061)

**Checkpoint**: quickstart E6 and E7 pass. Stories 1 to 3 can ship together.

---

## Phase 6: User Story 4 - Know how certain a total is (Priority: P2)

**Goal**: Ranges for areas and the project, notes that explain them, and the explanation in Settings.

**Independent Test**: Enter the examples of FR-018, one after the other, and compare the ranges with the table.

### Tests for User Story 4

- [X] T063 [P] [US4] Write `src/Drozdimate.Domain.Tests/Projects/Estimation/EffortTotalTests.cs` (all rows of FR-018, nothing estimated, some missing, low end at 0, equal ends) and `src/Drozdimate.Domain.Tests/Projects/ProjectEffortTests.cs` (area and project, the same leaves nested in different ways, kept estimates, unknown area, breakdown not loaded)
- [X] T064 [P] [US4] Add all rows of FR-018 to `src/frontend/src/features/projects/estimation/effort.test.ts` and the ranges of `specs/008-pert-estimates/seed-estimates.md` to `src/frontend/src/features/projects/workItems/workItemTotals.test.ts` (after T050)
- [X] T065 [US4] Add the scenarios of User Story 4 to `src/frontend/src/features/projects/projectWorkItems.test.tsx` (ranges, the notes with the settings in use, their links, the question before leaving typed numbers), and create `src/frontend/src/features/projects/projectSettings.test.tsx` with both hashes: the right place in focus, "How it is calculated" open only for its own link

### Implementation for User Story 4

- [X] T066 [US4] Create in `src/Drozdimate.Domain/Projects/Estimation/`: `ItemEffort.cs`, `EffortRange.cs` and `EffortTotal.cs` with the content of `data-model.md` (`ItemEffort.Expected`, `ItemEffort.Uncertainty`; `EffortRange.Expected`, `EffortRange.Uncertainty`, `EffortRange.Low`, `EffortRange.High`; `EffortTotal.LeafCount`, `EffortTotal.EstimatedLeafCount`, `EffortTotal.Effort`), and `ToEffort` in `src/Drozdimate.Domain/Projects/Estimation/ThreePointEstimate.cs` (after T063)
- [X] T067 [US4] Add `LeavesOf` to `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs` with one pass over the items, and `CalculateEffort` and `CalculateAreaEffort` to `src/Drozdimate.Domain/Projects/Project.cs` (after T066)
- [X] T068 [US4] Add uncertainty and range to `src/frontend/src/features/projects/estimation/effort.ts` and to the area and project totals of `src/frontend/src/features/projects/workItems/workItemTotals.ts`; they take E and uncertainty of a leaf only, never O, P or M (FR-026; after T052, T064)
- [X] T069 [US4] Add the "Estimation" part between "Name" and "Delete project" to `src/frontend/src/features/projects/pages/ProjectSettingsPage.tsx` with `CalculationExplained`, "Further reading" and the places `#estimation` and `#calculation`: read the hash once, open, scroll and move focus (R-14; after T041, T065)
- [X] T070 [US4] Show ranges, the confidence and the notes of totals in `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx` with the settings from `projectQuery` (after T053, T068, T069)

**Checkpoint**: quickstart E2 (with range) and E11 pass. Extend the seed next (T083, T084): E9 and E12 use it.

---

## Phase 7: User Story 5 - Tune the calculation in Settings (Priority: P2)

**Goal**: Three settings per project with descriptions, guidance, examples and sources.

**Independent Test**: Change each setting on its own, save, and see the ranges change as FR-018 describes while every
expected effort stays the same. Another project is not affected.

### Tests for User Story 5

- [X] T071 [P] [US5] Write `src/Drozdimate.Domain.Tests/Projects/ProjectEstimationSettingsTests.cs`: stored, new settings version with the project's own version and every estimate unchanged, outdated version, saved after a rename
- [X] T072 [P] [US5] Write `src/Drozdimate.Server.Tests/Projects/UpdateEstimationSettingsTests.cs` from the row "Settings" of the test matrix, including a save beside a rename, another project that stays as it was, and a missing `X-CSRF` header
- [X] T073 [US5] Add the scenarios of User Story 5 to `src/frontend/src/features/projects/projectSettings.test.tsx`: defaults, limits and messages, comma and point, "Use defaults" without storing, message after saving, conflict with "Load latest", one question for two changed forms, saving one form keeps the other, sources in a new tab, typed values kept while the formula is opened, new ranges and the same expected efforts in Work items without a reload

### Implementation for User Story 5

- [X] T074 [US5] Add `UpdateEstimationSettings` to `src/Drozdimate.Domain/Projects/Project.cs` with the code `EstimationSettingsChanged` (after T071)
- [X] T075 [US5] Create `UpdateEstimationSettingsRequest.cs` with its validator and `EstimationErrorCodes.cs` in `src/Drozdimate.Business.Api/Projects/Estimation/` with the fields of `data-model.md` (`UpdateEstimationSettingsRequest.Correlation`, `UpdateEstimationSettingsRequest.SpreadDivisor`, `UpdateEstimationSettingsRequest.RangeConfidence`, `UpdateEstimationSettingsRequest.Version`), the repeated save of R-04 in `src/Drozdimate.Business/Projects/ProjectLoading.cs`, and `src/Drozdimate.Business/Projects/UpdateProjectEstimationSettingsCommand.cs`, registered in `src/Drozdimate.Business/ServiceExtensions.cs` (after T072, T074)
- [X] T076 [US5] Add `PUT /{id}/estimation-settings` to `src/Drozdimate.Server/Projects/ProjectsController.cs` with every status of `specs/008-pert-estimates/contracts/http-api.md`; add it to `src/Drozdimate.Server.Tests/Projects/ProjectsAccessTests.cs` and `src/Drozdimate.Server.Tests/Projects/ProjectOutsiderTests.cs`; regenerate `src/frontend/src/lib/api/schema.d.ts` (after T075)
- [X] T077 [US5] Create `src/frontend/src/features/projects/api/useUpdateEstimationSettings.ts`, which writes its answer to `projectKeys.detail(id)` through `toProject`, and export it in `src/frontend/src/features/projects/api/index.ts` (after T076)
- [X] T078 [US5] Let `src/frontend/src/features/projects/components/RenameProjectForm.tsx` report unsaved changes instead of guarding them, and give `src/frontend/src/features/projects/pages/ProjectSettingsPage.tsx` one guard and dialog for both forms. The settings tests in `src/frontend/src/features/projects/projects.test.tsx` must stay green (after T069, T073)
- [X] T079 [US5] Add `EstimationSettingsForm` to the "Estimation" part of `src/frontend/src/features/projects/pages/ProjectSettingsPage.tsx` below the introduction, with saving, its message, field errors of the server and "Load latest" (after T077, T078)

**Checkpoint**: quickstart E12 (with the seed of T084), E13 and E14 pass. E15 needs a person (T088).

---

## Phase 8: User Story 6 - Estimate on a phone (Priority: P3)

**Goal**: Read totals and correct an estimate at 360 points.

**Independent Test**: At a width of 360 points, read the totals, open an estimate on level 8, change it, and check that
the page never scrolls sideways.

### Tests for User Story 6

- [X] T080 [P] [US6] Add browser tests at 20.5rem to `src/frontend/src/features/projects/components/WorkItemRow.stories.tsx`: name and E in every row, two column headings, opening through E and through the menu, "Done" stores, "Cancel" does not store first (R-10), decimal keyboard requested, name of at least 80 points on level 8, no sideways overflow
- [X] T081 [US6] Add "Estimate" in the row's menu, "Done" and "Cancel" to `src/frontend/src/features/projects/projectWorkItems.test.tsx`

### Implementation for User Story 6

- [X] T082 [US6] Wire "Estimate" of the row's menu, the tap on E and focus after closing in `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx`; the row was reviewed with both at C2 (after T049, T080, T081)

**Checkpoint**: quickstart E16 passes.

---

## Phase 9: Sample Data, Polish & Cross-Cutting Concerns

- [X] T083 Extend `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs` with every situation of FR-028, the default settings, and the totals of `specs/008-pert-estimates/seed-estimates.md` through `CalculateEffort` and `CalculateAreaEffort` (after T067)
- [X] T084 Add an optional estimate to `src/Drozdimate.Business/Seeds/SeedItem.cs`, store it before the children in `src/Drozdimate.Business/Seeds/TestProject/TestProjectSeed.cs` (R-19), and fill `src/Drozdimate.Business/Seeds/TestProject/TestProjectContent.cs` with the exact numbers of `specs/008-pert-estimates/seed-estimates.md`. Link that file from `specs/006-admin-seeds/seed-content.md` (after T083)
- [X] T085 [P] Check every announcement of FR-025, every accessible name and the contrast of branch sums (FR-034) across the stories, and fill gaps in `src/frontend/src/features/projects/projectWorkItems.test.tsx` and `src/frontend/src/storybook/foundations/contrastPairs.ts`
- [X] T086 Measure SC-003 and SC-004 on the real page with a local project of 1,000 items, 800 of them estimated leaves, created through the API, under the conditions of the spec, count the visible rows at 1,920 by 1,080 points, and add the numbers to R-17 of `specs/008-pert-estimates/research.md` (after T070)
- [X] T087 Run the gates of `specs/008-pert-estimates/quickstart.md` section 5 (after all stories)
- [X] T088 Run E1 to E17 and the manual checks of `specs/008-pert-estimates/quickstart.md`. List those that need a person for the developer instead of marking them as passed: opening the sources S2, S4 and S5 (SC-011), a screen reader, a touch device, the 3-minute entry of SC-001 (after T084, T087)
- [X] T089 [P] Align the documents in `specs/008-pert-estimates/` with what was built, including the results for R-11, R-17 and the optional complex property

---

## Phase 10: Changes after the first review (2026-12-26)

- [X] T090 Change the order of the three numbers to optimistic, most likely, pessimistic in the domain, contracts, seed, `src/frontend/src/features/projects/`, all tests and the documents (R-23). Regenerate `src/frontend/src/lib/api/schema.d.ts`. No database change
- [X] T091 Add the copies of S1 to S3 with their origin and rights to `src/frontend/src/assets/sources/`, and let `src/frontend/src/features/projects/components/SourceList.tsx` link the copy and "Original" (R-24, FR-033), with `SourceList.test.tsx`
- [X] T092 Explain the spread divisor with its formula in its setting and in "How it is calculated", first in `specs/008-pert-estimates/settings-texts.md`, then in `src/frontend/src/features/projects/estimation/settingsTexts.tsx` (FR-036)
- [X] T093 Run the gates of `specs/008-pert-estimates/quickstart.md` section 5 again (after T090, T091, T092)

---

## Dependencies & Execution Order

- **Phase 1** can start at once. Ask C1 (T004) as early as possible: domain work and shared components go on meanwhile.
- **Phase 2** blocks all stories.
- **The published schema** is needed by T016, T018, T042, T045, T055, T072, T076 and T083, by the real page in T086 and
  T088, and by the gates in T087. From T015 on, every other server test that stores or reads a project needs it too. All
  other work goes on without it.
- **Two proofs come first in their layer**: T016 (optional complex property) and T033 (1,000 rows). Both can lead to a
  question for the developer.
- **Stories**, by what they build on:

```text
Foundational ──> US1 ──┬──> US2 ──┬──> US3
                       │          └──> US4 ──> US5
                       └──> US6
```

- US3 needs US2 only for the page (T062 shows the kept estimate beside the sums). Its server part can start after T044,
  which adds the error codes of estimates.
- US5 puts its form into the "Estimation" part that US4 creates. Its server part (T071, T072, T074 to T077) needs
  Phase 2 only.
- US6 needs US1 only. Its components are reviewed at C2.
- **Within a story**: tests, domain, commands, endpoint and generated types, operations, page.
- **Shared files** that keep stories from being worked on at the same time without merges: `Project.cs`,
  `WorkBreakdown.cs`, `ProjectWorkItemMapping.cs`, `ServiceExtensions.cs`, `schema.d.ts`, `workItemTree.ts`,
  `workItemQueue.ts`, `workItemTotals.ts`, `ProjectWorkItemsPage.tsx`, `ProjectSettingsPage.tsx`,
  `projectWorkItems.test.tsx`.

## Parallel Examples

```text
Phase 1:                      T002, T003, T005
Phase 2, domain:              T006 beside T007; then T008 beside T009
Phase 2, server:              T014 beside T017
Phase 2, frontend logic:      T022; then T023, T024
Phase 2, shared components:   T025, T026, T027, T028, T029, T030 (while waiting for C1)
Phase 2, feature components:  T036, T037; T039, T040
US1:                          T042 beside T047
US2:                          T050 beside US3's T054, T055
US3 tests:                    T054, T055, T056
US4 tests:                    T063, T064
US5 tests:                    T071, T072
US6:                          T080 beside US4 or US5
```

## Implementation Strategy

1. **MVP**: Phases 1 to 3. Members can estimate every leaf and see its expected effort. It is a checkpoint to validate
   rather than something to ship: undo would bring items back without their estimates until US3 is done.
2. **First useful release**: add US2 and US3. This is the complete P1 scope: estimates that add up and survive every
   change of the tree. If it ships before US4, include T069, because the note of "Expected" links to that explanation.
3. **Then** US4 and US5 in this order, shipped together, because the notes of totals link to the settings. US6 at any time
   after US1.
4. **Sample data and polish** after the last story that ships. The seed (T083, T084) follows US4 at once,
   because later manual checks use it.

## Notes

- Commit only when the developer asks.
- Ask with `AskUserQuestion` before any decision the documents do not cover (constitution, Principle VII).
- A task is done when its tests pass, or when the summary says which could not run because C1 was answered "Not now".
