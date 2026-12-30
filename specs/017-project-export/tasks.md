---

description: "Task list for feature 017: Project Export"
---

# Tasks: Project Export

**Input**: Design documents from `specs/017-project-export/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md), [contracts/markdown.md](./contracts/markdown.md), [contracts/frontend.md](./contracts/frontend.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-031) and the constitution. Write them first and see them fail.

**Database**: Nothing changes, so there is no publish checkpoint. No packages are added.

**Organization**: One phase per user story, in the order of the plan. User Story 3 comes first although it has priority P2, because both exports need its page with the ticks. User Story 2 follows, because it is the smaller of the two exports and replaces "Copy context for AI". User Story 1 comes last, with the report.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to
- Paths are relative to the repository root. `S/` stands for `src/frontend/src/`, `F/` for `src/frontend/src/features/projects/`, `D/` for `src/Drozdimate.Domain/Projects/`, `DT/` for `src/Drozdimate.Domain.Tests/Projects/`, `B/` for `src/Drozdimate.Business/Projects/`, `BA/` for
  `src/Drozdimate.Business.Api/Projects/` and `ST/` for `src/Drozdimate.Server.Tests/Projects/`. `R-xx` refers to [research.md](./research.md).
- "HTTP" is [contracts/http-api.md](./contracts/http-api.md), "Markdown" is [contracts/markdown.md](./contracts/markdown.md) and "Contract" is [contracts/frontend.md](./contracts/frontend.md). They have the models, properties, stories, wording and test cases; tasks do not repeat them.

---

## Phase 1: Setup

**Purpose**: A known starting point.

- [X] T001 Run the gates of `specs/004-project-areas/quickstart.md` section 5 on the unchanged code and note what already fails

---

## Phase 2: Foundational

**Purpose**: The answer of the server and the content of an export, without any page. Members notice nothing.

### Server

- [X] T002 Change `D/Summary/ShareStatus.cs`, `D/Risks/RiskLevel.cs` and `D/Summary/SummaryTodoKind.cs` from C# enums to `StaticEnumeration` with the names of `data-model.md`, like `D/Risks/RiskLikelihood.cs`. `D/Risks/RiskRating.cs` and `D/Summary/SummaryCalculator.cs` follow, and the remark in `ShareStatus.cs` that explains the plain enum goes. In `DT/Risks/RiskScalesTests.cs`, `DT/Summary/AreaSummaryTests.cs`, `DT/Summary/FinalNumbersTests.cs`, `DT/Summary/SummaryTodosTests.cs` and `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs`, only the way to name a value changes, and all of them pass (R-03; after T001)
- [X] T003 Write `DT/Summary/WorkItemSummaryTests.cs` first, with the cases of HTTP "Tests" (after T002)
- [X] T004 Create `D/Summary/WorkItemSummary.cs`, add `WorkItems` to `D/Summary/ProjectSummary.cs`, and fill it in `D/Summary/SummaryCalculator.cs` in one walk from the leaves upwards. Fields: `data-model.md` `ProjectSummary.WorkItems`, `WorkItemSummary.Item`, `WorkItemSummary.Level`, `WorkItemSummary.IsBranch`, `WorkItemSummary.LeafCount`, `WorkItemSummary.EstimatedLeafCount` and `WorkItemSummary.Numbers` (R-03; after T003)
- [X] T005 [P] Create the models and the enums `ShareStatusModel`, `RiskLevelModel` and `SummaryTodoKindModel` of HTTP in `BA/Export/`, whose members carry `[EnumerationName]` (after T002)
- [X] T006 Write the tests first: `ST/Export/GetProjectExportTests.cs`, `ST/Export/ShareStatusMappingTests.cs`, `ST/Export/RiskLevelMappingTests.cs` and `ST/Export/SummaryTodoKindMappingTests.cs` with the cases of HTTP "Tests". Add the endpoint to `ST/ProjectEndpoints.cs`, so the membership tests cover it, and the 401 and 403 to the access tests in `ST/ProjectsAccessTests.cs` (after T004, T005)
- [X] T007 Create `B/Export/GetProjectExportQuery.cs` and `B/Export/ProjectExportMapping.cs`, register the query in `src/Drozdimate.Business/ServiceExtensions.cs`, and add the action `GetProjectExport` to `src/Drozdimate.Server/Projects/ProjectsController.cs`. Contents of documents are read only when asked for and only of current ones; a link whose target is missing becomes `null` (R-01, R-02, R-14; after T006)
- [X] T008 [P] Extend `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs`: the answer for the seeded project has the values of FR-029 (after T007)
- [X] T009 Build the server, which writes `src/Drozdimate.Server/OpenApi/Drozdimate.Server.json`, run `npm run generate:api` for `S/lib/api/schema.d.ts`, and create `F/api/projectExport.ts` with its test: `projectExportQuery` with a key of its own in `F/api/projectKeys.ts`, never refetched on focus, and the answer with plain numbers. Export it from `F/api/index.ts` (R-09; after T007)
- [X] T010 Save `S/test/testProject.json` anew from the running app: all answers of one newly seeded "Test Project", now also the export with its documents, so their ids fit together. Add it to `S/test/testProject.ts` and to the handlers of `S/test/openTestProject.ts`. All existing tests pass (after T009)

### Content of an export

- [X] T011 [P] Move the names of the area statuses out of `F/components/AreaEffortTable.tsx` and those of the risk cases out of `F/components/RiskRange.tsx` into `F/summary/summaryNames.ts`. The Summary looks and reads as before (R-04; after T001)
- [X] T012 [P] Create `F/export/exportParts.ts` with `F/export/exportParts.test.ts`: ids, groups, names, descriptions, details, "Internal" and presets of FR-004 and the table "Browser: parts" in `data-model.md` (after T001)
- [X] T013 Write `F/export/emptyParts.test.ts` first with every row of "When a part is empty" in `data-model.md`, also a project that has only to-dos and lists that are not loaded. Then create `F/export/emptyParts.ts`, which works for the lists on screen and for the answer (FR-008, R-13; after T012, T009)
- [X] T014 Create the block types of `data-model.md` "Blocks" in `F/export/blocks.ts`, and `F/export/exportTexts.ts` with the words of the export (Contract "Wording", FR-016). Texts that the Summary already has are imported (after T011, T012)
- [X] T015 Write `F/export/exportContent.test.ts` first for the header and the group Numbers: the values of FR-029 in MH and MD, each part alone, the lines below the final numbers, a warranty of 0 %, and the sentence about missing estimates once with each part that can be the first. Then create `F/export/exportContent.ts` with `buildExport` for them (FR-010, FR-011, FR-013, FR-014; after T013, T014, T010)
- [X] T016 Extend `F/export/exportContent.test.ts` and `F/export/exportContent.ts` by the groups Work and Risks: 8 levels, branches with missing estimates, all widest estimates, the matrix with its axes, the reserve, risks that are not rated, and links of risks (FR-014; after T015)
- [X] T017 Extend `F/export/exportContent.test.ts` and `F/export/exportContent.ts` by the group Background: exclusions first, sources with "outdated", and current documents only. Add the test of FR-031 that fails when a part that is not ticked leaves anything in the content, for every part (SC-003; after T016)
- [X] T018 Add to `F/export/exportContent.test.ts`: the numbers of the server's answer equal those of `summarize()` from `F/summary/projectSummary.ts` for the lists of the Test Project (FR-011, SC-004, R-01; after T017)

### Waiting for changes

- [X] T019 [P] Write tests in `F/workItems/workItemQueue.test.ts` first, then add `whenIdle(timeout)` to `F/changes/changeQueue.ts`: it waits for moves and deletes too, but not for failed changes, an ended session or a project that is gone (R-10; after T001)
- [X] T020 Write `F/export/settleChanges.test.ts` first, then `F/export/settleChanges.ts`: three queues, running mutations, a failed change, a new mutation while it waits, and the limit of 10 seconds (FR-012; after T019)

**Checkpoint**: The content of every export exists and is tested. Every story can start.

---

## Phase 3: User Story 3 - Choose what is exported (Priority: P2)

**Goal**: The page Export with presets, ticks, note and warnings. It is not in the menu yet, because it cannot export anything.

**Independent Test**: Open `/projects/{id}/export` of the Test Project by its address. Choose each preset and change ticks by mouse, touch and keyboard, and compare them with FR-004 to FR-008.

- [X] T021 [P] [US3] Write `F/export/exportChoice.test.ts` first with every row of "Browser: the choice" in `data-model.md`, then `F/export/exportChoice.ts`. Fields: `data-model.md` `ExportChoice.preset`, `ExportChoice.ticks` and `ExportChoice.ownTicks` (FR-005, FR-006; after T012)
- [X] T022 [US3] Create `F/export/ExportProvider.tsx` with `useExport()`: the choice, the note, the request to print and whether everything was stored. Put it into `F/pages/ProjectLayout.tsx`, keyed by project, and the limit of the note (FR-013) into `F/limits.ts` (FR-007, R-12; after T021)
- [X] T023 [US3] Build `F/components/ExportParts.tsx` with its style, test and stories (Contract "Components" and "Properties worth fixing"; after T021, T013)
- [X] T024 [US3] **Checkpoint C1a**: ask with `AskUserQuestion` for the review of `F/components/ExportParts.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the segmented control, the tag "Internal", a detail that cannot be ticked, and an empty part (after T023)
- [X] T025 [P] [US3] Write `F/projectExport.test.tsx` first: the order of FR-002, start with Client, all scenarios of the story, ticks and note after leaving and returning to the section, a note of 1,000 and 1,001 characters, the warnings of FR-009 and FR-012, and an ended session that takes neither ticks nor note (after T010)
- [X] T026 [US3] Build `F/pages/ProjectExportPage.tsx` with its style. Add `export` with `FileOutput` to `F/sections.ts`, the route with its crumb to `S/app/router/routes.tsx`, and the crumb to `S/app/router/breadcrumbs.test.tsx`. The page holds the session with `useHoldSession`. No buttons and no entry in the menu yet (FR-002, FR-003, FR-009, FR-013; after T024, T022, T025)

**Checkpoint**: The choice works and stays during the visit. Nothing new can be found in the menu.

---

## Phase 4: User Story 2 - Give the project to an AI assistant (Priority: P1) 🎯 MVP

**Goal**: "Copy Markdown", with the dialog for a refused clipboard. "Copy context for AI" goes away.

**Independent Test**: Copy the Test Project with the preset Developer, paste it into a text file and compare it with FR-029.

### Markdown

- [X] T027 [P] [US2] Write `F/export/markdownText.test.tsx` first, then `F/export/markdownText.ts`: each rule of Markdown "Typed text" and random mixes of special characters, rendered with `S/components/ui/MarkdownView/MarkdownRenderer.tsx` and compared with what was typed (FR-015, R-05; after T001)
- [X] T028 [P] [US2] Write `F/export/documentMarks.test.ts` first with the cases of `DT/Documents/ComposeContextTests.cs`, then `F/export/documentMarks.ts` (FR-020, R-06; after T001)
- [X] T029 [US2] Write `F/export/toMarkdown.test.ts` first, then `F/export/toMarkdown.ts`: each block, every part alone, Client and Developer of the Test Project against FR-029, the note, the statement only with documents, no member, and everything that the former context had (SC-006). The cases of `DT/Boundaries/BoundaryContextTests.cs` belong here, as far as Markdown keeps them (after T027, T028, T018)

### Copying

- [X] T030 [P] [US2] Write `F/export/copyMarkdown.test.ts` first, starting from `F/documents/copyContext.test.ts`, then `F/export/copyMarkdown.ts` with the results of the Contract. The clipboard gets its promise directly in the click (R-11; after T001)
- [X] T031 [P] [US2] Build `F/components/CopyByHandDialog.tsx` with its style, test and stories (FR-019, SC-005, Contract; after T001)
- [X] T032 [US2] **Checkpoint C1b**: ask with `AskUserQuestion` for the review of `F/components/CopyByHandDialog.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the selected text, the explanation, and "Try again" (after T031)
- [X] T033 [US2] Extend `F/projectExport.test.tsx` first: progress and a second press, the message with characters and outdated documents, a refused clipboard with "Try again", failures of the network and the server, a change still on its way, a failed one, nothing to export before and after loading, no ticked part, and a project that is gone (after T026)
- [X] T034 [US2] Add "Copy Markdown" to `F/pages/ProjectExportPage.tsx`, with the reasons why it is unavailable, and announce progress and result (FR-008, FR-012, FR-017 to FR-019, FR-030; after T029, T030, T020, T032, T033)
- [X] T035 [US2] Add Export between Risks and Settings to `F/components/ProjectSectionMenu.tsx`, with `F/projectSectionMenu.test.tsx` changed first (FR-001; after T034)

### Removing "Copy context for AI"

- [X] T036 [US2] Change `F/projectDocuments.test.tsx` first: the button is gone, with and without documents. Then remove `F/components/CopyContextButton.tsx` with its style, test and stories, `F/documents/copyContext.ts` with its test, `fetchProjectContext` from `F/api/projectQueries.ts` and `F/api/index.ts`, its answer from `S/test/documentsServer.ts`, and the button and the read of the boundaries from `F/pages/ProjectDocumentsPage.tsx` (FR-021; after T035)
- [X] T037 [US2] Remove the action from `src/Drozdimate.Server/Projects/ProjectDocumentsController.cs`, `B/Documents/GetProjectContextQuery.cs` with its registration in `src/Drozdimate.Business/ServiceExtensions.cs`, `BA/Documents/ProjectContextModel.cs`, `ContextEmpty` in `BA/Documents/ProjectDocumentErrorCodes.cs`, `D/Documents/ProjectContext.cs`, `D/Boundaries/BoundaryContext.cs`, `ComposeContext` and its error code in `D/Project.cs`, `Heading` and `Explanation` in `D/Boundaries/BoundaryType.cs`, and `Split` in `D/LineBreaks.cs`. Remove their tests as listed in HTTP "Tests", the entry in `ST/ProjectEndpoints.cs`, and the texts in `DT/Boundaries/BoundaryTypeTests.cs`. Correct the comments that name the context for AI, which now belongs to the export: `BA/Documents/ProjectDocumentStateModel.cs`, `D/Boundaries/BoundaryText.cs`, `D/Documents/ProjectDocument.cs`, `D/Documents/ProjectDocumentName.cs` and `D/Documents/ProjectDocumentState.cs` (R-06; after T036)
- [X] T038 [US2] Build the server and run `npm run generate:api`: `src/Drozdimate.Server/OpenApi/Drozdimate.Server.json` and `S/lib/api/schema.d.ts` no longer have the context. A search for `ProjectContext`, `ComposeContext`, "Copy context" and "context for AI" in `src/` finds only the test that the button is gone (after T037)
- [X] T039 [US2] Go through K1, K5, K6, K8 to K17, K19 and K21 to K25 of `specs/017-project-export/quickstart.md` in the running app, as far as they concern Markdown, and fix what differs. K25 proves FR-028. Then run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001, because this state can be released (after T038)

**Checkpoint**: The Markdown export replaces the former copy for AI and can be released.

---

## Phase 5: User Story 1 - Send the estimate to a client (Priority: P1)

**Goal**: "Export PDF" opens the report and the print dialog.

**Independent Test**: Export the Test Project as a PDF with the preset Client, and compare the PDF with FR-029.

### Changes to shared components

- [X] T040 [P] [US1] Let `S/components/ui/Field/MatrixTable.tsx` leave out its explanations with `info={null}`, with a test in `S/components/ui/Field/MatrixField.test.tsx` and a story in `S/components/ui/Field/MatrixField.stories.tsx` (R-08; after T001)
- [X] T041 [P] [US1] Let `S/components/ui/MarkdownView/MarkdownView.tsx` load its renderer on request, exported from `S/components/ui/MarkdownView/index.ts`, with a case in `S/components/ui/MarkdownView/MarkdownView.test.tsx` that never shows "Loading preview". Add `headingLevel`, used by `S/components/ui/MarkdownView/MarkdownRenderer.tsx`, with a case for levels above 6 (R-08; after T001)

### Components of the report

Each with its style, test and the stories of the Contract, for reading only, with tokens and relative units. Rules for page breaks belong to the component (FR-024, FR-025, FR-027). They draw the blocks of `F/export/blocks.ts`.

- [X] T042 [P] [US1] Build `F/components/ReportBar.tsx` with the states of `data-model.md` "States" (FR-023; after T014)
- [X] T043 [US1] **Checkpoint C1c**: ask with `AskUserQuestion` for the review of `F/components/ReportBar.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the progress of the documents, and the message about changes that are missing (after T042)
- [X] T044 [P] [US1] Build `F/components/ReportHeader.tsx` and `F/components/ReportFigures.tsx`. The member stands there only by name, never by e-mail address (FR-013; after T014)
- [X] T045 [US1] **Checkpoint C1d**: ask with `AskUserQuestion` for the review of `F/components/ReportHeader.stories.tsx`, which shows both, at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the first impression of a client, the note, and the lines that explain MH, the range and the warranty (after T044)
- [X] T046 [P] [US1] Build `F/components/ReportTable.tsx` as a real `table` with `thead` (FR-025; after T014)
- [X] T047 [US1] **Checkpoint C1e**: ask with `AskUserQuestion` for the review of `F/components/ReportTable.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: effort by area with and without ranges, the total rows, and the bars (after T046)
- [X] T048 [P] [US1] Build `F/components/ReportTree.tsx` (FR-014; after T014)
- [X] T049 [US1] **Checkpoint C1f**: ask with `AskUserQuestion` for the review of `F/components/ReportTree.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the levels, the sums of branches, and items that are not estimated (after T048)
- [X] T050 [P] [US1] Build `F/components/ReportEntries.tsx` (FR-014; after T014)
- [X] T051 [US1] **Checkpoint C1g**: ask with `AskUserQuestion` for the review of `F/components/ReportEntries.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: boundaries without details as a client sees them, whether the explanation of each group suits a client, and a risk with everything (after T050)
- [X] T052 [P] [US1] Build `F/components/ReportMatrix.tsx` from `MatrixTable`, with the level as a word in each cell (FR-014, FR-027; after T014, T040)
- [X] T053 [US1] **Checkpoint C1h**: ask with `AskUserQuestion` for the review of `F/components/ReportMatrix.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: the level as a word in each cell, and five dots against a number from six on (after T052)
- [X] T054 [P] [US1] Build `F/components/ReportDocuments.tsx`, which adds one document at a time and says when it is done (R-09; after T014, T041)
- [X] T055 [US1] **Checkpoint C1i**: ask with `AskUserQuestion` for the review of `F/components/ReportDocuments.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Name what to look at: where a document begins, and wide tables and code (after T054)

### Report and printing

- [X] T056 [P] [US1] Create `S/styles/_print.scss` and use it in `S/styles/index.scss`: the rules of R-07, only while something with `data-print` is on the screen, without `px` (FR-023, FR-025, FR-026; after T001)
- [X] T057 [US1] Write `F/projectReport.test.tsx` first with the cases of the Contract, also a report without content, parts that are unknown, a retry, a focus that does not load again, the title of the page while the report is open, and an ended session (after T026)
- [X] T058 [US1] Build `F/pages/ProjectReportPage.tsx` with its style, and add its route with `parts` and its crumb to `S/app/router/routes.tsx` and `S/app/router/breadcrumbs.test.tsx`. It draws the blocks, holds the session, and prints once when it was asked to and everything is there: documents, fonts and renderer. Its progress and a failure are announced (FR-022 to FR-026, FR-030, R-09, R-12; after T018, T043, T045, T047, T049, T051, T053, T055, T056, T057)
- [X] T059 [US1] Extend `F/projectExport.test.tsx` first, then add "Export PDF" to `F/pages/ProjectExportPage.tsx`: it waits for changes, asks for printing and opens the report. Going back keeps ticks and note (FR-007, FR-012, FR-022; after T058, T034)
- [X] T060 [US1] Go through K2 to K5, K13 to K18 and K20 to K25 of `specs/017-project-export/quickstart.md` in the running app, as far as they concern the report. Print with the browser of Playwright to a PDF and compare it with FR-029. Fix what differs (after T059)

**Checkpoint**: Both exports work.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T061 Measure with the large project of `specs/017-project-export/quickstart.md` section 4 in a production build: the page stays responsive while the report is prepared, and both exports are complete. Measure SC-001 and SC-002 with the Test Project. Fix a finding where it comes from, without memoizing on suspicion (R-09; after T039, T060)
- [X] T062 Do the rest of the manual check of `specs/017-project-export/quickstart.md` section 4: widths, keyboard, axe, black and white with text that can be selected and searched (FR-027), and printing in Chrome, Edge and Firefox (SC-007). List what an agent cannot check, such as a real screen reader, K7 and the first use (SC-008), for the developer (after T039, T060)
- [X] T063 **Checkpoint C2, Client**: save the Client report of the Test Project as a PDF outside the repository, give it to the developer, and ask with `AskUserQuestion` for its approval, with "Approved" and "Changes needed" (FR-032; `specs/017-project-export/spec.md`; after T061, T062)
- [X] T064 **Checkpoint C2, Developer**: the same with the Developer report, in a question of its own (FR-032; `specs/017-project-export/spec.md`; after T063)
- [X] T065 [P] Apply the `stop-slop` skill to the comments added in `src/` and to the documents in `specs/017-project-export/`. Approved texts do not change (after T059)
- [X] T066 Run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001: no new warnings, all tests pass. In `src/Drozdimate.Server/OpenApi/Drozdimate.Server.json`, one endpoint is new and one is gone (after T064, T065)

---

## Dependencies & Execution Order

### Phase Dependencies

```text
Phase 1 ─> Phase 2 ─> Phase 3 (US3) ─> Phase 4 (US2) ─> Phase 5 (US1) ─> Phase 6
```

### User Story Dependencies

- **US3**: needs Phase 2. It has the page that both exports stand on.
- **US2**: needs US3. Its Markdown (T027 to T029), T030 and the dialog need only Phase 1 or 2.
- **US1**: needs US3, and T034 of US2, because both buttons stand on the same page and share the reasons why they are unavailable. Its components need only T014.

`F/pages/ProjectExportPage.tsx` and `F/projectExport.test.tsx` change in T025, T026, T033, T034 and T059, `S/app/router/routes.tsx` in T026 and T058, and `F/export/exportContent.ts` in T015 to T017. These run one after the other. "Copy context for AI" goes only after T035, so members always have a text for an AI.

### Parallel Opportunities

- T002 to T008 on the server beside T011, T012 and T019 in the browser.
- T027, T028, T030 and T031 beside Phase 2 and Phase 3.
- T040, T041 and T056 at any time.
- The seven components of the report beside each other and beside US2, once T014 is done.
- While a component waits for its review, the next one can be built.

## Parallel Example: User Story 3

```text
Task: "T021 The choice as pure functions"
Task: "T025 Tests of the page"
```

## Parallel Example: User Story 2

```text
Task: "T027 Typed text in Markdown"
Task: "T028 Marks around documents"
Task: "T030 Clipboard"
Task: "T031 CopyByHandDialog with test and stories"
```

## Parallel Example: User Story 1

```text
Task: "T046 ReportTable with test and stories"
Task: "T048 ReportTree with test and stories"
Task: "T050 ReportEntries with test and stories"
Task: "T056 Print style"
```

---

## Implementation Strategy

### MVP

Phase 2, User Story 3 and User Story 2: a member chooses what to export and copies it as Markdown. It already replaces "Copy context for AI".

### Possible stops

1. **After T017**: the content of every export is tested, and nobody sees a change.
2. **After T039**: the MVP can be released, without "Export PDF".
3. **After T060**: both exports work. The approvals of C2 follow.

---

## Notes

- Agents never commit unless the developer asks. A page uses a new component only after its review (FR-032).
- A checkpoint uses `AskUserQuestion`, gives the story links, asks about one component and waits. If several components are ready, ask one question after the other.
- The texts of the Contract are approved with the component that shows them. A task that needs another text asks the developer first.
- Docker stays running after the work. Stop only the AppHost and the containers that were started for it.
