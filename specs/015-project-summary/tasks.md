---

description: "Task list for feature 015: Project Summary"
---

# Tasks: Project Summary

**Input**: Design documents from `specs/015-project-summary/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/domain.md](./contracts/domain.md),
[contracts/frontend.md](./contracts/frontend.md), [summary-texts.md](./summary-texts.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-024, FR-026, FR-032) and the constitution. Write them first and see them fail.

**Database**: Nothing changes, so there is no publish checkpoint. The OpenAPI file and `schema.d.ts` do not change either (R-02).

**Organization**: One phase per user story. The rules come first on both sides, because every part of the page reads them. User Story 7 (explanations) has priority P2: each
component gets its notes when it is built, and the phase of the story checks them all together.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to
- Paths are relative to the repository root. `F/` stands for `src/frontend/src/features/projects/`, `D/` for `src/Drozdimate.Domain/Projects/` and `DT/` for
  `src/Drozdimate.Domain.Tests/Projects/`. `R-xx` refers to [research.md](./research.md).
- "Contract" is [contracts/frontend.md](./contracts/frontend.md). It has the names, properties, addresses, stories, wording and test cases; tasks do not repeat them.
- "Cases" is the section "Cases both sides test" of [data-model.md](./data-model.md#cases-both-sides-test).

---

## Phase 1: Setup

**Purpose**: A known starting point. No packages or projects are added.

- [X] T001 Run the gates of `specs/004-project-areas/quickstart.md` section 5 on the unchanged code and note anything that already fails, so later failures can be told apart

---

## Phase 2: Foundational

**Purpose**: Both sides calculate the summary, and the browser has the shared parts the page needs. Members notice nothing, except that a link can put the focus on a heading.

### Rules on the server (FR-032)

- [X] T002 [P] Add tests for the leaves in the order of areas and tree to `DT/WorkItems/WorkBreakdownTests.cs`, then the method to `D/WorkItems/WorkBreakdown.cs` (R-03)
- [X] T003 [P] Create the types of `data-model.md` in `D/Summary/`, one file each: `ProjectSummary`, `EffortNumbers`, `FinalNumber`, `AreaSummary`, `ShareStatus`, `RiskSummary`, `RiskCase` with its kinds, `StandoutWorkItem`, `StandoutRisk`, `SummaryTodo`, `SummaryTodoKind` and `SummaryLimits` (`data-model.md`: `SummaryLimits.OnTargetPoints`, `SummaryLimits.BitOffPoints`, `SummaryLimits.WorkItemGapPercent`, `SummaryLimits.RiskEffortPercent`). Add `CalculateSummary()` of `contracts/domain.md` to `D/Project.cs`; it throws `NotImplementedException` until T008
- [X] T004 [P] Write `DT/Summary/AreaSummaryTests.cs` with the cases of `contracts/domain.md` and the table "Share status" of the Cases, and `DT/Summary/SummarySamples.cs` for the projects that several test files need (after T003)
- [X] T005 [P] Write `DT/Summary/FinalNumbersTests.cs` with the cases of `contracts/domain.md` and "Final numbers" and "Risk range" of the Cases (after T004)
- [X] T006 [P] Write `DT/Summary/StandoutTests.cs` with the five rows of FR-016, "Risks that stand out" of the Cases, the order of equal entries, a project with 0 MH and one without estimates (after T004)
- [X] T007 [P] Write `DT/Summary/SummaryTodosTests.cs` with "To-dos" of the Cases and the order of FR-012, and `DT/Summary/SummaryLoadingTests.cs`: each part that is not loaded is refused by name, and no value or version of the project changes (after T004)
- [X] T008 Implement the areas, the last three rows, the final numbers and the risks in an internal factory in `D/Summary/` and call it from `D/Project.cs` (`data-model.md`: `ProjectSummary.Areas`, `ProjectSummary.Total`, `ProjectSummary.WithoutWarranty`, `ProjectSummary.Warranty`, `ProjectSummary.WithWarranty`, `ProjectSummary.FinalWithoutWarranty`, `ProjectSummary.FinalWithWarranty`, `ProjectSummary.Risks`, `AreaSummary.Numbers`, `AreaSummary.ActualShare`, `AreaSummary.Status`, `AreaSummary.Difference`, `RiskSummary.ReserveShare`, `RiskSummary.Cases`, `RiskCase.Kind`; comparison in R-04). Say in the remarks of `D/Warranty.cs` and of `Project.Warranty` that the summary uses it. T004 and T005 pass (after T002, T004, T005)
- [X] T009 Add the entries that stand out and the to-dos to the factory in `D/Summary/` (`data-model.md`: `ProjectSummary.WorkItemsThatStandOut`, `ProjectSummary.RisksThatStandOut`, `ProjectSummary.Todos`, `StandoutWorkItem.ShareOfProject`, `StandoutRisk.ShareOfProject`, `SummaryTodo.Kind`, `SummaryTodo.Count`, `SummaryTodo.OutOf`), and refuse a project whose parts are not loaded. T006 and T007 pass (after T006, T007, T008)
- [X] T010 In `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs`, load the seeded project with work items, risks, boundaries and documents without contents, and compare `CalculateSummary()` with every number of FR-028 in MH. MD and the texts belong to the browser (after T009)

### Shared parts of the browser

All existing frontend tests pass after each of these tasks.

- [X] T011 [P] Create `F/api/loadable.ts` with `Loadable<T>` and the helper from `F/risks/useRiskLinks.ts`, and use the type for `ProjectEffort` in `F/workItems/useProjectEffort.ts` and for `LinkChoices` in `F/components/RiskDetailsPanel.tsx` (R-06)
- [X] T012 [P] Move the effect that fetches again when a work item names an unknown area from `F/pages/ProjectWorkItemsPage.tsx` to `F/hooks/useUnknownAreas.ts` (R-07)
- [X] T013 Take `F/boundaries/useBoundariesView.ts` out of `F/risks/useRiskLinks.ts`, and create `F/risks/useRisksView.ts`, both like `F/workItems/useWorkItemsView.ts`: the stored list with the changes that are still being stored (R-07; after T011)
- [X] T014 Create `F/components/ProjectGoneNotice.tsx` from the message in `F/pages/ProjectWorkItemsPage.tsx`, `F/pages/ProjectRisksPage.tsx` and `F/pages/ProjectBoundariesPage.tsx`, and use it in all three (after T012, T013)
- [X] T015 Let the headings of `F/pages/ProjectAreasPage.tsx`, `F/pages/ProjectWorkItemsPage.tsx`, `F/pages/ProjectRisksPage.tsx` and `F/pages/ProjectBoundariesPage.tsx` take the focus with `F/hooks/useFocusHeading.ts` when the state `focusHeading` is set (R-08). Areas has a ref on its heading already, so both have to share it. Test it first in `F/projectAreas.test.tsx`, `F/projectWorkItems.test.tsx`, `F/projectRisks.test.tsx` and `F/projectBoundaries.test.tsx` (after T012, T014)
- [X] T016 Create `F/components/SettingsLink.tsx` and use it for the links in `F/estimation/notes.tsx`, `F/risks/riskTexts.tsx` and `F/components/RiskDetailsPanel.tsx` (R-12; after T011)
- [X] T017 [P] Give `WorkItemTotal` in `F/workItems/workItemTotals.ts` the sums `optimistic`, `mostLikely` and `pessimistic` over the estimated leaves, for areas and project. Test them first in `F/workItems/workItemTotals.test.ts`
- [X] T018 [P] Write `F/summary/effortUnit.test.ts` and `F/summary/useEffortUnit.test.ts` with the cases of the contract, then `F/summary/effortUnit.ts` and `F/summary/useEffortUnit.ts` (table "Unit" of `data-model.md`; key and guards in R-05)
- [X] T019 Give `aboutText` in `F/risks/riskEffort.ts` and `impactAxis` in `F/risks/riskMatrix.ts` a unit with MH as the default. Test MD first in `F/risks/riskEffort.test.ts` (after T016, T018)
- [X] T020 [P] Save the six answers for the seeded Test Project (project, areas, work items, risks, boundaries, documents without their contents) from the running application as `src/frontend/src/test/testProject.json` (R-13). Start Docker Desktop if it is not running and leave it running. Use the development accounts only, and check that the file has no personal data and no tokens
- [X] T021 Write `F/summary/projectSummary.test.ts` with FR-016, the Cases, a warranty of 0 % and 100 %, a project without areas, without work items, without an estimate and with 0 MH, and all numbers of FR-028 from `src/frontend/src/test/testProject.json` (after T020)
- [X] T022 Add the four numbers of `SummaryLimits` to `F/limits.ts` (`data-model.md`: `SummaryLimits.OnTargetPoints`, `SummaryLimits.BitOffPoints`, `SummaryLimits.WorkItemGapPercent`, `SummaryLimits.RiskEffortPercent`), and implement `F/summary/projectSummary.ts` as in the section "Browser" of `data-model.md`. T021 passes (after T017, T021)
- [X] T023 Create `F/summary/useProjectSummary.ts`: it reads areas, work items, risks, boundaries and documents with the changes on their way, calculates once with `useMemo` (R-14) and returns the parts as `Loadable`, as in "States of the parts" of `data-model.md` (FR-004; after T011, T012, T013, T022)

**Checkpoint**: The seeded project gives the numbers of FR-028 on the server and in the browser.

---

## Phase 3: User Story 1 - Read the final numbers (Priority: P1) 🎯 MVP

**Goal**: "Summary" in the menu opens a page with both final numbers and the possible risk range, in MH or MD.

**Independent Test**: Open the Summary of the Test Project and compare the final numbers, their ranges and the risk range with FR-028. Set the warranty to 30 %, return
and see the number with warranty change alone.

### Components

- [X] T024 [P] [US1] Create `src/frontend/src/components/ui/SegmentedControl/` with `SegmentedControl.test.tsx` first, then `SegmentedControl.tsx`, `SegmentedControl.module.scss` and `SegmentedControl.stories.tsx`, as in the contract and R-11 (FR-005; after T001)
- [X] T025 [US1] **Checkpoint C1a**: ask with `AskUserQuestion` for the review of `src/frontend/src/components/ui/SegmentedControl/SegmentedControl.stories.tsx`, with "Approved" and "Changes needed". Name what to look at: which choice is on, hover and focus (after T024)
- [X] T026 [P] [US1] Write `F/summary/notes.test.tsx` for the three notes of "Final numbers" in `specs/015-project-summary/summary-texts.md`, compared through `src/frontend/src/test/specificationTexts.ts`: with the numbers of the Test Project, in MD, with a number of 1, and with the points that are left out. Then write these notes in `F/summary/notes.tsx` with `SettingsLink` (R-12; after T016, T018)
- [X] T027 [US1] Create `F/components/FinalNumbers.tsx` with its test, styles and stories in `F/components/FinalNumbers.test.tsx`, `F/components/FinalNumbers.module.scss` and `F/components/FinalNumbers.stories.tsx`, as in the contract. Both numbers have their (i) icon; the range, "Risks are not included." and missing estimates stand on the page itself (FR-010, FR-031; after T022, T026)
- [X] T028 [US1] **Checkpoint C1b**: ask with `AskUserQuestion` for the review of `F/components/FinalNumbers.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: how much the two numbers stand out, and the remark about missing estimates (after T027)
- [X] T029 [P] [US1] Create `F/components/RiskRange.tsx` with its test, styles and stories in `F/components/RiskRange.test.tsx`, `F/components/RiskRange.module.scss` and `F/components/RiskRange.stories.tsx`, as in the contract, with its (i) icon (FR-011; after T022, T026)
- [X] T030 [US1] **Checkpoint C1c**: ask with `AskUserQuestion` for the review of `F/components/RiskRange.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the three cases, and whether they read as separate from the final numbers (after T029)

### Page

- [X] T031 [P] [US1] Write `F/projectSummary.test.tsx` with the Test Project: both final numbers and the risk range of FR-028; the switch, its memory after opening the page again and with blocked storage; a project without areas, without work items, without an estimate and with 0 MH; work items or risks loading, failed and tried again; a change of an estimate that is still being stored; a project that is gone; someone who is not a member (FR-003 to FR-005, FR-023, SC-003, SC-009). Add "Summary" to `F/projectSectionMenu.test.tsx` and `src/frontend/src/app/router/breadcrumbs.test.tsx` (after T020)
- [X] T032 [US1] Create `F/pages/ProjectSummaryPage.tsx` and `F/pages/ProjectSummaryPage.module.scss` with the heading, the switch with "1 MD = 8 MH", both parts and `ProjectGoneNotice`, which appears when one of the three queues says that the project is gone. Add `summary` to `F/sections.ts` and `F/components/ProjectSectionMenu.tsx`, export the page from `F/index.ts`, and add the route in `src/frontend/src/app/router/routes.tsx`, whose loader starts the four reads and waits for none (contract "Addresses and breadcrumbs", R-06; FR-001, FR-002). T031 passes (after T014, T015, T023, T025, T028, T030, T031)

**Checkpoint**: A member reads the final numbers. Validate H1, H3, H4, H5, H14 and H16 of the quickstart, as far as the parts exist.

---

## Phase 4: User Story 2 - See where the effort goes (Priority: P1)

**Goal**: A table by area with five numbers, share, target and status, and the way to the final numbers.

**Independent Test**: Compare the table of the Test Project with FR-028. Change a target share so that the share total is not 100 %, and see that no area is judged.

- [X] T033 [P] [US2] Add the notes of "Estimation" in `specs/015-project-summary/summary-texts.md` to `F/summary/notes.test.tsx`, also that the limits come from the constants of `F/limits.ts`, then to `F/summary/notes.tsx` (after T022, T026)
- [X] T034 [US2] Create `F/components/AreaEffortTable.tsx` with its test, styles and stories in `F/components/AreaEffortTable.test.tsx`, `F/components/AreaEffortTable.module.scss` and `F/components/AreaEffortTable.stories.tsx`, as in the contract and R-09: roles of a table, columns from `md` and blocks below it, an (i) icon at each place of FR-029, one icon with all notes of the columns where the headings are hidden, status by color and text, the bar with its mark (R-09), the reason why no area is judged, and the remark that shares can still shift (FR-006 to FR-009, FR-022; after T022, T033)
- [X] T035 [US2] **Checkpoint C1e**: ask with `AskUserQuestion` for the review of `F/components/AreaEffortTable.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: Expected against the other numbers, the three statuses, the bars with their marks, and a block on a phone (after T034)
- [X] T036 [P] [US2] Add to `F/projectWorkItems.test.tsx`: `#area-{id}` expands a collapsed area and focuses the button in its heading, and an unknown id does nothing. Then read the hash in `F/pages/ProjectWorkItemsPage.tsx`, without the queue (R-08, FR-020; after T015)
- [X] T037 [US2] Add to `F/projectSummary.test.tsx`: the table of FR-028 in MH and MD, a share total of 90 %, the table loading and failed while the other parts stay, the link of an area, and `#estimation`, which focuses the heading. Then add the part "Estimation" with its link to Work items to `F/pages/ProjectSummaryPage.tsx` (after T032, T035, T036)

**Checkpoint**: The table proves the final numbers. Validate H2, H6, H8 (area) and H18 of the quickstart.

---

## Phase 5: User Story 3 - Know what is left to do (Priority: P2)

**Goal**: A list of what is missing or worth a check, with a link to each place.

**Independent Test**: Compare the to-dos of the Test Project with FR-028. Remove the reasons one by one and see each to-do disappear, until the list says that nothing is
left.

- [X] T038 [P] [US3] Write `F/summary/todos.test.ts` with the cases of the contract, "To-dos" of the Cases, the to-dos of FR-028 and a project without areas, then `F/summary/todos.ts` with the sentences of the contract word for word (`data-model.md`: `SummaryTodo.Kind`, `SummaryTodo.Count`, `SummaryTodo.OutOf`; after T022)
- [X] T039 [P] [US3] Add the note of "To do before you send it" in `specs/015-project-summary/summary-texts.md` to `F/summary/notes.test.tsx`, then to `F/summary/notes.tsx` (after T033)
- [X] T040 [US3] Create `F/components/TodoList.tsx` with its test, styles and stories in `F/components/TodoList.test.tsx`, `F/components/TodoList.module.scss` and `F/components/TodoList.stories.tsx`, as in the contract: two groups, one link for each to-do with the target of FR-012, "Nothing is left to do." and the sentence about checks that could not be made (after T038, T039)
- [X] T041 [US3] **Checkpoint C1d**: ask with `AskUserQuestion` for the review of `F/components/TodoList.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the two groups, and whether each sentence says what to do (after T040)
- [X] T042 [US3] Add to `F/projectSummary.test.tsx`: the to-dos of the Test Project; the link of each kind opens its place with the focus on the heading; a part that cannot be loaded, where the list never says that nothing is left (FR-012, SC-006). Then add the part to `F/pages/ProjectSummaryPage.tsx`, beside the final numbers from a container width of `md` and below the risk range else (contract; after T037, T041)

**Checkpoint**: Validate H7 of the quickstart. The to-do about work items that could blow up leads to its place after User Story 4.

---

## Phase 6: User Story 4 - Find what could blow up (Priority: P2)

**Goal**: The work items and the risks that could move the total most.

**Independent Test**: Compare both lists of the Test Project with FR-028. Then narrow every estimate and see the list of work items replaced by a sentence.

- [X] T043 [P] [US4] Add both notes of "What could blow up" in `specs/015-project-summary/summary-texts.md` to `F/summary/notes.test.tsx`, with and without a known expected effort, and the limits from the constants of `F/limits.ts`. Then add them to `F/summary/notes.tsx` (after T022, T039)
- [X] T044 [US4] Create `F/components/StandoutList.tsx` with its test, styles and stories in `F/components/StandoutList.test.tsx`, `F/components/StandoutList.module.scss` and `F/components/StandoutList.stories.tsx`, as in the contract: the numbers of FR-013 and FR-014 in each entry, five entries first, and a button for all that keeps the focus (FR-013 to FR-015; after T022, T043)
- [X] T045 [US4] **Checkpoint C1f**: ask with `AskUserQuestion` for the review of `F/components/StandoutList.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: whether an entry shows why it is listed, and "Show all" (after T044)
- [X] T046 [P] [US4] Add to `F/projectRisks.test.tsx`: `#risk-{id}` focuses the handle of the risk, and an unknown id does nothing. Then add the prefix to `F/hooks/useRevealFromHash.ts` and use it in `F/pages/ProjectRisksPage.tsx` (R-08, FR-020; after T015)
- [X] T047 [US4] Add to `F/projectSummary.test.tsx`: both lists of FR-028, "Show all 9", nothing stands out (SC-005), a list loading and failed while the other parts stay, the links to a work item in a collapsed branch and to a risk, an entry that is not stored yet, which has no link, and `#blow-up`. Then add the part "What could blow up" with its links to Work items and Risks to `F/pages/ProjectSummaryPage.tsx` (after T042, T045, T046)

**Checkpoint**: Validate H8 (work item, risk), H9 and H19 of the quickstart.

---

## Phase 7: User Story 5 - See all risks at a glance (Priority: P2)

**Goal**: The matrix with a dot for each risk, the number of risks by level, and the reserve.

**Independent Test**: Compare the matrix and the numbers of the Test Project with its risks. Open a cell with a mouse, by keyboard and by touch.

- [X] T048 [P] [US5] Add the note of the matrix and the extra point of the reserve in `specs/015-project-summary/summary-texts.md` to `F/summary/notes.test.tsx`, and check in `F/risks/riskTexts.test.tsx` that Risks shows the note without that point. Then add them to `F/summary/notes.tsx` and to `reserveNote` in `F/risks/riskTexts.tsx` (after T019, T043)
- [X] T049 [US5] Create `F/components/RiskHeatMap.tsx` with its test, styles and stories in `F/components/RiskHeatMap.test.tsx`, `F/components/RiskHeatMap.module.scss` and `F/components/RiskHeatMap.stories.tsx`, as in the contract and R-10, from `src/frontend/src/components/ui/Field/MatrixTable.tsx` and `Popover`. The number of risks with each level and not rated stands above it. Its stories check a width of 360 points and the keyboard (FR-017, FR-018; after T019, T022, T048)
- [X] T050 [US5] **Checkpoint C1g**: ask with `AskUserQuestion` for the review of `F/components/RiskHeatMap.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the dots on the colors of the levels, a cell with many risks, and an open cell (after T049)
- [X] T051 [P] [US5] Give `F/components/RiskReserveSummary.tsx` the optional unit and percentage of the contract. Test first in `F/components/RiskReserveSummary.test.tsx` that both are shown, and that Risks looks as before without them. Add the stories to `F/components/RiskReserveSummary.stories.tsx` (FR-017; after T018, T048)
- [X] T052 [US5] **Checkpoint C1i**: ask with `AskUserQuestion` for the review of `F/components/RiskReserveSummary.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the percentage beside the reserve (after T051)
- [X] T053 [US5] Add to `F/projectSummary.test.tsx`: the risk numbers of FR-028, opening a cell and following a risk, a project without risks, and the part without work items, which has no MH, reserve and percentage. Then add the part "Risks" with `RiskReserveSummary`, `RiskHeatMap` and the links to Risks and to the explanation of the scales to `F/pages/ProjectSummaryPage.tsx` (FR-017, FR-021; after T047, T050, T052)

**Checkpoint**: Validate H12 of the quickstart.

---

## Phase 8: User Story 7 - Understand where a number or a selection comes from (Priority: P2)

**Goal**: Every number, status and selection on the finished page is explained, with the numbers of the open project.

**Independent Test**: Open every (i) icon of the Summary of the Test Project with a mouse, by keyboard and by touch, and compare the notes with
[summary-texts.md](./summary-texts.md). Then recalculate one number of each part by hand, using only what the page shows.

- [X] T054 [US7] Add to `F/projectSummary.test.tsx`: an (i) icon at every place of the table in FR-029; every open note equals `specs/015-project-summary/summary-texts.md`; an open note changes with the unit, an estimate, a risk and a setting (US7-5); each setting of FR-021 is named with its value and leads to its page (FR-029 to FR-031, SC-007). Add to `F/summary/notes.test.tsx` that every text of the file belongs to a note. Fix what differs in `F/summary/notes.tsx` and `F/pages/ProjectSummaryPage.tsx` (after T053)

**Checkpoint**: Validate H10, H11 and H17 of the quickstart.

---

## Phase 9: User Story 6 - Check what the price does not include (Priority: P3)

**Goal**: All exclusions, with assumptions and constraints folded.

**Independent Test**: Compare the exclusions of the Test Project with Boundaries, unfold the assumptions and the constraints, and follow one of each.

- [X] T055 [P] [US6] Create `F/components/BoundarySummary.tsx` with its test, styles and stories in `F/components/BoundarySummary.test.tsx`, `F/components/BoundarySummary.module.scss` and `F/components/BoundarySummary.stories.tsx`, as in the contract: the text is the link, descriptions behind an (i) icon, outdated sources marked by text, and a group without entries says so (FR-019; after T013, T020)
- [X] T056 [US6] **Checkpoint C1h**: ask with `AskUserQuestion` for the review of `F/components/BoundarySummary.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: long exclusions, and the folded groups (after T055)
- [X] T057 [US6] Add to `F/projectSummary.test.tsx`: the exclusions of the Test Project in their order, unfolding both groups, following a boundary, no exclusions, the part loading and failed, and documents that cannot be loaded. Then add the part "Boundaries" with its link to `F/pages/ProjectSummaryPage.tsx` (after T054, T056)

**Checkpoint**: The page is complete. Validate H13 of the quickstart.

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T058 Go through H1 to H20 of `specs/015-project-summary/quickstart.md` in the running app and fix what differs, H15 (blocked reads) and H20 (nothing is written) included. H1, H2, H7, H8 and H11 prove SC-001, SC-002, SC-006 and SC-011 (after T057)
- [X] T059 Measure SC-008 with the large project of `specs/015-project-summary/quickstart.md` section 4 in a production build. Give `F/components/BoundarySummary.tsx` a `memo` only if switching the unit takes longer than 0.1 second (R-14; after T058)
- [X] T060 Do the rest of the manual check of `specs/015-project-summary/quickstart.md` section 4: widths and keyboard (SC-010), colors, screen reader and axe. List what an agent cannot check, such as a real screen reader and the first use (SC-004), for the developer (after T059)
- [X] T061 [P] Apply the `stop-slop` skill to the comments added in `src/` and to the documents in `specs/015-project-summary/`. The approved texts of `summary-texts.md` do not change (after T057)
- [X] T062 Run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001: no new warnings, all tests pass, and `src/Drozdimate.Server/OpenApi/Drozdimate.Server.json` and `src/frontend/src/lib/api/schema.d.ts` are unchanged (after T010, T060, T061)

---

## Dependencies & Execution Order

```text
T001 ─┬─> Server:  T002, T003 ─> T004 ─> T005, T006, T007 ─> T008 ─> T009 ─> T010
      ├─> Browser: T011 ─> T013 ─> T014 ─> T015 (T014 also after T012)
      │            T011 ─> T016, T018 ─> T019
      │            T017, T020 ─> T021 ─> T022 ─> T023 (also after T011 to T013)
      └─> T024 ─> T025 (C1a)

US1: T026 ─> T027 ─> T028 (C1b), T029 ─> T030 (C1c), T031 ──> T032
US2: T033 ─> T034 ─> T035 (C1e), T036 ──────────────────────> T037
US3: T038, T039 ─> T040 ─> T041 (C1d) ──────────────────────> T042
US4: T043 ─> T044 ─> T045 (C1f), T046 ──────────────────────> T047
US5: T048 ─> T049 ─> T050 (C1g), T051 ─> T052 (C1i) ────────> T053
US7: T054 (after US1 to US5)
US6: T055 ─> T056 (C1h) ────────────────────────────────────> T057
All ─> Phase 10
```

### User Story Dependencies

- **US1**: needs Phase 2 only. It brings the page, so the last task of every other story waits for it.
- **US2, US4, US5, US6**: their components need Phase 2 only. Each adds one part to the page, which works without the others.
- **US3**: its counts come from Phase 2. Two of its links lead to parts of US2 and US4, and do nothing until these exist.
- **US7**: its notes are written with US1 to US5. Its own task needs the finished parts; the part of US6 has no calculated number.

The tasks that add a part to the page change `F/pages/ProjectSummaryPage.tsx` and `F/projectSummary.test.tsx`, and the tasks for notes change `F/summary/notes.tsx`. They run one after the
other, in the order above.

### Parallel Opportunities

- The server (T002 to T010) beside the browser (T011 to T023): no shared files.
- T005, T006 and T007: test files of their own.
- T011, T012, T017, T018 and T020: different files.
- T024 beside all of Phase 2: the switch knows nothing of projects.
- T036 and T046 beside the components of their stories.
- T055 beside US2 to US5: it needs neither notes nor numbers.
- While a component waits for its review, the next one can be built.

## Parallel Example: Foundational

```text
Task: "T005 Tests of the final numbers and the risk range in FinalNumbersTests.cs"
Task: "T017 Sums of the three numbers in workItemTotals.ts"
Task: "T018 Unit and its memory in effortUnit.ts and useEffortUnit.ts"
```

## Parallel Example: User Story 1

```text
Task: "T027 FinalNumbers with test and stories"
Task: "T029 RiskRange with test and stories"
Task: "T031 Tests of the page in projectSummary.test.tsx"
```

## Parallel Example: User Story 2

```text
Task: "T034 AreaEffortTable with test and stories"
Task: "T036 Link to an area in Work items"
```

## Parallel Example: User Story 3

```text
Task: "T038 To-dos in todos.ts"
Task: "T039 Note of the to-dos in notes.tsx"
```

## Parallel Example: User Story 4

```text
Task: "T044 StandoutList with test and stories"
Task: "T046 Link to a risk in Risks"
```

## Parallel Example: User Story 5

```text
Task: "T049 RiskHeatMap with test and stories"
Task: "T051 RiskReserveSummary with unit and percentage"
```

User Stories 6 and 7 have no parallel tasks of their own. The component of User Story 6 can be built beside any of them.

---

## Implementation Strategy

### MVP

Phase 2 and User Story 1: a member reads both final numbers and the risk range. User Story 2 has priority P1 too and proves the numbers, so deliver both together.

### Possible stops

1. **After T023**: the rules exist on both sides, and nothing is visible.
2. **After T032**: the page with the final numbers.
3. **After T037**: also the table. Everything with priority P1 is done.
4. **After T042, T047, T053 or T057**: one part more each time.

---

## Notes

- Agents never commit unless the developer asks. The page uses a component only after its review (FR-027).
- A checkpoint uses `AskUserQuestion`, gives the story links, asks about one component and waits. If several components are ready, ask one question after the other.
- The texts of `summary-texts.md` are approved (C2). A task that needs another text asks the developer first.
- FR-025 needs no task: no way of reading data from the server is added or changed (R-02).
- Tests that need the server run against the Tests database, which stays as it is.
