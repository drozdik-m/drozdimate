---

description: "Task list for feature 016: Readable Summary and Numbers"
---

# Tasks: Readable Summary and Numbers

**Input**: Design documents from `specs/016-readable-summary/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/frontend.md](./contracts/frontend.md), [contracts/constitution-amendment.md](./contracts/constitution-amendment.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-028) and the constitution. Write them first and see them fail.

**Database**: Nothing changes, so there is no publish checkpoint. No packages are added, and the OpenAPI file and `schema.d.ts` do not change.

**Organization**: One phase per user story, in the order of the plan. User Story 6 comes right after User Story 1, because separators on the page invite people to type them. User Story 5 has the lowest priority and comes last.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to
- Paths are relative to the repository root. `S/` stands for `src/frontend/src/`, `F/` for `src/frontend/src/features/projects/`, `D/` for `src/Drozdimate.Domain/Projects/` and `DT/` for
  `src/Drozdimate.Domain.Tests/Projects/`. `R-xx` refers to [research.md](./research.md).
- "Contract" is [contracts/frontend.md](./contracts/frontend.md). It has the exports, properties, stories, wording and test cases; tasks do not repeat them.
- "Texts" is [summary-texts.md](../015-project-summary/summary-texts.md). A test compares it with the page, so it changes in the same task as the notes.

---

## Phase 1: Setup

**Purpose**: A known starting point.

- [X] T001 Run the gates of `specs/004-project-areas/quickstart.md` section 5 on the unchanged code. Note what already fails and how long `npm run lint` takes. Measure the opening and the unit switch of the Summary, and Work items, with the large project of `specs/016-readable-summary/quickstart.md` section 4 in a production build, for SC-009

---

## Phase 2: Foundational

**Purpose**: The one place for the number format. Members notice nothing.

- [X] T002 Write `S/lib/numbers/formatNumber.test.ts` first: the numbers of FR-005 in English and Czech, a fixed and a largest number of decimals, `roundHalfUp` with 1.45, `withUnit` and `plainNumber`. Then create `S/lib/numbers/numberLocale.ts`, `S/lib/numbers/formatNumber.ts` and `S/lib/numbers/index.ts` as in the contract (R-01 to R-03, R-16)

**Checkpoint**: Every story can start.

---

## Phase 3: User Story 1 - Read large numbers without counting digits (Priority: P1) 🎯 MVP

**Goal**: Every number of 1,000 or more has separators, on all pages.

**Independent Test**: Open Work items, Risks, Settings and the Summary of the Test Project, and compare the numbers with FR-005 and FR-025. Run the same checks with the Czech number format.

### Efforts

- [X] T003 [US1] Change the expected numbers in `F/estimation/effort.test.ts`, `F/summary/effortUnit.test.ts` and `F/risks/riskEffort.test.ts`: every row of FR-005, both sides of 10,000, ranges, and "about 1,250 MH" (after T002)
- [X] T004 [US1] Let `F/estimation/effort.ts`, `F/summary/effortUnit.ts` and `F/risks/riskEffort.ts` round with `roundHalfUp` and show numbers with `formatNumber` and `withUnit`; the table "Showing a number" of `data-model.md` has the decimals. In the same task, bring the numbers in `specs/015-project-summary/summary-texts.md` and all tests in `F/` that show an effort to the new format. All unit tests pass (FR-004, R-02; after T003)

### The rule that finds forgotten numbers

- [X] T005 [P] [US1] Write `src/frontend/eslint/noPlainNumbers.test.ts` first, with files to check in `src/frontend/eslint/fixtures/`: each case of R-04, `number | string`, `String(id)` with such a type, `ReactNode`, and `src/lib/numbers` itself. Then write `src/frontend/eslint/noPlainNumbers.js`. Include the test in `src/frontend/vitest.config.ts`, and keep the fixtures out of the normal lint run in `src/frontend/eslint.config.js`. Use the ESLint and `typescript-eslint` that are installed (after T002)

### All other places

Each task clears its files of findings. List them with the rule of T005 turned on for the run only. Numbers for readers use `formatNumber`; heading levels, CSS values, ids and input fields use `plainNumber`. Tests and stories of these files change with them.

- [X] T006 [P] [US1] Shared components: `S/components/ui/` (`Card`, `Collapsible`, `EmptyState`, `Field`, `MarkdownView`, `SortableList`, `SortableTree`), `S/components/layout/SectionLayout/useRoomBelow.ts`, `S/lib/api/errors.ts` and `S/features/admin/pages/AdminPage.tsx`, whose number of users can come as a string (after T005)
- [X] T007 [P] [US1] Messages and limits: `F/schemas.ts`, `F/estimation/estimate.ts`, `F/boundaries/boundaryMessages.ts`, `F/risks/riskMessages.ts`, `F/workItems/workItemMessages.ts`, `F/workItems/deletedWorkItems.ts`, `F/textList/textListQueue.ts` and `F/components/toSaveProblem.ts`. Take "10,000" in `riskImpactMhRangeMessage` from its constant, which the rule cannot see (after T004, T005)
- [X] T008 [P] [US1] Work items and estimation: `F/components/EstimateCells.tsx`, whose cells keep numbers without separators (FR-007), `F/components/EffortSummary.tsx`, `F/components/WorkItemAreaHeading.tsx`, `F/components/WorkItemRow.tsx`, `F/components/EstimationSettingsForm.tsx`, `F/components/WarrantyForm.tsx`, `F/components/SourceList.tsx` and `F/estimation/notes.tsx`. Fixed numbers in explanations stay (FR-001; after T004, T005)
- [X] T009 [P] [US1] Projects, areas, documents and lists: `F/components/AreaShareTotal.tsx`, `F/components/AreaTemplatePicker.tsx`, `F/components/BoundaryGroupHeading.tsx`, `F/components/CopyContextButton.tsx`, `F/components/CreateProjectDialog.tsx`, `F/components/RenameProjectForm.tsx`, `F/components/DeleteProjectAreaDialog.tsx`, `F/components/DeleteProjectDocumentDialog.tsx`, `F/components/ProjectDocumentForm.tsx`, `F/components/NewTextRow.tsx`, `F/components/TextRow.tsx`, `F/components/UndoDeleteMenu.tsx`, `F/pages/NewProjectDocumentPage.tsx`, `F/pages/ProjectAreasPage.tsx` and `F/pages/ProjectDocumentsPage.tsx`. The copied text itself stays as it is (FR-006; after T005)
- [X] T010 [P] [US1] Risks: `F/risks/riskMatrix.ts`, `F/components/RiskRow.tsx`, `F/components/RiskDetailsPanel.tsx`, whose input field has no separators, `F/components/RisksExplained.tsx` and `F/components/RiskReserveSummary.tsx` (after T004, T005)
- [X] T011 [P] [US1] Summary as it is now: `F/summary/notes.tsx`, `F/summary/todos.ts`, `F/components/AreaEffortTable.tsx`, `F/components/FinalNumbers.tsx`, `F/components/RiskRange.tsx`, `F/components/RiskHeatMap.tsx`, `F/components/StandoutList.tsx`, `F/components/BoundarySummary.tsx` and `F/pages/ProjectSummaryPage.tsx`. Later stories replace much of it, but this one has to be complete without them (after T004, T005)
- [X] T012 [US1] Turn the rule on in `src/frontend/eslint.config.js` for `src/**` without tests, stories, `src/test` and `src/storybook`. `npm run lint` has no findings and no exception by comment. Note the time beside that of T001 (FR-002, FR-028; after T006 to T011)

### Server and proof

- [X] T013 [P] [US1] Change the expected messages first in `DT/ProjectAreaDescriptionTests.cs`, `DT/Documents/`, `DT/Boundaries/BoundaryDescriptionTests.cs`, `DT/Risks/`, `DT/WorkItems/` and `DT/Estimation/ThreePointEstimateTests.cs`, and add those that no test has. Then write the numbers of the eleven messages of R-07 with separators and the invariant culture in `D/ProjectAreaDescription.cs`, `D/Documents/ProjectDocumentOrigin.cs`, `D/Documents/ProjectDocumentShortDescription.cs`, `D/Documents/ProjectDocumentText.cs`, `D/Boundaries/BoundaryDescription.cs`, `D/Risks/RiskDescription.cs`, `D/Risks/RiskResponseNote.cs`, `D/WorkItems/WorkItemDescription.cs`, `D/WorkItems/WorkBreakdown.cs`, `D/Estimation/ThreePointEstimate.cs` and `D/Project.cs`. Add no helper; adjust server tests in `src/Drozdimate.Server.Tests/` that compare these texts (after T001)
- [X] T014 [US1] Write `S/lib/numbers/czech.test.tsx` as in R-14: with `cs` in place of the constant, the Summary, Work items, Risks and Settings of the Test Project show known numbers in the Czech format and none with an English separator. Then the same pages in English with the browser set to Czech (FR-003, SC-002; after T012)

**Checkpoint**: Validate K3, K4, K5 and K17 of the quickstart.

---

## Phase 4: User Story 6 - Type a number without surprises (Priority: P2)

**Goal**: A typed "1,000" is never stored as another number, and the message helps.

**Independent Test**: Type every row of FR-008 as the known impact of a risk. Type "1,000" as an estimate and as the target of an area.

- [X] T015 [US6] Move `F/estimation/parseDecimal.ts` and `F/estimation/parseDecimal.test.ts` to `S/lib/numbers/` and correct the imports. Add every row of the table "Reading a typed number" of `data-model.md` to the test, with spaces that do not break and with too many decimals after separators. Then add the answer `separators` and `separatorsMessage` (R-05; after T007)
- [X] T016 [US6] Add to `F/schemas.test.ts` and `F/estimation/estimate.test.ts` "1,000" for an estimate, the known impact, correlation and spread divisor, "1,346.25" for the first two, and "12,000" for the impact. Then choose the message in `F/schemas.ts` and `F/estimation/estimate.ts` by the rule "Which message" of `data-model.md` (FR-008; after T007, T015)
- [X] T017 [US6] Rewrite `S/components/ui/Field/NumberField.test.tsx` for text in and out, with the cases of the contract, in an English and a Czech browser. Then change `S/components/ui/Field/NumberField.tsx`, `S/components/ui/Field/NumberField.stories.tsx`, `S/lib/forms/FormFields.tsx` and `S/lib/forms/useAppForm.test.tsx`, and take `@base-ui/react/number-field` out of `src/frontend/vitest.config.ts` (R-06). The build fails in the two forms until T019 (after T006, T015)
- [X] T018 [US6] **Checkpoint C1a**: ask with `AskUserQuestion` for the review of `S/components/ui/Field/NumberField.stories.tsx`, with "Approved" and "Changes needed". Name what to look at: the look is unchanged, "2,5" and "1,000" with their messages, and the steps by button and arrow key (after T017)
- [X] T019 [US6] Add first to `F/schemas.test.ts`, `F/components/ProjectAreaRow.test.tsx`, `F/components/WarrantyForm.test.tsx`, `F/projectAreas.test.tsx` and `F/projectSettings.test.tsx`: "2,5", "1,000" and "20.0" are refused with the message about 0 to 100, stay in the field and are not stored; "20 " is no change; "Use default" and the preview of the share total. Then read target and warranty from text in `F/schemas.ts`, `F/components/ProjectAreaRow.tsx`, `F/components/WarrantyForm.tsx`, without `locale="cs"` and its comment, and `F/pages/ProjectAreasPage.tsx`, with their stories (R-06; after T008, T009, T016, T018)

**Checkpoint**: Build and all tests pass. Validate K6, K7 and K8 of the quickstart. This phase can be released with User Story 1.

---

## Phase 5: User Story 2 - See the price, its risks and what is missing (Priority: P1)

**Goal**: Final numbers and risk table side by side, the warning with its link, and to-dos as rows.

**Independent Test**: Open the Summary of the Test Project in a window of 1280 by 768 points and compare the first two parts with FR-025. Follow the warning, then every to-do.

### Shared by User Stories 2 to 5

- [X] T020 [P] [US2] Add `guidance-surface` and `highlight-surface` to `S/styles/tokens/themes/light.test.ts` and, with the texts that stand on them, to `S/storybook/foundations/contrastPairs.ts`. Then add both to `S/styles/tokens/themes/_light.scss` and to `S/storybook/foundations/tokens.ts`, if it lists them (R-08, FR-027; after T001)
- [X] T021 [US2] Create `F/components/SummarySection.tsx` with its test, styles and stories in `F/components/SummarySection.test.tsx`, `F/components/SummarySection.module.scss` and `F/components/SummarySection.stories.tsx`, as in the contract and R-08 (FR-009, FR-010; after T020)
- [X] T022 [US2] **Checkpoint C1b**: ask with `AskUserQuestion` for the review of `F/components/SummarySection.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the icon tile, and the guidance background (after T021)

### Final numbers

- [X] T023 [US2] Take `PartLink` out of `F/components/TodoList.tsx` into `F/components/PartLink.tsx`, and add `to-do` to `SummaryPart` in `F/summary/todos.ts`. `blow-up` stays until T045 (R-13; after T011)
- [X] T024 [US2] Add the plus to `F/summary/effortUnit.test.ts`, with 0 and with 0.04, then `extraEffortIn` to `F/summary/effortUnit.ts` (FR-012; after T004)
- [X] T025 [US2] Rename the note "Possible risk range" and its cases in `specs/015-project-summary/summary-texts.md` by FR-024, and say in its status that feature 016 changes the file. Then change `F/summary/notes.tsx`, and the name of the note in `F/summary/notes.test.tsx` and `F/projectSummary.test.tsx` (after T011)
- [X] T026 [US2] Change `F/components/FinalNumbers.tsx`, `F/components/RiskRange.tsx` and `F/components/Remark.tsx` with their tests, styles and stories, as in the contract: the table beside the numbers from a container width of `md`, its heading row, the plus, the highlighted last row, the warning with the link to the to-dos, and the name of the (i) icon. The number of risks that do not count stands only in the note (FR-012, FR-013, FR-026; after T023, T024, T025)
- [X] T027 [US2] **Checkpoint C1c**: ask with `AskUserQuestion` for the review of `F/components/FinalNumbers.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: both boxes have the same height, the table is noticed, and the warning (after T026)

### To-dos

- [X] T028 [US2] Allow `specs/016-readable-summary` in `src/frontend/vitest.config.ts`. Let `F/summary/todos.test.ts` read the table of FR-014 from the spec and the other forms from "Wording" of the contract, then change the texts in `F/summary/todos.ts`, with the number apart from the sentence. Number 9 leads to `#assumptions` in Boundaries (R-15; after T023)
- [X] T029 [US2] Change `F/components/TodoList.tsx` with its test, styles and stories in `F/components/TodoList.test.tsx`, `F/components/TodoList.module.scss` and `F/components/TodoList.stories.tsx`, as in the contract: rows, numbers in the color of a warning in the first group, and links with the same text that differ for screen readers (FR-014; after T028)
- [X] T030 [US2] **Checkpoint C1d**: ask with `AskUserQuestion` for the review of `F/components/TodoList.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the two groups, the numbers, and the texts of 2, 4, 7, 8 and 11, which the mockup does not show (after T029)
- [X] T031 [P] [US2] Add to `F/projectBoundaries.test.tsx`: `#assumptions` unfolds the group and focuses the button in its heading, also when the group is unfolded already and while the boundaries still load. Then read the address in `F/pages/ProjectBoundariesPage.tsx` (R-13; after T009)

### Page

- [X] T032 [US2] Change `F/projectSummary.test.tsx` first: the final numbers and the risk table of FR-025 in MH and MD, the warning and the focus after its link, every to-do with its place, no warning without missing estimates, nothing estimated, no risk that counts, and work items or risks loading and failed. Then use `SummarySection` for all parts of `F/pages/ProjectSummaryPage.tsx`, with the final numbers over the full width and the to-dos with `#to-do` on the guidance background below them (Layout of the spec; after T022, T027, T030, T031)

**Checkpoint**: Validate K1, K9 and K18 of the quickstart, as far as the parts exist.

---

## Phase 6: User Story 3 - Find the section and the number that matters (Priority: P2)

**Goal**: Icons tell the sections apart, and the table starts with the highlighted expected effort.

**Independent Test**: Compare the Estimation section of the Test Project with FR-025. Show and hide the average, and open the page at the width of a phone.

- [X] T033 [US3] Change `F/components/AreaEffortTable.tsx` with its test, styles and stories in `F/components/AreaEffortTable.test.tsx`, `F/components/AreaEffortTable.module.scss` and `F/components/AreaEffortTable.stories.tsx`, as in the contract, R-09 and "Columns and blocks" of `data-model.md`: order of the columns, highlight without gaps, badge and colored bar only when off target, button for the average with its note, and the line about areas without effort. The remark about shifting shares goes (FR-015 to FR-018, FR-026; after T011, T020)
- [X] T034 [US3] **Checkpoint C1e**: ask with `AskUserQuestion` for the review of `F/components/AreaEffortTable.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the column Expected, the two badges, the average, and a block on a phone (after T033)
- [X] T035 [US3] Change `F/projectSummary.test.tsx` first: the total rows of FR-025 in MH and MD, the two badges, the line with three areas and their links, the average shown, hidden and hidden again on a new visit, nothing estimated, a share total of 90 %, and an area estimated with 0 MH. Then give Estimation, Risks and Boundaries their icons in `F/pages/ProjectSummaryPage.tsx` (FR-009; after T032, T034)

**Checkpoint**: Validate K10, K11 and the rows of K16 about areas.

---

## Phase 7: User Story 4 - See what could move the total (Priority: P2)

**Goal**: Bars for the widest estimates, a matrix with countable dots, and the costliest risks as a table.

**Independent Test**: Compare both lists and the matrix of the Test Project with FR-025. Put five and then six risks into one cell.

### Widest estimates and costliest risks

- [X] T036 [US4] Create `F/components/StandoutTable.tsx` with `F/components/StandoutTable.module.scss` as in R-09: table roles, blocks below `md`, loading, failed, "Nothing stands out." and the button "Show all". The tests and stories of T037 and T039 cover it (after T011, T020)
- [X] T037 [US4] Add `min` and `max` to `StandoutWorkItem` in `F/summary/projectSummary.test.ts`, then in `F/summary/projectSummary.ts` and `F/summary/summarySamples.ts`. Create `F/components/WidestEstimates.tsx` with its test, styles and stories in `F/components/WidestEstimates.test.tsx`, `F/components/WidestEstimates.module.scss` and `F/components/WidestEstimates.stories.tsx`, as in the contract. The scale of the bars comes from all entries, also those not shown (FR-019; after T036)
- [X] T038 [US4] **Checkpoint C1f**: ask with `AskUserQuestion` for the review of `F/components/WidestEstimates.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the bars with their marks, and the gap as the strongest number (after T037)
- [X] T039 [P] [US4] Create `F/components/CostliestRisks.tsx` with its test, styles and stories in `F/components/CostliestRisks.test.tsx`, `F/components/CostliestRisks.module.scss` and `F/components/CostliestRisks.stories.tsx`, as in the contract (FR-020; after T036)
- [X] T040 [US4] **Checkpoint C1g**: ask with `AskUserQuestion` for the review of `F/components/CostliestRisks.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the level first, the extra effort as the strongest number, and a block on a phone (after T039)

### Matrix

- [X] T041 [US4] Give `S/components/ui/Field/MatrixTable.tsx` the properties `info` and `isPale`, with a story in `S/components/ui/Field/MatrixField.stories.tsx`, and `impactAxis` in `F/risks/riskMatrix.ts` the form without "about". Check in `S/components/ui/Field/MatrixField.test.tsx` and `F/components/RisksExplained.test.tsx` that the matrix in Risks looks and reads as before. Change the note "Matrix" in `specs/015-project-summary/summary-texts.md` by FR-024, then in `F/summary/notes.tsx`, with the steps from `F/risks/riskScales.ts` (R-10; after T010, T025)
- [X] T042 [US4] Change `F/components/RiskHeatMap.tsx` and create `F/components/RiskFigures.tsx`, each with test, styles and stories beside it, as in the contract and "A cell of the matrix" of `data-model.md`: cells with 0, 1, 5, 6 and 500 risks, the number in the opened list, and the figures beside the matrix from `md` (FR-021, FR-022, FR-027, R-10, R-11; after T020, T041)
- [X] T043 [US4] Move the texts of "What could blow up" in `specs/015-project-summary/summary-texts.md` to the sections "Widest estimates" and "Costliest on average" by FR-024, and rename them in `F/summary/notes.test.tsx` and `F/projectSummary.test.tsx` (after T041)
- [X] T044 [US4] **Checkpoint C1h**: ask with `AskUserQuestion` for the review of `F/components/RiskHeatMap.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: five dots against five dots with "+", the paler empty cells, and the figures beside the matrix (after T042)

### Page

- [X] T045 [US4] Change `F/projectSummary.test.tsx` first: both lists and the risk figures of FR-025, "Show all 9", `#widest-estimates` from to-do 6, a cell with five and with six risks, following a work item and a risk, no risks, risks without a rating only, nothing stands out, and work items failed while the matrix stays. Then put "Widest estimates" and "Risks" with "Costliest on average" into `F/pages/ProjectSummaryPage.tsx` with their icons and backgrounds. In the same task, replace `blow-up` by `widest-estimates` in `F/summary/todos.ts`, delete `F/components/StandoutList.tsx` with its test, styles and stories, and remove `unit` and `share` from `F/components/RiskReserveSummary.tsx` with its test and stories (R-11; Layout of the spec; after T028, T035, T038, T040, T043, T044)

**Checkpoint**: Validate K12, K13 and K15 of the quickstart.

---

## Phase 8: User Story 5 - Read the boundaries as a list (Priority: P3)

**Goal**: Three groups with indented rows, only Exclusions unfolded.

**Independent Test**: Compare the three groups of the Test Project with Boundaries. Fold and unfold each with a mouse, by keyboard and by touch.

- [X] T046 [P] [US5] Add the optional `count` to `S/components/ui/Collapsible/Collapsible.test.tsx`, then to `S/components/ui/Collapsible/Collapsible.tsx`, with a story in `S/components/ui/Collapsible/Collapsible.stories.tsx` (R-12; after T006)
- [X] T047 [US5] Change `F/components/BoundarySummary.tsx` with its test, styles and stories in `F/components/BoundarySummary.test.tsx`, `F/components/BoundarySummary.module.scss` and `F/components/BoundarySummary.stories.tsx`, as in the contract, and remove `description` from `SummaryBoundary` in `F/summary/projectSummary.ts` and `F/summary/projectSummary.test.ts` (FR-023, R-12; after T011, T037, T046)
- [X] T048 [US5] **Checkpoint C1i**: ask with `AskUserQuestion` for the review of `F/components/BoundarySummary.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the indented rows, long texts, and the badge "Outdated source" (after T047)
- [X] T049 [US5] Change `F/projectSummary.test.tsx` first: only Exclusions unfolded, also on a new visit; counts, explanations and entries of all groups; an empty group; following a boundary; no description, source or line of the old page left. Then use the component in `F/pages/ProjectSummaryPage.tsx` (after T045, T048)

**Checkpoint**: The page is complete. Validate K2 and K14 of the quickstart.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T050 Run `S/lib/numbers/czech.test.tsx` against the finished page and add what the new parts show: the plus, the bars, the figures and the line about areas (FR-028; after T049)
- [X] T051 Go through K1 to K18 of `specs/016-readable-summary/quickstart.md` in the running app and fix what differs. Put the constant of K5 back to `en`. K1, K2, K3 and K6 prove SC-001, SC-003, SC-006 and SC-007 (after T050)
- [X] T052 Repeat the measurements of T001, as in `specs/016-readable-summary/quickstart.md` section 4, in a production build and compare them (SC-009). A finding about slowness is fixed where it comes from, without memoizing on suspicion (R-16; after T051)
- [X] T053 Do the rest of the manual check of `specs/016-readable-summary/quickstart.md` section 4: widths with 1,000,000 MH (SC-008), keyboard, contrast and axe (FR-027). List what an agent cannot check, such as a real screen reader and the first use (SC-004, SC-005), for the developer (after T051)
- [X] T054 [P] Apply the `stop-slop` skill to the comments added in `src/` and to the documents in `specs/016-readable-summary/`. Approved texts do not change (after T049)
- [X] T055 **Checkpoint C3**: show the developer the text of `specs/016-readable-summary/contracts/constitution-amendment.md` and ask with `AskUserQuestion` for its approval, with "Approved" and "Changes needed" (after T012, T015)
- [X] T056 Make the approved amendment in `.specify/memory/constitution.md` with `/speckit-constitution`: the rule, the item in the check list, version 1.11.0 and the date of approval (FR-030; after T055)
- [X] T057 Run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001: no new warnings, all tests pass, and `src/Drozdimate.Server/OpenApi/Drozdimate.Server.json` and `src/frontend/src/lib/api/schema.d.ts` are unchanged (after T052, T053, T054, T056)
- [X] T058 Two changes the developer asked for after trying the page: remove the sentence about the bar from `F/components/WidestEstimates.tsx` (FR-019), and make Summary the first section and the default page of a project in `F/sections.ts`, `F/components/ProjectSectionMenu.tsx` and `src/frontend/src/app/router/routes.tsx`, with the tests (FR-031; K19)

---

## Dependencies & Execution Order

```text
T001 ─> T002 ─┬─> T003 ─> T004 ─┐
              └─> T005 ─────────┴─> T006 to T011 ─> T012 ─> T014
T001 ─> T013

US6: T015 ─> T016, T017 ─> T018 (C1a) ─> T019
US2: T020 ─> T021 ─> T022 (C1b) ───────────────────────────────┐
     T023, T024, T025 ─> T026 ─> T027 (C1c) ───────────────────┤
     T023 ─> T028 ─> T029 ─> T030 (C1d), T031 ─────────────────┴─> T032
US3: T033 ─> T034 (C1e) ──────────────────────────────────────────> T035
US4: T036 ─> T037 ─> T038 (C1f), T039 ─> T040 (C1g) ───────────┐
     T041 ─> T042 ─> T044 (C1h), T043 ─────────────────────────┴─> T045
US5: T046 ─> T047 ─> T048 (C1i) ──────────────────────────────────> T049
All ─> Phase 9
```

### User Story Dependencies

- **US1**: needs Phase 2 only.
- **US6**: needs Phase 2 and T006 to T009 of US1, because both change the same files.
- **US2**: needs T011 of US1. It brings `SummarySection` and the tokens, which the page needs for US3 to US5.
- **US3, US4, US5**: their components need US1 and the tokens of T020. Each replaces its own part of the page, which works before and after.

The last task of each story changes `F/pages/ProjectSummaryPage.tsx` and `F/projectSummary.test.tsx`, so T032, T035, T045 and T049 run one after the other. The same holds for `F/summary/notes.tsx` with the Texts (T025, T041, T043) and `F/summary/todos.ts` (T023, T028, T045).

### Parallel Opportunities

- T005 beside T003 and T004: no shared files.
- T006 to T011: folders of their own.
- T013 beside everything in the browser.
- US6 (T015 to T019) beside US2, once T006 to T009 and T011 are done.
- T031 beside the components of US2.
- T037 and T039, once `StandoutTable` exists. The matrix (T041, T042) beside both.
- T046 beside US3 and US4, and T047 once T037 is done, because both change `F/summary/projectSummary.ts`.
- While a component waits for its review, the next one can be built.

## Parallel Example: User Story 1

```text
Task: "T006 Shared components without plain numbers"
Task: "T007 Messages and limits"
Task: "T008 Work items and estimation"
Task: "T013 Messages of the server"
```

## Parallel Example: User Story 2

```text
Task: "T021 SummarySection with test and stories"
Task: "T026 FinalNumbers and RiskRange"
Task: "T031 Link to the assumptions in Boundaries"
```

## Parallel Example: User Story 4

```text
Task: "T037 WidestEstimates with test and stories"
Task: "T039 CostliestRisks with test and stories"
Task: "T042 RiskHeatMap and RiskFigures"
```

User Stories 3, 5 and 6 have no parallel tasks of their own, except T046.

---

## Implementation Strategy

### MVP

Phase 2 and User Story 1: all numbers are easy to read, on every page. Release User Story 6 with it, so nobody is surprised by typing what they read.

### Possible stops

1. **After T014**: separators everywhere, and a rule that keeps them.
2. **After T019**: typed numbers are safe, and a target of "2,5" no longer becomes 25.
3. **After T032**: the first screen of the new Summary. Everything with priority P1 is done.
4. **After T035, T045 or T049**: one part more each time.

---

## Notes

- Agents never commit unless the developer asks. The page uses a new or changed component only after its review (FR-029).
- Several components change in place, so the page of the working copy shows them before their review. Nothing of them is committed or released before their review (FR-029).
- Between a component and the last task of its story, change the page only as far as the build and its tests need it.
- A checkpoint uses `AskUserQuestion`, gives the story links, asks about one component and waits. If several components are ready, ask one question after the other.
- The texts of FR-014, FR-024 and the contract are approved (C2). A task that needs another text asks the developer first.
- FR-011 needs no task: the rules and calculations of feature 015 stay, and their tests have to pass unchanged except for the format.
