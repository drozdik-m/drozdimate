---

description: "Task list for feature 012: Project Risks"
---

# Tasks: Project Risks

**Input**: Design documents from `specs/012-project-risks/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/http-api.md](./contracts/http-api.md), [contracts/frontend.md](./contracts/frontend.md), [seed-risks.md](./seed-risks.md) (approved),
[risk-texts.md](./risk-texts.md) (approved), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-025 to FR-028) and the constitution. Within a story, write the tests first and see them fail.

**No data migration**: no task writes a migration script or code for projects without a list of risks. Projects are deleted before the publish (R-02).

**Organization**: Tasks are grouped by user story. The Setup phase holds the schema. The Foundational phase holds the domain core with all values of a risk, because
test data and undo need complete risks from the first story on, the mapping, the shared base for lists of texts, and all reviewed components. The constitution
orders both checkpoints (C1 database publish, C2 Storybook review) before any page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to (US1 to US6)
- Paths are relative to the repository root. `R-xx` refers to [research.md](./research.md).
- `data-model.md` is the source of every limit and constraint; tasks cite its fields instead of repeating them.
- "Test matrix" is the table in [contracts/http-api.md](./contracts/http-api.md#test-matrix); "contract" alone is
  [contracts/frontend.md](./contracts/frontend.md).

---

## Phase 1: Setup

**Purpose**: A known starting point and the published schema. No packages are added (R-01).

- [X] T001 Run the gates of `specs/004-project-areas/quickstart.md` section 5 on the unchanged code and note anything that already fails, so later failures can be told apart
- [X] T002 [P] Create `db/DrozdimateDb/projects/RiskList.sql` and `db/DrozdimateDb/projects/ProjectRisk.sql` with the columns, checks, keys and indexes of the "Database" section of `data-model.md` (`RiskList.ProjectId`, `RiskList.ConcurrencyToken`, `ProjectRisk.RiskListId`, `ProjectRisk.Position`, `ProjectRisk.Text`, `ProjectRisk.Description`, `ProjectRisk.Likelihood`, `ProjectRisk.Impact`, `ProjectRisk.ImpactMh`, `ProjectRisk.Response`, `ProjectRisk.ResponseNote`, `ProjectRisk.WorkItemId`, `ProjectRisk.BoundaryId`, `ProjectRisk.ConcurrencyToken`). The keys to work item and boundary have no cascade (R-04). List both in `db/DrozdimateDb/DrozdimateDb.sqlproj` after `ProjectBoundary.sql`. Build the project
- [X] T003 **Checkpoint C1**: ask with `AskUserQuestion`: "Could you please publish the Local + Tests database?" with "I did it" and "Not now", for the project `db/DrozdimateDb/DrozdimateDb.sqlproj`. Say that all projects in both databases have to be deleted first. Never publish it yourself. On "Not now", continue without tests that need the new schema, which from T010 on are all server tests that store a project, and say so in every summary (after T002)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Everything the stories share. **No user story can start before this phase is done.**

### Domain

- [X] T004 [P] Write in `src/Drozdimate.Domain.Tests/Projects/Risks/`: `RiskTextTests.cs`, `RiskDescriptionTests.cs`, `RiskResponseNoteTests.cs` and `RiskImpactMhTests.cs` (both sides of every limit, trimming, line breaks, decimals, codes, equality), and `RiskScalesTests.cs` (stored values, order, percentages and shares of `RiskLikelihood` and `RiskImpact`, values of `RiskResponse`, and the level of all 16 cells of FR-010, which also agree with the limits of 1 % and 3 % in `specs/012-project-risks/risk-texts.md`)
- [X] T005 Create in `src/Drozdimate.Domain/Projects/Risks/`: `RiskText.cs`, `RiskDescription.cs`, `RiskResponseNote.cs`, `RiskImpactMh.cs`, `RiskLikelihood.cs`, `RiskImpact.cs`, `RiskLevel.cs`, `RiskRating.cs` and `RiskResponse.cs` with the rules and codes of the table "Value objects and enumerations" of `data-model.md` (`ProjectRisk.Text`, `ProjectRisk.Description`, `ProjectRisk.ResponseNote`, `ProjectRisk.ImpactMh`, `ProjectRisk.Rating`, `ProjectRisk.Response`), built directly on the types of MartinDrozdik.DDD (after T004)
- [X] T006 Write in `src/Drozdimate.Domain.Tests/Projects/Risks/`: `RiskSamples.cs` with shared test data; `AddRisksTests.cs` (one, several in order, the 500th, the 501st and a batch over the limit change nothing, new list version, the project's own versions unchanged); `ChangeRiskTests.cs` (each value of FR-002 set, replaced and, where optional, removed, the others unchanged; new version of the risk; old version; unknown risk; list version unchanged); `LinkRiskTests.cs` (leaf, branch, any boundary type, replaced, removed, two risks to one entry, unknown entry; removing the work item, its parent, its area or the boundary clears the links and keeps the version of the risk) and `RisksLoadingTests.cs` (every method throws when the risks, or the lists it needs, are not loaded) (after T005)
- [X] T007 Create `ProjectRisk.cs` and `RiskList.cs` in `src/Drozdimate.Domain/Projects/Risks/` with the members of `data-model.md`, without `EffortIn` (`ProjectRisk.Position`, `ProjectRisk.Text`, `ProjectRisk.Description`, `ProjectRisk.Rating`, `ProjectRisk.ImpactMh`, `ProjectRisk.Response`, `ProjectRisk.ResponseNote`, `ProjectRisk.WorkItemId`, `ProjectRisk.BoundaryId`, `ProjectRisk.ConcurrencyToken`, `RiskList.MaxRisks`, `RiskList.ConcurrencyToken`). In `src/Drozdimate.Domain/Projects/Project.cs`, add `RiskList`, created in `Project.Create`, `AddRisks` and the eight methods that change one value, and let `RemoveWorkItem`, `RemoveBoundary` and `RemoveArea` clear the links. They return the removed links only from US6 on (after T006)

### Mapping and loading

- [X] T008 Create `RiskTextConversion.cs`, `RiskDescriptionConversion.cs`, `RiskResponseNoteConversion.cs` and `RiskImpactMhConversion.cs` in `src/Drozdimate.Infrastructure/Conversions/Projects/`, and `RiskListConfiguration.cs` and `ProjectRiskConfiguration.cs` in `src/Drozdimate.Infrastructure/Configurations/Projects/`. Map `Project.RiskList` in `ProjectConfiguration.cs` there without `AutoInclude`. All as in the "EF Core mapping" section of `data-model.md`; no `DbSet` (after T007)
- [X] T009 [P] Create `src/Drozdimate.Infrastructure/Databases/SqlForeignKeyViolation.cs` after the model of `SqlUniqueViolation.cs` there, with `src/Drozdimate.Server.Tests/Errors/SqlForeignKeyViolationTests.cs`: error 547 with each constraint name, another constraint, another error (R-05)
- [X] T010 In `src/Drozdimate.Business/Projects/ProjectLoading.cs`, add `ChangeRisksAsync` with the code `RiskListBusy` and a parameter for the other lists it loads, load the risks wherever the table "Loading per use case" of `data-model.md` asks for them, and treat a violation of one of the two foreign keys as a lost race, or as `ProjectAreasChanged` and `ProjectChanged` where nothing is repeated (R-05). Create `ProjectRiskLimits.cs` and `ProjectRiskErrorCodes.cs` in `src/Drozdimate.Business.Api/Projects/Risks/` (`data-model.md`: `ProjectRisk.Text`, `ProjectRisk.Description`, `ProjectRisk.ResponseNote`, `ProjectRisk.ImpactMh`, `RiskList.MaxRisks`). Use the new loading in `src/Drozdimate.Business/Projects/DeleteProjectCommand.cs`, `Areas/DeleteProjectAreaCommand.cs`, `WorkItems/DeleteProjectWorkItemCommand.cs` and `Boundaries/DeleteProjectBoundaryCommand.cs` there. Declare the 409 of `DeleteProject` in `src/Drozdimate.Server/Projects/ProjectsController.cs`. From T007 until then, these deletes fail (after T008, T009)
- [X] T011 Write `src/Drozdimate.Server.Tests/Projects/Risks/ProjectRiskMappingTests.cs` against SQL Server. **First** the order risks of the plan: deleting a linked work item, its parent, its area, a linked boundary, and a project with linked risks. Then a round trip of all values, a list that was not loaded is `null`, and the row "Database" of the test matrix. Create `src/Drozdimate.Server.Tests/Projects/TestRisk.cs` and let `ProjectTestData.cs` there create projects with risks through the domain. Move `src/Drozdimate.Server.Tests/Projects/Boundaries/RaceInterceptor.cs` to `src/Drozdimate.Server.Tests/Projects/RaceInterceptor.cs`, because risks need it too. **If one of the deletes fails, stop and ask the developer**: R-04 depends on it. The existing tests of areas, work items and boundaries pass unchanged (after T003, T010)

### Shared base for lists of texts

**These tasks change no behaviour.** `boundaryQueue.test.ts`, `BoundaryRow.test.tsx`, `NewBoundaryRow.test.tsx`, `projectBoundaries.test.tsx`, `workItemQueue.test.ts` and `projectWorkItems.test.tsx` in `src/frontend/src/features/projects/` pass after each of them without a change, apart from paths. **If a test has to change, stop and ask the developer.** All as in R-10.

- [X] T012 Move `pastedLines.ts` and `shortText.ts` with their tests from `src/frontend/src/features/projects/boundaries/` to `src/frontend/src/features/projects/textList/`, with the limits as parameters. Extract `textList.ts` from `boundaryList.ts`, and `pendingTexts.ts` from `pendingBoundaries.ts` and `boundaryRows.ts` there, with `textList.test.ts` for one group and for several
- [X] T013 Extract the abstract class `TextListQueue` from `src/frontend/src/features/projects/boundaries/boundaryQueue.ts` into `src/frontend/src/features/projects/textList/textListQueue.ts`. Types, moves from the menu and sources stay with boundaries (after T012)
- [X] T014 In `src/frontend/src/features/projects/components/`, extract `TextRow.tsx` from `BoundaryRow.tsx` with slots for more, and `NewTextRow.tsx` from `NewBoundaryRow.tsx`, with their styles. Give `DescriptionEditor.tsx` its label as a property. Rows stay memoised (after T013)
- [X] T015 Extract `src/frontend/src/features/projects/textList/useTextListPage.ts` from `src/frontend/src/features/projects/pages/ProjectBoundariesPage.tsx`: focus requests, open details, drafts, repeated clicks and stable actions. Collapsed groups stay with the page (after T014)

### Frontend logic

- [X] T016 [P] Create `src/frontend/src/features/projects/risks/riskScales.ts` with `riskScales.test.ts`: names, percentages, shares and explanations with the exact wording of FR-008, FR-009 and FR-018, and the levels of all cells of FR-010 against the limits of 1 % and 3 %
- [X] T017 [P] Add the limits of `ProjectRiskLimits` to `src/frontend/src/features/projects/limits.ts` and schemas for text, description, note and own impact, which reads its number with `parseDecimal`, to `src/frontend/src/features/projects/schemas.ts`, with cases in `schemas.test.ts` beside it; limits as in `data-model.md` (`ProjectRisk.Text`, `ProjectRisk.Description`, `ProjectRisk.ResponseNote`, `ProjectRisk.ImpactMh`, `RiskList.MaxRisks`)

### Shared components

- [X] T018 Add the pairs `--color-risk-low`, `--color-risk-medium` and `--color-risk-high`, each with its text color, to the light theme in `src/frontend/src/styles/tokens/themes/`, and their names to `light.test.ts` there and their contrast pairs to `src/frontend/src/storybook/foundations/contrastPairs.ts`. Leave `--color-level-1` to `-8` alone, they belong to the tree (R-12)
- [X] T019 [P] Add the tones `low`, `medium` and `high` to `src/frontend/src/components/ui/Badge/Badge.tsx` with the story of the contract (after T018)
- [X] T020 Build `MatrixTable.tsx` and `MatrixField.tsx` with styles, stories and `MatrixField.test.tsx` in `src/frontend/src/components/ui/Field/`, and export them there. Titles of both axes, percentages in the headings at every width, explanations in the headings or behind an (i) icon, colored cells that name their level, a mark on the picked cell besides its color, keys and names as in R-12. **Start with the story at 360 points**; if four columns do not fit, stop and ask the developer (FR-011; after T018)
- [X] T021 Build `ComboboxField.tsx` with styles, stories and `ComboboxField.test.tsx` in `src/frontend/src/components/ui/Field/` on Base UI `Combobox`, export it there, and bind it as `FormComboboxField` in `src/frontend/src/lib/forms/FormFields.tsx` and `useAppForm.ts` (R-13). Results are announced as in FR-020 (after T020, because both change the exports)
- [X] T022 [P] Give the options of `src/frontend/src/components/ui/Field/SelectField.tsx` an optional explanation, a second line in the open list only, with the story of the contract and cases in `SelectField.test.tsx` there. The source of a boundary looks and behaves as before (FR-018, R-17)

### Feature components

These take plain values as properties, because the generated API types appear only with the endpoints. Their stories are those of the contract.

- [X] T023 [P] Build `RiskRow.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/` on `TextRow` as in R-16. Level and effort are optional until US2, the response until US5 and the links until US6 (after T014, T016, T019)
- [X] T024 [P] Build `NewRiskRow.tsx` with stories and tests in `src/frontend/src/features/projects/components/` on `NewTextRow` (after T014, T017)
- [X] T025 [P] Build `RiskDetailsPanel.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/` as in R-17, the response as a `SelectField` with explanations. Every part except the description is optional until its story (after T014, T016, T017, T020, T021, T022)
- [X] T026 [P] Build `RiskReserveSummary.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/`, beside `EffortSummary`, also without any work item, with both messages for a reserve in which no risk counts (contract, "Texts"). The note behind the (i) icon is a property
- [X] T027 [P] Give `DeleteProjectAreaDialog.tsx` in `src/frontend/src/features/projects/components/` the number of risks, its loading state and a failed load with "Try again", with stories and tests (FR-022). Until T069, `ProjectAreaRow.tsx` there passes 0
- [X] T028 Create `src/frontend/src/features/projects/risks/riskTexts.tsx` with `riskTexts.test.tsx`, which compares it with `specs/012-project-risks/risk-texts.md`, and build `RisksExplained.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/` from it, `riskScales.ts` and `MatrixTable` (FR-029, R-20; after T016, T020)
- [X] T029 Add the story with 500 rows in a `SortableTree` to `src/frontend/src/features/projects/components/RiskRow.stories.tsx`, with the data of section 4 of `specs/012-project-risks/quickstart.md`, and measure opening, typing and dragging. Add the numbers to R-16 of `specs/012-project-risks/research.md`. If a goal of SC-009 is missed, stop and ask the developer (after T023)
- [X] T030 **Checkpoint C2**: ask the developer with `AskUserQuestion` to review the components listed in `specs/012-project-risks/contracts/frontend.md` in Storybook at desktop, tablet and phone widths, the matrix at 360 points first. Say that boundaries use the extracted rows now. Report the numbers of T029. Wait for approval (after T012 to T029)
  - All components approved on 2026-12-28
  - Left for later tasks: `RisksExplained.tsx` links to the risks by a plain address until the route exists (T040 and following); `ProjectAreaRow.tsx` passes 0 linked risks until T069

**Checkpoint**: schema published, all deletes proven, boundaries unchanged on the shared base, components approved. Stories can start.

---

## Phase 3: User Story 1 - List risks quickly (Priority: P1) 🎯 MVP

**Goal**: Members type or paste risks, correct, describe, duplicate and reorder them in place, and delete without fear.

**Independent Test**: In an empty project add three risks with the keyboard, paste four lines, correct one text, delete another and undo it,
duplicate one, reorder two, reload, and see eight risks in the expected order.

### Tests for User Story 1

- [X] T031 [P] [US1] Write `MoveRiskTests.cs`, `DuplicateRiskTests.cs`, `RemoveRiskTests.cs` and `RestoreRiskTests.cs` in `src/Drozdimate.Domain.Tests/Projects/Risks/`: every position, the same place, neighbor gone or the risk itself, version of the risk unchanged by a move; a copy with every value after the first, a middle and the last risk, refused at the limit; gaps closed; new id, former place, neighbors gone, missing work item, boundary and both reported, refused at the limit. Compare the properties of `ProjectRisk` with those of `DeletedRisk` and of a copy
- [X] T032 [P] [US1] Write in `src/Drozdimate.Server.Tests/Projects/Risks/`: `RiskScenario.cs`, `RiskActions.cs`, `GetProjectRisksTests.cs`, `AddProjectRisksTests.cs`, `ChangeProjectRiskTextTests.cs`, `DescribeProjectRiskTests.cs`, `MoveProjectRiskTests.cs`, `DuplicateProjectRiskTests.cs`, `DeleteProjectRiskTests.cs`, `RestoreProjectRiskTests.cs`, `ProjectRiskIdempotencyTests.cs`, `ProjectRisksAccessTests.cs`, and `RiskLikelihoodMappingTests.cs`, `RiskImpactMappingTests.cs` and `RiskResponseMappingTests.cs` from the rows "List", "Add", "Text, description, note" (without the note), "Place", "Duplicate", "Delete", "Restore", "Every change" and "Access" of the test matrix. `RiskActions.cs` holds one list of actions that later stories extend
- [X] T033 [P] [US1] Add the eight endpoints of T037 to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs`, a risk with every value and both links to `ProjectEndpointScenario.cs` beside it, and the risks to its `ReadStoredAsync`. Add the row "Project delete" of the test matrix to `DeleteProjectTests.cs` in the same folder
- [X] T034 [US1] Create `src/frontend/src/test/risksServer.ts` with the refusals and the idempotency key of the API for the actions of this story, and write `src/frontend/src/features/projects/projectRisks.test.tsx` with the scenarios of User Story 1 and its edge cases: empty list; rapid adding; pasting; editing, clearing, too long; description; delete and undo in mixed order, also after visiting another section and at the limit; duplicating, also with repeated clicks; moving by keyboard; conflict; deleted by someone else; list that cannot be loaded; leave guard; project gone; ended session; focus and announcements

### Implementation for User Story 1

- [X] T035 [US1] Create `DeletedRisk.cs` and `RestoredRisk.cs` in `src/Drozdimate.Domain/Projects/Risks/`, and add `MoveRisk`, `DuplicateRisk`, `RemoveRisk` and `RestoreRisk` to `src/Drozdimate.Domain/Projects/Project.cs` and `src/Drozdimate.Domain/Projects/Risks/RiskList.cs`, keeping `data-model.md` `ProjectRisk.Position`, `ProjectRisk.ConcurrencyToken` and `RiskList.MaxRisks` (after T031)
- [X] T036 [US1] Create in `src/Drozdimate.Business.Api/Projects/Risks/`: `RiskLikelihoodModel.cs`, `RiskImpactModel.cs`, `RiskResponseModel.cs`, `RiskRatingModel.cs`, `ProjectRiskModel.cs`, `ProjectRisksModel.cs`, `AddProjectRisksRequest.cs`, `ChangeProjectRiskTextRequest.cs`, `DescribeProjectRiskRequest.cs`, `MoveProjectRiskRequest.cs`, `DeletedProjectRiskModel.cs`, `RestoreProjectRiskRequest.cs` and `RestoredProjectRiskModel.cs` with the properties of `specs/012-project-risks/contracts/http-api.md` and validators for the shape only (`data-model.md`: `ProjectRisk.Rating`, `ProjectRisk.Response`, and `RiskList.MaxRisks` for the number of texts). Values that may be `null` are required all the same
- [X] T037 [US1] Create in `src/Drozdimate.Business/Projects/Risks/`: `ProjectRiskMapping.cs`, `GetProjectRisksQuery.cs`, `AddProjectRisksCommand.cs`, `ChangeProjectRiskTextCommand.cs`, `DescribeProjectRiskCommand.cs`, `MoveProjectRiskCommand.cs`, `DuplicateProjectRiskCommand.cs`, `DeleteProjectRiskCommand.cs` and `RestoreProjectRiskCommand.cs`, loading only what the table "Loading per use case" of `data-model.md` allows. The query includes the risks by name, because it ignores automatic includes. Register them in `src/Drozdimate.Business/ServiceExtensions.cs`. Create `src/Drozdimate.Server/Projects/ProjectRisksController.cs` with these eight actions and every status of `specs/012-project-risks/contracts/http-api.md`. Build and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T010, T032, T033, T035, T036)
- [X] T038 [US1] Add the types to `src/frontend/src/features/projects/api/types.ts`, `risks` to `projectKeys.ts` and `projectRisksQuery` to `projectQueries.ts`, and create `riskRequests.ts` in the same folder (after T037)
- [X] T039 [US1] Create `riskQueue.ts` with `riskQueue.test.ts`, `pendingRisks.ts`, `riskMessages.ts`, `risksContext.ts` and `RisksProvider.tsx` in `src/frontend/src/features/projects/risks/` on `TextListQueue`: add, text, description, move, duplicate, remove, restore and "Save as new risk". Mount the provider in `src/frontend/src/features/projects/pages/ProjectLayout.tsx` inside `BoundariesProvider` (after T013, T038)
- [X] T040 [US1] Add `risks` to `src/frontend/src/features/projects/sections.ts` and `components/ProjectSectionMenu.tsx` there, between Work items and Settings, and the route with loader, breadcrumb and pending text of the contract to `src/frontend/src/app/router/routes.tsx`, with cases in `src/frontend/src/app/router/breadcrumbs.test.tsx` and `src/frontend/src/features/projects/projectSectionMenu.test.tsx`. Build `src/frontend/src/features/projects/pages/ProjectRisksPage.tsx` with styles on `useTextListPage` and a flat `SortableTree`, with the details holding the description. Export it from `src/frontend/src/features/projects/index.ts` (after T015, T030, T034, T039)

**Checkpoint**: quickstart K1 to K3 pass.

---

## Phase 4: User Story 2 - Rate a risk in the matrix (Priority: P1)

**Goal**: Two actions turn a note into something that can be compared.

**Independent Test**: In a project with an expected effort of 1000.0 MH, pick Possible and Major for a risk and see the level High, an impact of 100 MH and an expected
extra effort of 40.0 MH on the row. Reload and see the same.

### Tests for User Story 2

- [X] T041 [P] [US2] Write `src/Drozdimate.Domain.Tests/Projects/Risks/RiskEffortTests.cs` with every row of FR-015 and a project estimated with 0 MH
- [X] T042 [P] [US2] Write `RateProjectRiskTests.cs` in `src/Drozdimate.Server.Tests/Projects/Risks/` from the row "Rating" of the test matrix. Add the action to `RiskActions.cs` there and to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs`
- [X] T043 [US2] Add the scenarios of User Story 2 to `src/frontend/src/features/projects/projectRisks.test.tsx` and the action to `src/frontend/src/test/risksServer.ts`: rating by mouse and by keyboard, replaced, removed; MH in the headings; nothing estimated and estimated with 0; a new estimate changes the row; a refused rating goes back with a message; work items that cannot be loaded. Add the "Risks" part and its address to `src/frontend/src/features/projects/projectSettings.test.tsx`

### Implementation for User Story 2

- [X] T044 [US2] Create `src/Drozdimate.Domain/Projects/Risks/RiskEffort.cs` and add `EffortIn` to `src/Drozdimate.Domain/Projects/Risks/ProjectRisk.cs` by the table in `data-model.md` (`ProjectRisk.Rating`, `ProjectRisk.ImpactMh`; after T041)
- [X] T045 [US2] Create `RateProjectRiskRequest.cs` in `src/Drozdimate.Business.Api/Projects/Risks/`, whose `rating` is required but may be `null` (`data-model.md`: `ProjectRisk.Rating`), and `RateProjectRiskCommand.cs` in `src/Drozdimate.Business/Projects/Risks/`. Register it in `src/Drozdimate.Business/ServiceExtensions.cs`, add `PUT /{riskId}/rating` to `src/Drozdimate.Server/Projects/ProjectRisksController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T042)
- [X] T046 [P] [US2] Create `src/frontend/src/features/projects/risks/riskEffort.ts` with `riskEffort.test.ts` (impact and expected extra effort, every row of FR-015, texts of the numbers as in FR-016) and `src/frontend/src/features/projects/workItems/useProjectEffort.ts` with its test: known, nothing estimated, loading, failed, and with changes on their way (R-09, R-15)
- [X] T047 [US2] Add the rating to `src/frontend/src/features/projects/api/riskRequests.ts` and, with tests, `rate` to `riskQueue.ts` and `pendingRisks.ts` in `src/frontend/src/features/projects/risks/`: stored at once, two quick picks merge, a refused one goes back (after T045)
- [X] T048 [US2] Connect the matrix, level and effort in `src/frontend/src/features/projects/pages/ProjectRisksPage.tsx`, and make level and effort required in `src/frontend/src/features/projects/components/RiskRow.tsx`. Only rows whose number changed render again (R-16; after T043, T046, T047)
- [X] T049 [US2] Show `RisksExplained` in `src/frontend/src/features/projects/pages/ProjectSettingsPage.tsx` between "Estimation" and the danger area, with the id `risks` among its linked parts, and link to it from the details of a risk (FR-029; after T028, T043, T046)

**Checkpoint**: quickstart K4 to K6 pass, K5 without the reserve, and K18 from the details. The P1 scope is done.

---

## Phase 5: User Story 3 - Enter a known impact (Priority: P2)

**Goal**: A known number replaces the share of the matrix.

**Independent Test**: For the risk of User Story 2 enter 120 MH, see an expected extra effort of 48.0 MH, remove the number and see 40.0 MH again.

### Tests for User Story 3

- [X] T050 [P] [US3] Write `SetProjectRiskImpactMhTests.cs` in `src/Drozdimate.Server.Tests/Projects/Risks/` from the row "Own impact" of the test matrix. Add the action to `RiskActions.cs` there and to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs`
- [X] T051 [US3] Add the scenarios of User Story 3 to `src/frontend/src/features/projects/projectRisks.test.tsx` and the action to `src/frontend/src/test/risksServer.ts`: set, 0, both decimal separators, cleared, Enter and Escape, not allowed, without a rating, a failed store that keeps the text, conflict

### Implementation for User Story 3

- [X] T052 [US3] Create `SetProjectRiskImpactMhRequest.cs` in `src/Drozdimate.Business.Api/Projects/Risks/`, whose `impactMh` is required but may be `null` (`data-model.md`: `ProjectRisk.ImpactMh`), and `SetProjectRiskImpactMhCommand.cs` in `src/Drozdimate.Business/Projects/Risks/`. Register it in `src/Drozdimate.Business/ServiceExtensions.cs`, add `PUT /{riskId}/impact-mh` to `src/Drozdimate.Server/Projects/ProjectRisksController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T050)
- [X] T053 [US3] Add the change to `src/frontend/src/features/projects/api/riskRequests.ts` and, with tests, `setImpactMh` to `riskQueue.ts` and `pendingRisks.ts` in `src/frontend/src/features/projects/risks/` as a typed value, and connect the field in `src/frontend/src/features/projects/pages/ProjectRisksPage.tsx` (R-17; after T051, T052)

**Checkpoint**: quickstart K7 and K8 pass, K8 without the reserve.

---

## Phase 6: User Story 4 - See the risk reserve (Priority: P2)

**Goal**: One number says how much effort to keep aside, and what it leaves out.

**Independent Test**: Create the risks of the table in FR-015 and compare every number and the reserve.

### Tests for User Story 4

- [X] T054 [P] [US4] Write `src/Drozdimate.Domain.Tests/Projects/Risks/RiskReserveTests.cs`: 107.5 MH with 1 of 6 not rated, exact values instead of rounded ones, no risks, none rated, nothing estimated, and that `CalculateEffort` gives the same with and without risks (FR-016)
- [X] T055 [US4] Add the scenarios of User Story 4 to `src/frontend/src/features/projects/projectRisks.test.tsx`: the reserve beside the expected effort, both reasons why risks do not count, both messages when none counts, a changed estimate, the note with its link, work items loading and failed; and to `src/frontend/src/features/projects/projectWorkItems.test.tsx` that its numbers are the same with and without risks

### Implementation for User Story 4

- [X] T056 [US4] Create `src/Drozdimate.Domain/Projects/Risks/RiskReserve.cs` and add `CalculateRiskReserve` to `src/Drozdimate.Domain/Projects/Project.cs` as in `data-model.md` (after T044, T054)
- [X] T057 [US4] Add the reserve with the numbers of risks that do not count to `src/frontend/src/features/projects/risks/riskEffort.ts` with the same cases in `riskEffort.test.ts`, and show `RiskReserveSummary` above the list in `src/frontend/src/features/projects/pages/ProjectRisksPage.tsx`, with the note from `riskTexts.tsx` that links to Settings (after T028, T048, T055)

**Checkpoint**: quickstart K5, K8, K9 and K18 pass.

---

## Phase 7: User Story 5 - Plan a response (Priority: P2)

**Goal**: The list says what the team does about each risk.

**Independent Test**: Choose "Reduce" with a note, reload, see "Reduce" on the row and the note in the details, and see that no number changed.

### Tests for User Story 5

- [X] T058 [P] [US5] Write `RespondToProjectRiskTests.cs` and `NoteProjectRiskResponseTests.cs` in `src/Drozdimate.Server.Tests/Projects/Risks/` from the rows "Response" and "Text, description, note" of the test matrix. Add both actions to `RiskActions.cs` there and to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs`
- [X] T059 [US5] Add the scenarios of User Story 5 to `src/frontend/src/features/projects/projectRisks.test.tsx` and the two actions to `src/frontend/src/test/risksServer.ts`: chosen, removed with the note staying, no number changes, a refused choice, a note over the limit and one that could not be stored

### Implementation for User Story 5

- [X] T060 [US5] Create `RespondToProjectRiskRequest.cs`, whose `response` is required but may be `null`, and `NoteProjectRiskResponseRequest.cs` in `src/Drozdimate.Business.Api/Projects/Risks/` (`data-model.md`: `ProjectRisk.Response`, `ProjectRisk.ResponseNote`), and `RespondToProjectRiskCommand.cs` and `NoteProjectRiskResponseCommand.cs` in `src/Drozdimate.Business/Projects/Risks/`. Register them in `src/Drozdimate.Business/ServiceExtensions.cs`, add `PUT /{riskId}/response` and `PUT /{riskId}/response-note` to `src/Drozdimate.Server/Projects/ProjectRisksController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T058)
- [X] T061 [US5] Add both changes to `src/frontend/src/features/projects/api/riskRequests.ts` and, with tests, `respond` and `noteResponse` to `riskQueue.ts` and `pendingRisks.ts` in `src/frontend/src/features/projects/risks/`. Connect them in `src/frontend/src/features/projects/pages/ProjectRisksPage.tsx`, and make the response required in `src/frontend/src/features/projects/components/RiskRow.tsx` (after T059, T060)

**Checkpoint**: quickstart K10 passes.

---

## Phase 8: User Story 6 - Link a risk to its cause or its work (Priority: P3)

**Goal**: A risk leads to the assumption it comes from and to the work it would hit.

**Independent Test**: Link a risk to a work item on level 3 and to an assumption, reload, follow both links, delete the work item, see the risk without the link, undo the
delete and see the link again.

### Tests for User Story 6

- [X] T062 [P] [US6] Extend `RestoreWorkItemsTests.cs` and `RemoveWorkItemTests.cs` in `src/Drozdimate.Domain.Tests/Projects/WorkItems/`, and `RestoreBoundaryTests.cs` and `RemoveBoundaryTests.cs` in `src/Drozdimate.Domain.Tests/Projects/Boundaries/`: the removed links are named, also of a whole branch; they return with the new ids; a risk that is gone or has another link by then; foreign ids ignored; version of the risk unchanged; a duplicate of the entry has no links (FR-021, FR-023)
- [X] T063 [P] [US6] Write `LinkProjectRiskToWorkItemTests.cs` and `LinkProjectRiskToBoundaryTests.cs` in `src/Drozdimate.Server.Tests/Projects/Risks/` from the row "Work item, boundary" of the test matrix, with an entry of another project and, through `RaceInterceptor`, the race against the delete of the entry in both orders; the same race for a restore in `RestoreProjectRiskTests.cs` (R-05). Add both actions to `RiskActions.cs` there and to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs`
- [X] T064 [P] [US6] Add the rows "Work item delete and restore", "Boundary delete and restore" and "Area delete" of the test matrix to `DeleteProjectWorkItemTests.cs` and `RestoreProjectWorkItemsTests.cs` in `src/Drozdimate.Server.Tests/Projects/WorkItems/`, `DeleteProjectBoundaryTests.cs` and `RestoreProjectBoundaryTests.cs` in `src/Drozdimate.Server.Tests/Projects/Boundaries/`, and `DeleteProjectAreaTests.cs` in `src/Drozdimate.Server.Tests/Projects/Areas/`
- [X] T065 [US6] Add the scenarios of User Story 6 to `src/frontend/src/features/projects/projectRisks.test.tsx` and the links to `risksServer.ts`, `workItemsServer.ts` and `boundariesServer.ts` in `src/frontend/src/test/`: finding a work item by a part of its name, with and without accents, and its place; boundaries by type; refused link; no entries; lists that cannot be loaded; unknown id; renamed entry; undo without links. Extend `projectWorkItems.test.tsx`, `projectBoundaries.test.tsx` and `projectAreas.test.tsx` in `src/frontend/src/features/projects/`: undo sends the links, an entry from the address is expanded and focused, and the number of risks in the dialog with none, one, several and a failed load

### Implementation for User Story 6

- [X] T066 [US6] Create `src/Drozdimate.Domain/Projects/Risks/RiskLink.cs`, add the links to `src/Drozdimate.Domain/Projects/WorkItems/DeletedWorkItems.cs` and `src/Drozdimate.Domain/Projects/Boundaries/DeletedBoundary.cs`, and return and restore them in `src/Drozdimate.Domain/Projects/Project.cs`, keeping `data-model.md` `ProjectRisk.WorkItemId`, `ProjectRisk.BoundaryId` and `ProjectRisk.ConcurrencyToken` (R-06; after T062)
- [X] T067 [US6] Create `LinkProjectRiskToWorkItemRequest.cs` and `LinkProjectRiskToBoundaryRequest.cs` in `src/Drozdimate.Business.Api/Projects/Risks/`, whose ids are required but may be `null` (`data-model.md`: `ProjectRisk.WorkItemId`, `ProjectRisk.BoundaryId`), and `LinkProjectRiskToWorkItemCommand.cs` and `LinkProjectRiskToBoundaryCommand.cs` in `src/Drozdimate.Business/Projects/Risks/`. Create `RiskLinkModel.cs` in `src/Drozdimate.Business.Api/Projects/Risks/`, and add the links to `DeletedWorkItemsModel.cs` and `RestoreWorkItemsRequest.cs` in `src/Drozdimate.Business.Api/Projects/WorkItems/`, to `DeletedProjectBoundaryModel.cs` and `RestoreProjectBoundaryRequest.cs` in `src/Drozdimate.Business.Api/Projects/Boundaries/`, and to the mappings and commands of both in `src/Drozdimate.Business/Projects/`. Register the commands in `src/Drozdimate.Business/ServiceExtensions.cs`, add `PUT /{riskId}/work-item` and `PUT /{riskId}/boundary` to `src/Drozdimate.Server/Projects/ProjectRisksController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T063, T064, T066)
- [X] T068 [US6] Let `src/frontend/src/features/projects/changes/changeQueue.ts` tell which id an entry has now, keep the removed links in the copies of `src/frontend/src/features/projects/workItems/deletedWorkItems.ts`, `workItemQueue.ts` there and `src/frontend/src/features/projects/boundaries/boundaryQueue.ts`, and connect the three queues in `src/frontend/src/features/projects/risks/RisksProvider.tsx`: ids replaced in both directions, risks loaded again after a delete or undo of an entry. An undo on its way keeps its request. Test all four orders of deleting and restoring a risk and its entry in `riskQueue.test.ts` there: two keep the link, two lose it as accepted (R-06, R-11; after T067)
- [X] T069 [US6] Create `src/frontend/src/features/projects/risks/riskLinks.ts` with `riskLinks.test.ts` (names, places, options, items of an area on every level, unknown ids, which load the lists again once). Pass the number of risks, read when the dialog opens, through `src/frontend/src/features/projects/pages/ProjectAreasPage.tsx` and `src/frontend/src/features/projects/components/ProjectAreaRow.tsx`, and load the risks again after the delete in `src/frontend/src/features/projects/api/useDeleteProjectArea.ts` (R-14, FR-022; after T065, T067)
- [X] T070 [US6] Create `src/frontend/src/features/projects/hooks/useRevealFromHash.ts` and use it in `ProjectWorkItemsPage.tsx` for `#item-{id}` and in `ProjectBoundariesPage.tsx` for `#boundary-{id}`, both in `src/frontend/src/features/projects/pages/`: expand what hides the entry, scroll to it, focus its handle, once; an unknown id does nothing (R-14; after T065)
- [X] T071 [US6] Add both links to `src/frontend/src/features/projects/api/riskRequests.ts` and, with tests, `linkWorkItem` and `linkBoundary` to `riskQueue.ts` and `pendingRisks.ts` in `src/frontend/src/features/projects/risks/`; a refused link goes back and the offered entries are loaded again. Connect the two fields and the links of the row in `src/frontend/src/features/projects/pages/ProjectRisksPage.tsx`, and make the links required in `src/frontend/src/features/projects/components/RiskRow.tsx` and every part required in `RiskDetailsPanel.tsx` there (after T068, T069, T070)

**Checkpoint**: quickstart K11 to K14 and K16 pass.

---

## Phase 9: Test Project and Polish

**Purpose**: The seed, the measured goals and the final checks.

- [X] T072 [P] Add the situations of FR-024 to `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs`: the 11 risks in order, exact lengths, links, the table "Expected numbers" of `specs/012-project-risks/seed-risks.md` through `CalculateRiskReserve`, a second run. Add the same numbers to `src/frontend/src/features/projects/risks/riskEffort.test.ts`
- [X] T073 Create `src/Drozdimate.Business/Seeds/SeedRisk.cs`, put the risks of `specs/012-project-risks/seed-risks.md` into `src/Drozdimate.Business/Seeds/TestProject/TestProjectContent.cs` word for word, and add them through the domain in `TestProjectSeed.cs` there, after work items and boundaries. Linked entries are named by their path or text (after T072)
- [X] T074 [P] Mention risks in the card and the dialog in `src/frontend/src/features/admin/pages/AdminPage.tsx`, in the same text of `src/frontend/src/features/admin/components/SeedCard.stories.tsx`, and in `admin.test.tsx` and `components/SeedCard.test.tsx` of `src/frontend/src/features/admin/` where they name it
- [X] T075 Measure SC-009 in a production build with 500 stored risks, and deleting a work item among 1,000 with and without 500 risks, as in section 4 of `specs/012-project-risks/quickstart.md`. Add the numbers to R-07 and R-16 of `specs/012-project-risks/research.md`. If a goal is missed, stop and ask the developer (after T071)
- [X] T076 Run the scenarios K1 to K19 of `specs/012-project-risks/quickstart.md` and the manual checks of its section 4 that can be run in a browser: widths, colors, boundaries after the extraction, reduced motion, axe. List what is left for the developer: first use (SC-003), a real screen reader and a real touch device (after T073, T074)
- [X] T077 Compare the result with `specs/012-project-risks/spec.md` and the checklist for finished work in `.specify/memory/constitution.md`: no new `DbSet`, no `px`, no `any`, no leftover optional properties of `RiskRow.tsx` and `RiskDetailsPanel.tsx`, no unused code of the extraction. Review new comments and changed docs with `/stop-slop` (Principle VIII). Correct the design documents where the implementation differs (after T076)
- [X] T078 Run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001 (after T077)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: starts at once. T003 waits for the developer.
- **Foundational (Phase 2)**: the domain (T004 to T007) needs no database. The mapping tests (T011) need C1. The frontend part (T012 to T029) does not and can run
  beside the server part. C2 (T030) blocks every page.
- **User stories (Phases 3 to 8)**: need Phase 2.
- **Test Project and Polish (Phase 9)**: T072 and T073 need US2 and US4 for the expected numbers, T074 only Phase 2. The rest needs all stories.

### User Story Dependencies

```text
Setup ─> Foundational ─> US1 (list) ─┬─> US2 (matrix) ─> US3 (own impact) ─> US4 (reserve)
                                     ├─> US5 (response)
                                     └─> US6 (links)
```

- **US1** creates the controller, the queue and the page that all others extend.
- **US3** needs the matrix of US2, because an own impact replaces its number. **US4** needs the calculation of US2; without US3 it works for risks without an own impact.
- **US5** and **US6** need only US1.
- All stories change `ProjectRisksController.cs`, `riskQueue.ts`, `ProjectRisksPage.tsx` and `schema.d.ts`. One person does them one after the other.

### Within Each User Story

Tests first, then domain, contracts, commands and controller, generated types, queue, page.

### Parallel Opportunities

- Phase 1: T002 beside T001.
- Phase 2: the server part (T004 to T011, with T009 beside the domain) beside the frontend part. In the latter, T012 to T015 one after the other, and beside them T016,
  T017, T022, and T018 followed by T019 to T021. Then T023 to T027.
- US1: T031, T032 and T033.
- US2: T041 and T042; T046 beside T045.
- US6: T062, T063 and T064; T070 beside T068 and T069.
- Phase 9: T072 and T074.

---

## Parallel Example: Phase 2

```text
Task: "T012 to T015 extraction in textList/, one after the other"
Task: "T016 riskScales.ts in risks/"
Task: "T017 limits and schemas"
Task: "T018 tokens, then T019 Badge, T020 MatrixField and T021 ComboboxField"
Task: "T022 explanations in SelectField"
```

## Parallel Example: User Story 1

```text
Task: "T031 Domain tests for move, duplicate, remove and restore"
Task: "T032 Integration tests per action"
Task: "T033 Endpoints in the membership tests"
```

## Parallel Example: User Story 6

```text
Task: "T062 Domain tests for links that leave and return"
Task: "T063 Integration tests for both links and their races"
Task: "T064 Integration tests of the changed endpoints"
```

---

## Implementation Strategy

### MVP First

1. Phase 1 with checkpoint C1.
2. Phase 2 with checkpoint C2. The deletes (T011), the extraction (T012, T013) and the matrix at 360 points (T020) carry the biggest risk and come first in their part.
3. Phase 3 (US1). **Stop and validate**: the list works and survives every tested failure.

US2 has the same priority. The list is usable without it, but the matrix is the reason for the feature, so deliver both.

### Incremental Delivery

1. US1: list. 2. US2: matrix and its explanation. 3. US3: known impact. 4. US4: reserve. 5. US5: response. 6. US6: links. 7. Test project and polish.

Each story leaves the earlier ones working; run the tests of all finished stories at each checkpoint.

---

## Notes

- Agents never publish the database and never commit unless the developer asks.
- `src/frontend/src/lib/api/schema.d.ts` is generated, never edited.
- While the database is not published, say so in every summary.
- A task that says "stop and ask" uses `AskUserQuestion` and waits.
