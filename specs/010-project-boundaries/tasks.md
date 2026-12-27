---

description: "Task list for feature 010: Project Boundaries"
---

# Tasks: Project Boundaries

**Input**: Design documents from `specs/010-project-boundaries/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md),
[contracts/frontend.md](./contracts/frontend.md), [seed-boundaries.md](./seed-boundaries.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-016 to FR-019) and the constitution. Within a story, write the tests first and see them fail.

**No data migration**: no production data exists. No task writes a migration script or code for projects without a list of boundaries.
Projects are deleted before the publish (R-02).

**Organization**: Tasks are grouped by user story. The Setup phase holds the schema. The Foundational phase holds the domain core, the
mapping, the shared queue and all reviewed components, because the constitution orders both checkpoints (C1 database publish, C2
Storybook review) before any page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to (US1 to US4)
- Paths are relative to the repository root. `R-xx` refers to [research.md](./research.md).
- `data-model.md` is the source of every limit and constraint; tasks cite its fields instead of repeating them.
- "Test matrix" is the table in [contracts/http-api.md](./contracts/http-api.md#test-matrix); "contract" alone is
  [contracts/frontend.md](./contracts/frontend.md).

---

## Phase 1: Setup

**Purpose**: A known starting point and the published schema. No packages are added (R-01).

- [X] T001 Run the gates of `specs/004-project-areas/quickstart.md` section 5 on the unchanged code and note anything that already fails, so later failures can be told apart
- [X] T002 [P] Create `db/DrozdimateDb/projects/BoundaryList.sql` and `db/DrozdimateDb/projects/ProjectBoundary.sql` with the columns, checks, keys and indexes of the "Database" section of `data-model.md` (`BoundaryList.ProjectId`, `BoundaryList.ConcurrencyToken`, `ProjectBoundary.BoundaryListId`, `ProjectBoundary.Type`, `ProjectBoundary.Position`, `ProjectBoundary.Text`, `ProjectBoundary.Description`, `ProjectBoundary.SourceDocumentId`, `ProjectBoundary.ConcurrencyToken`). The key to the document has no cascade (R-04). List both in `db/DrozdimateDb/DrozdimateDb.sqlproj` after `ProjectDocument.sql`. Build the project
- [X] T003 **Checkpoint C1**: ask with `AskUserQuestion`: "Could you please publish the Local + Tests database?" with "I did it" and "Not now", for the project `db/DrozdimateDb/DrozdimateDb.sqlproj`. Say that all projects in both databases have to be deleted first. Never publish it yourself. On "Not now", continue without tests that need the new schema, which from T009 on are all server tests that store a project, and say so in every summary (after T002)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Everything the stories share. **No user story can start before this phase is done.**

### Domain

- [X] T004 [P] Move `src/Drozdimate.Domain/Projects/Documents/LineBreaks.cs` to `src/Drozdimate.Domain/Projects/LineBreaks.cs` with its namespace, and adjust its users `ProjectContext.cs`, `ProjectDocumentName.cs` and `ProjectDocumentOrigin.cs` in `src/Drozdimate.Domain/Projects/Documents/` (R-16). The existing tests stay unchanged
- [X] T005 Write in `src/Drozdimate.Domain.Tests/Projects/Boundaries/`: `BoundaryTextTests.cs` (both sides of the limit, trimming before counting, every kind of line break including the vertical tab, empty, codes, equality), `BoundaryDescriptionTests.cs` (both sides of the limit, kept as entered, empty) and `BoundaryTypeTests.cs` (stored values, order, heading and explanation with the exact wording of FR-011) (after T004)
- [X] T006 Create in `src/Drozdimate.Domain/Projects/Boundaries/`: `BoundaryText.cs`, `BoundaryDescription.cs` and `BoundaryType.cs` with the rules and codes of the "Value objects" table of `data-model.md` (`ProjectBoundary.Text`, `ProjectBoundary.Description`, `ProjectBoundary.Type`), built directly on `TextValueObject`, `TextRules` and `StaticEnumeration` of the library (R-19; after T005)
- [X] T007 Write in `src/Drozdimate.Domain.Tests/Projects/Boundaries/`: `BoundarySamples.cs` with shared test data, `AddBoundariesTests.cs` (one, several in order, the 500th, the 501st and a batch over the limit change nothing, all types count together, new list version, the project's own versions unchanged), `SetBoundarySourceTests.cs` (set, replaced, removed, outdated document, unknown document, old version, new versions of boundary and list) and `BoundariesLoadingTests.cs` (every method throws when the boundaries, or the documents it needs, are not loaded). In `src/Drozdimate.Domain.Tests/Projects/Documents/RemoveDocumentTests.cs`, add: the source is cleared in every type, the boundary's version stays, the list version is always renewed, also when no boundary has that source (R-03) (after T006)
- [X] T008 Create `ProjectBoundary.cs` and `BoundaryList.cs` in `src/Drozdimate.Domain/Projects/Boundaries/` with the members of `data-model.md` (`ProjectBoundary.Type`, `ProjectBoundary.Position`, `ProjectBoundary.Text`, `ProjectBoundary.Description`, `ProjectBoundary.SourceDocumentId`, `ProjectBoundary.ConcurrencyToken`, `BoundaryList.MaxBoundaries`, `BoundaryList.ConcurrencyToken`). In `src/Drozdimate.Domain/Projects/Project.cs`, add `BoundaryList`, created in `Project.Create`, `AddBoundaries` and `SetBoundarySource`, and let `RemoveDocument` clear the source (after T007)

### Mapping

- [X] T009 Create `BoundaryTextConversion.cs` and `BoundaryDescriptionConversion.cs` in `src/Drozdimate.Infrastructure/Conversions/Projects/`, and `BoundaryListConfiguration.cs` and `ProjectBoundaryConfiguration.cs` in `src/Drozdimate.Infrastructure/Configurations/Projects/`. Map `Project.BoundaryList` in `ProjectConfiguration.cs` there without `AutoInclude`. All as in the "EF Core mapping" section of `data-model.md`; no `DbSet` (after T008)
- [X] T010 Write `src/Drozdimate.Server.Tests/Projects/Boundaries/ProjectBoundaryMappingTests.cs` against SQL Server. **First** the two order risks of the plan: deleting a document that is a source, and deleting a project with such a document. Then a round trip of all values, a list that was not loaded is `null`, and the row "Database" of the test matrix. Let `src/Drozdimate.Server.Tests/Projects/ProjectTestData.cs` create projects with boundaries through the domain. **If one of the two deletes fails, stop and ask the developer**: R-04 depends on it (after T003, T009)
- [X] T011 In `src/Drozdimate.Business/Projects/ProjectLoading.cs`, add loading with boundaries, `ChangeBoundariesAsync` with the code `BoundaryListBusy`, which also loads the documents where the table "Loading per use case" of `data-model.md` asks for them, and a variant of `ChangeDocumentsAsync` that also loads the boundaries. The part shared with `ChangeWorkBreakdownAsync` moves into one private method. Create `src/Drozdimate.Business.Api/Projects/Boundaries/ProjectBoundaryLimits.cs` and `src/Drozdimate.Business.Api/Projects/Boundaries/ProjectBoundaryErrorCodes.cs` (`data-model.md`: `ProjectBoundary.Text`, `ProjectBoundary.Description`, `BoundaryList.MaxBoundaries`). Let `src/Drozdimate.Business/Projects/Documents/DeleteProjectDocumentCommand.cs` use the new variant. From T008 until then, deleting a document fails. The existing tests of work items and documents pass unchanged (after T009; the tests need C1)

### Shared queue in the browser

**These tasks change no behaviour.** `workItemQueue.test.ts`, `WorkItemsProvider.test.tsx` and `projectWorkItems.test.tsx` in `src/frontend/src/features/projects/` pass after each of them without a change, apart from paths of renamed files.

- [X] T012 Extract the abstract class `ChangeQueue` from `src/frontend/src/features/projects/workItems/workItemQueue.ts` into `src/frontend/src/features/projects/changes/changeQueue.ts`, split as in the table of R-08. Move what `pendingWorkItems.ts` and `deletedWorkItems.ts` there hold in general terms. **If an existing test has to change, stop and ask the developer**
- [X] T013 Extract `src/frontend/src/features/projects/changes/useQueueLifecycle.ts` from `src/frontend/src/features/projects/workItems/WorkItemsProvider.tsx` (session hold, leave guard with the section's address as a parameter, project gone), and move the refetch after a new sign-in into `src/frontend/src/features/projects/workItems/SessionNotice.tsx`, which moves to `src/frontend/src/features/projects/changes/SessionNotice.tsx`. It exists once per project, so the refetch runs once with two queues (R-08; after T012)
- [X] T014 Turn `src/frontend/src/features/projects/workItems/useCollapsedWorkItems.ts` into `src/frontend/src/features/projects/changes/useCollapsedIds.ts` with its test. The storage key of work items stays, so collapsed areas survive the update (R-08; after T013)
- [X] T015 In `src/frontend/src/features/projects/components/`, rename `WorkItemUndoMenu` to `UndoDeleteMenu` with its stories and tests, take `FailureActions.tsx` out of `WorkItemRow.tsx` with the words for the field as a property, and take `DescriptionEditor.tsx` out of `WorkItemDescriptionPanel.tsx` (R-08; after T014)

### Frontend logic

- [X] T016 [P] Create `src/frontend/src/features/projects/boundaries/boundaryTypes.ts` with `boundaryTypes.test.ts`: order, headings, explanations and labels of the types with the exact wording of FR-011
- [X] T017 [P] Create `src/frontend/src/features/projects/boundaries/pastedLines.ts` with `pastedLines.test.ts`: every kind of line break, empty lines, every list mark of FR-020 including `o` with a tab but not with a space, a line with nothing but a bullet, numbers that count up and that do not ("1. 10. 2026"), only one mark removed, "-5 °C" and "3 languages" unchanged, lines that are too long, and the number of places left
- [X] T018 [P] Add the limits of `ProjectBoundaryLimits` to `src/frontend/src/features/projects/limits.ts` and schemas for the text and the description to `src/frontend/src/features/projects/schemas.ts`, with cases in `schemas.test.ts` beside it; limits as in `data-model.md` (`ProjectBoundary.Text`, `ProjectBoundary.Description`, `BoundaryList.MaxBoundaries`)

### Shared components

- [X] T019 [P] Build `src/frontend/src/components/ui/Field/SelectField.tsx` with styles, stories and `SelectField.test.tsx` on Base UI `Select`, export it from `Field.ts` and `index.ts` there, and bind it as `FormSelectField` in `src/frontend/src/lib/forms/FormFields.tsx` and `useAppForm.ts` (contract, `components/ui`)
- [X] T020 [P] Add `wrap` to `src/frontend/src/components/ui/InlineEdit/InlineEdit.tsx` and `src/frontend/src/components/ui/InlineEdit/InlineInput.tsx`, and `onPasteLines` to the latter, with the stories of the contract and cases in `InlineEdit.test.tsx`. Opening and closing do not change the height of the row (R-11, FR-007). Work items look and behave as before
- [X] T021 [P] Let `src/frontend/src/components/ui/SortableTree/SortableTreeParts.tsx` and `treeDrag.ts` there leave out every mention of levels with `maxDepth={1}`, in the drop area, announcements and instructions, with the flat stories of the contract in `SortableTree.stories.tsx`, by pointer and keyboard (R-10)
- [X] T022 [P] Add `close(id)` to `src/frontend/src/components/ui/Toast/useToast.ts` with a case in `Toast.test.tsx` (R-13)

### Feature components

These take plain values as properties, because the generated API types appear only with the endpoints. Their stories are those of the contract.

- [X] T023 [P] Build `BoundaryGroupHeading.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/` (after T016)
- [X] T024 Build `BoundaryRow.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/` as in R-12. The handle and the moves are optional until US2, the details and the source until US3 (after T015, T016, T020)
- [X] T025 [P] Build `NewBoundaryRow.tsx` with stories and tests in `src/frontend/src/features/projects/components/`. Several pasted lines go through `pastedLines.ts`, one line becomes text of the input (after T017, T018, T020)
- [X] T026 [P] Build `BoundaryDetailsPanel.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/` as in R-14 (after T015, T018, T019)
- [X] T027 [P] Give `DeleteProjectDocumentDialog.tsx` in `src/frontend/src/features/projects/components/` the number of boundaries, its loading state and a failed load with "Try again", with stories and tests (R-18). Until T055, `ProjectDocumentPage.tsx` passes 0
- [X] T028 [P] Replace `hasCurrentDocument` of `CopyContextButton.tsx` in `src/frontend/src/features/projects/components/` by `nothingToCopy`, with the new reason of the contract, stories and tests. `ProjectDocumentsPage.tsx` passes the same condition as before (R-17)
- [X] T029 Add the story with 500 rows in a `SortableTree` to `src/frontend/src/features/projects/components/BoundaryRow.stories.tsx`, with the data of SC-003, and measure opening, typing, collapsing and dragging, and whether scrolling jumps. Add the numbers to R-12 of `specs/010-project-boundaries/research.md`. If a goal is missed, stop and ask the developer (after T021, T023, T024)
- [X] T030 **Checkpoint C2**: ask the developer with `AskUserQuestion` to review the components listed in `specs/010-project-boundaries/contracts/frontend.md` in Storybook at desktop, tablet and phone widths, the row with 500 characters first. Say that work items use the changed `InlineEdit`, `SortableTree` and `UndoDeleteMenu` too. Report the numbers of T029. Wait for approval (after T012 to T029)

**Checkpoint**: schema published, both deletes proven, work items unchanged on the shared queue, components approved. Stories can start.

---

## Phase 3: User Story 1 - List boundaries quickly (Priority: P1) 🎯 MVP

**Goal**: Members type or paste three lists, correct them in place, and delete without fear.

**Independent Test**: In an empty project add three constraints with the keyboard, paste four lines as exclusions, correct one text, delete
another and undo it, reload, and see seven boundaries in the order they were entered.

### Tests for User Story 1

- [X] T031 [P] [US1] Write `ChangeBoundaryTextTests.cs`, `RemoveBoundaryTests.cs` and `RestoreBoundaryTests.cs` in `src/Drozdimate.Domain.Tests/Projects/Boundaries/`: new and old version, list version unchanged by a text; the gap closes, a complete copy; new id, former place, neighbors gone or in another type, first place, missing source reported, refused at the limit, and the comparison of the properties of `ProjectBoundary` and `DeletedBoundary` (R-07)
- [X] T032 [P] [US1] Write in `src/Drozdimate.Server.Tests/Projects/Boundaries/`: `BoundaryScenario.cs`, `BoundaryActions.cs`, `GetProjectBoundariesTests.cs`, `AddProjectBoundariesTests.cs`, `ChangeProjectBoundaryTextTests.cs`, `DeleteProjectBoundaryTests.cs`, `RestoreProjectBoundaryTests.cs`, `ProjectBoundaryIdempotencyTests.cs`, `ProjectBoundaryTypeMappingTests.cs` and `ProjectBoundariesAccessTests.cs` from the rows "List", "Add", "Text, description" (text only), "Delete", "Restore", "Every change" and "Access" of the test matrix. `BoundaryActions.cs` holds one list of actions that later stories extend. Cases that need a move follow in T041
- [X] T033 [P] [US1] Add the five endpoints of T037 to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs`, a boundary with a source to `ProjectEndpointScenario.cs` beside it, and the boundaries to its `ReadStoredAsync`, so the comparison of the membership tests sees every change. Add the row "Delete the project" of the test matrix to `DeleteProjectTests.cs` in the same folder
- [X] T034 [US1] Create `src/frontend/src/test/boundariesServer.ts` with the refusals and the idempotency key of the API for the actions of this story, and write `src/frontend/src/features/projects/projectBoundaries.test.tsx` with the scenarios of User Story 1 and its edge cases: empty and filled groups; rapid adding; pasting, also with too long lines, over the limit and with a lost answer; editing, clearing, too long; delete and undo in mixed order, also after visiting another section and at the limit; collapsing and reload; conflict; deleted by someone else; list that cannot be loaded; leave guard; project gone; ended session; focus and announcements

### Implementation for User Story 1

- [X] T035 [US1] Create `DeletedBoundary.cs` and `RestoredBoundary.cs` in `src/Drozdimate.Domain/Projects/Boundaries/`, and add `ChangeBoundaryText`, `RemoveBoundary` and `RestoreBoundary` to `src/Drozdimate.Domain/Projects/Project.cs` and `BoundaryList.cs`, keeping `data-model.md` `ProjectBoundary.Position`, `ProjectBoundary.ConcurrencyToken` and `BoundaryList.MaxBoundaries` (after T031)
- [X] T036 [P] [US1] Create in `src/Drozdimate.Business.Api/Projects/Boundaries/`: `ProjectBoundaryTypeModel.cs`, `ProjectBoundaryModel.cs`, `ProjectBoundariesModel.cs`, `AddProjectBoundariesRequest.cs`, `ChangeProjectBoundaryTextRequest.cs`, `DeletedProjectBoundaryModel.cs`, `RestoreProjectBoundaryRequest.cs` and `RestoredProjectBoundaryModel.cs` with the properties of `specs/010-project-boundaries/contracts/http-api.md` and validators for the shape only (`data-model.md`: `ProjectBoundary.Type`, `BoundaryList.MaxBoundaries` for the number of texts)
- [X] T037 [US1] Create in `src/Drozdimate.Business/Projects/Boundaries/`: `ProjectBoundaryMapping.cs`, `GetProjectBoundariesQuery.cs`, `AddProjectBoundariesCommand.cs`, `ChangeProjectBoundaryTextCommand.cs`, `DeleteProjectBoundaryCommand.cs` and `RestoreProjectBoundaryCommand.cs`, loading only what the table "Loading per use case" of `data-model.md` allows. The query includes the boundaries by name, because it ignores automatic includes. Register them in `src/Drozdimate.Business/ServiceExtensions.cs`. Create `src/Drozdimate.Server/Projects/ProjectBoundariesController.cs` with the list, add, text, delete and restore, with every status of `specs/010-project-boundaries/contracts/http-api.md`. Build and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T011, T032, T033, T035, T036)
- [X] T038 [US1] Add the types to `src/frontend/src/features/projects/api/types.ts`, `boundaries` to `projectKeys.ts` and `projectBoundariesQuery` to `projectQueries.ts`, and create `boundaryRequests.ts` in the same folder. Create `boundaryList.ts` with `boundaryList.test.ts` in `src/frontend/src/features/projects/boundaries/` with add, edit, remove and restore, undo in any order (after T037)
- [X] T039 [US1] Create `boundaryQueue.ts` with `boundaryQueue.test.ts`, `boundaryMessages.ts`, `boundariesContext.ts` and `BoundariesProvider.tsx` in `src/frontend/src/features/projects/boundaries/`: `add` with several rows, `changeText`, `remove` and `restore`. A refused add splits into one failed row per text, one with an unknown outcome stays together, one row can be edited before it is sent (R-05, R-09). Mount the provider in `src/frontend/src/features/projects/pages/ProjectLayout.tsx` inside `WorkItemsProvider` (after T013, T038)
- [X] T040 [US1] Add `boundaries` to `src/frontend/src/features/projects/sections.ts` and `components/ProjectSectionMenu.tsx` there, between Documents and Areas, and the route with loader, breadcrumb and pending text of the contract to `src/frontend/src/app/router/routes.tsx`, with cases in `src/frontend/src/app/router/breadcrumbs.test.tsx` and `src/frontend/src/features/projects/projectSectionMenu.test.tsx`. Build `src/frontend/src/features/projects/pages/ProjectBoundariesPage.tsx` with styles: groups, adding, pasting, editing, deleting, "Undo", collapsing, focus and announcements as in "Behaviour rules" of the contract. Export it from `src/frontend/src/features/projects/index.ts` (after T014, T030, T034, T039)

**Checkpoint**: quickstart B1 to B7, B18 without the move, B19 and B20 pass.

---

## Phase 4: User Story 2 - Resolve an assumption (Priority: P1)

**Goal**: An assumption gets its new group in two actions, and the member keeps their place in the list.

**Independent Test**: Move one of three assumptions with details to Constraints from its menu and another to Exclusions by dragging, reorder
two exclusions, reload, and see every text and detail unchanged in its new place. Until US3 is done, the details come from the test data.

### Tests for User Story 2

- [X] T041 [P] [US2] Write `MoveBoundaryTests.cs` in `src/Drozdimate.Domain.Tests/Projects/Boundaries/` for `MoveBoundary` and `ChangeBoundaryType`: every position within a type and into another, an empty type, gaps closed, the same place and the same type change nothing, neighbor gone, in another type or the boundary itself, the boundary's version stays. Write `MoveProjectBoundaryTests.cs` and `ChangeProjectBoundaryTypeTests.cs` in `src/Drozdimate.Server.Tests/Projects/Boundaries/` from the rows "Place" and "Type" of the test matrix, add both actions to `BoundaryActions.cs` there and to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs`, and the cases with a move to `ChangeProjectBoundaryTextTests.cs` and `RestoreProjectBoundaryTests.cs`
- [X] T042 [US2] Add the scenarios of User Story 2 to `src/frontend/src/features/projects/projectBoundaries.test.tsx` and the two actions to `src/frontend/src/test/boundariesServer.ts`: ten moves in a row from the menu with the keyboard only; focus on the next, the previous and the add action; one message at a time; a menu move that fails; keyboard moves within, between, into empty and into collapsed groups; refused neighbor; a move by someone else while the text is edited

### Implementation for User Story 2

- [X] T043 [US2] Add `MoveBoundary` and `ChangeBoundaryType` to `src/Drozdimate.Domain/Projects/Project.cs` and `src/Drozdimate.Domain/Projects/Boundaries/BoundaryList.cs`, keeping `data-model.md` `ProjectBoundary.Position`, `ProjectBoundary.Type` and `ProjectBoundary.ConcurrencyToken` (after T041)
- [X] T044 [US2] Create `MoveProjectBoundaryRequest.cs`, whose `afterBoundaryId` is required but may be `null`, and `ChangeProjectBoundaryTypeRequest.cs` in `src/Drozdimate.Business.Api/Projects/Boundaries/`, and `MoveProjectBoundaryCommand.cs` and `ChangeProjectBoundaryTypeCommand.cs` in `src/Drozdimate.Business/Projects/Boundaries/`. Register them in `src/Drozdimate.Business/ServiceExtensions.cs`, add `PUT /{boundaryId}/place` and `PUT /{boundaryId}/type` to `src/Drozdimate.Server/Projects/ProjectBoundariesController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (R-06; after T043)
- [X] T045 [US2] Add the moves to `src/frontend/src/features/projects/api/boundaryRequests.ts` and, with tests, to `boundaryList.ts` and `boundaryQueue.ts` in `src/frontend/src/features/projects/boundaries/`. The message of a menu move closes with the next move and with its own failure (R-13; after T044)
- [X] T046 [US2] Turn the groups of `src/frontend/src/features/projects/pages/ProjectBoundariesPage.tsx` into a `SortableTree` with `maxDepth={1}` and connect the menu of the row: focus after a menu move without scrolling, a drop on a collapsed group expands it, a menu move does not. Make the handle and the moves required in `BoundaryRow.tsx` (R-10, R-13; after T042, T045)

**Checkpoint**: quickstart B8, B9 and B18 pass. The P1 scope is done.

---

## Phase 5: User Story 3 - Add detail and source (Priority: P2)

**Goal**: A boundary explains itself and leads to the document it comes from.

**Independent Test**: Add a description and a source to a constraint, reload, read the description through the (i) icon, open the document from
the row, mark the document as outdated and see the mark on the row.

### Tests for User Story 3

- [X] T047 [P] [US3] Write `DescribeBoundaryTests.cs` in `src/Drozdimate.Domain.Tests/Projects/Boundaries/`: new and old version, the empty description, list version unchanged
- [X] T048 [P] [US3] Write `DescribeProjectBoundaryTests.cs` and `SetProjectBoundarySourceTests.cs` in `src/Drozdimate.Server.Tests/Projects/Boundaries/` from the rows "Text, description" and "Source" of the test matrix, with a document of another project and with the race against the delete of the document in both orders, where an interceptor deletes it between loading and saving; the same for a restore in `RestoreProjectBoundaryTests.cs` (R-03). Add both actions to `BoundaryActions.cs` there and to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs`. Add the row "Document delete" to `src/Drozdimate.Server.Tests/Projects/Documents/DeleteProjectDocumentTests.cs`, and the text stored after its source was deleted to `ChangeProjectBoundaryTextTests.cs`
- [X] T049 [US3] Add the scenarios of User Story 3 to `src/frontend/src/features/projects/projectBoundaries.test.tsx` and the two actions to `src/frontend/src/test/boundariesServer.ts`: details with description and source, popover, link and "outdated", removing the source, no documents, documents that cannot be loaded, a refused source, a source id that is not in the list, undo without the source, description over the limit, conflict, closing and focus. Add the number of boundaries in the dialog with none, one, several and a failed load to `src/frontend/src/features/projects/projectDocuments.test.tsx`

### Implementation for User Story 3

- [X] T050 [US3] Add `DescribeBoundary` to `src/Drozdimate.Domain/Projects/Project.cs` and `src/Drozdimate.Domain/Projects/Boundaries/BoundaryList.cs`, keeping `data-model.md` `ProjectBoundary.Description` and `ProjectBoundary.ConcurrencyToken` (after T047)
- [X] T051 [US3] Create `DescribeProjectBoundaryRequest.cs` and `SetProjectBoundarySourceRequest.cs`, whose `sourceDocumentId` is required but may be `null`, in `src/Drozdimate.Business.Api/Projects/Boundaries/`, and `DescribeProjectBoundaryCommand.cs` and `SetProjectBoundarySourceCommand.cs` in `src/Drozdimate.Business/Projects/Boundaries/` (`data-model.md`: `ProjectBoundary.SourceDocumentId`). Register them in `src/Drozdimate.Business/ServiceExtensions.cs`, add `PUT /{boundaryId}/description` and `PUT /{boundaryId}/source` to `src/Drozdimate.Server/Projects/ProjectBoundariesController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T048, T050)
- [X] T052 [US3] Add both changes to `src/frontend/src/features/projects/api/boundaryRequests.ts` and, with tests, `describe` and `setSource` to `boundaryList.ts` and `boundaryQueue.ts` in `src/frontend/src/features/projects/boundaries/`: text and description in a row, a refused source goes back and the documents are loaded again, "Save as new boundary" with description and source (after T051)
- [X] T053 [US3] Join the boundaries with the document list in `src/frontend/src/features/projects/boundaries/boundarySources.ts` with `boundarySources.test.ts`: name, "outdated", list not loaded, unknown id, which loads both lists again once (R-15; after T052)
- [X] T054 [US3] Connect `BoundaryDetailsPanel`, the (i) icon and the link of the source in `src/frontend/src/features/projects/pages/ProjectBoundariesPage.tsx`, and make the details and the source required in `BoundaryRow.tsx` (R-14; after T049, T053)
- [X] T055 [US3] Pass the number of boundaries from `projectBoundariesQuery`, read when the dialog opens, to `DeleteProjectDocumentDialog` in `src/frontend/src/features/projects/pages/ProjectDocumentPage.tsx`, and load the boundaries again after the delete in `src/frontend/src/features/projects/api/useDeleteProjectDocument.ts` (R-18; after T049, T052)

**Checkpoint**: quickstart B10 to B13 pass.

---

## Phase 6: User Story 4 - Use boundaries as AI context (Priority: P2)

**Goal**: An AI assistant knows what is given, assumed and excluded.

**Independent Test**: In a project with documents and boundaries of every type, copy the context and compare it with FR-013.

### Tests for User Story 4

- [X] T056 [P] [US4] Write `src/Drozdimate.Domain.Tests/Projects/Boundaries/BoundaryContextTests.cs` from "Text of the context" in `specs/010-project-boundaries/contracts/http-api.md`: the exact text of a fixed project; each group alone; empty values; an outdated source; only boundaries, only outdated documents, neither; descriptions, texts and names of documents that imitate headings, boundaries and marks, with every kind of line break. `ComposeContextTests.cs` in `src/Drozdimate.Domain.Tests/Projects/Documents/` keeps its expected texts, which proves that a project without boundaries gives the text of feature 009
- [X] T057 [P] [US4] Add the row "Context" of the test matrix with `boundaryCount` to `src/Drozdimate.Server.Tests/Projects/Documents/GetProjectContextTests.cs`
- [X] T058 [US4] Add the scenarios of User Story 4 to `src/frontend/src/features/projects/projectDocuments.test.tsx` and the count to `src/frontend/src/test/documentsServer.ts`: the message with and without boundaries, copying without documents, unavailable only when there is nothing to copy, boundaries that cannot be loaded with and without documents, and the text of the empty overview with its link

### Implementation for User Story 4

- [X] T059 [US4] Create `src/Drozdimate.Domain/Projects/Boundaries/BoundaryContext.cs`, and let `src/Drozdimate.Domain/Projects/Documents/ProjectContext.cs` and `ComposeContext` in `src/Drozdimate.Domain/Projects/Project.cs` include the boundaries, their count and the new meaning of `ProjectContextEmpty` (R-16; after T056)
- [X] T060 [US4] Add `BoundaryCount` to `src/Drozdimate.Business.Api/Projects/Documents/ProjectContextModel.cs`, include the boundaries by name in `src/Drozdimate.Business/Projects/Documents/GetProjectContextQuery.cs`, which ignores automatic includes, adjust the description of the action in `src/Drozdimate.Server/Projects/ProjectDocumentsController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T057, T059)
- [X] T061 [US4] In `src/frontend/src/features/projects/pages/ProjectDocumentsPage.tsx`, offer the action also without documents and pass `nothingToCopy` from both lists, loading the boundaries only while no document is current; use the new text of the empty overview with a link to Boundaries. Add the count to the message in `src/frontend/src/features/projects/components/CopyContextButton.tsx`. Texts as in "Texts" of the contract (R-17; after T058, T060)

**Checkpoint**: quickstart B15 and B16 pass with a project of your own.

---

## Phase 7: Test Project and Polish

**Purpose**: The seed, the measured goals and the final checks.

- [X] T062 [P] Add the situations of FR-009 to `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs`: counts per type, all four combinations of details, both kinds of sources, exact lengths, order, a second run
- [X] T063 Create `src/Drozdimate.Business/Seeds/SeedBoundary.cs`, put the 14 boundaries of `specs/010-project-boundaries/seed-boundaries.md` into `src/Drozdimate.Business/Seeds/TestProject/TestProjectContent.cs` word for word, and add them through the domain in `TestProjectSeed.cs` there. Sources are named by the document's name (after T062)
- [X] T064 [P] Mention boundaries in the card and the dialog in `src/frontend/src/features/admin/pages/AdminPage.tsx`, in the same text of `src/frontend/src/features/admin/components/SeedCard.stories.tsx`, and in `admin.test.tsx` and `components/SeedCard.test.tsx` of `src/frontend/src/features/admin/` where they name it
- [X] T065 Measure SC-003 in a production build with 500 stored boundaries, as in section 4 of `specs/010-project-boundaries/quickstart.md`, and add the numbers to R-12 of `specs/010-project-boundaries/research.md`. If a goal is missed, stop and ask the developer (after T054)
- [X] T066 Run the scenarios B1 to B21 of `specs/010-project-boundaries/quickstart.md`, except B17, which needs the developer's AI assistant, and the manual checks of its section 4 that can be run in a browser: widths, reduced motion, axe, and work items after the extraction. List what is left for the developer: B17, a real screen reader and a real touch device (after T061, T063, T064)
- [X] T067 Compare the result with `specs/010-project-boundaries/spec.md` and the checklist for finished work in `.specify/memory/constitution.md`: no new `DbSet`, no `px`, no `any`, no leftover optional properties of `BoundaryRow.tsx`, no unused code of the extraction. Review new comments and changed docs with `/stop-slop` (Principle VIII). Correct the design documents where the implementation differs (after T066)
- [X] T068 Run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001 (after T067)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: starts at once. T003 waits for the developer.
- **Foundational (Phase 2)**: the domain (T004 to T008) needs no database. The mapping tests (T010) need C1. The frontend part (T012 to T029) needs
  neither and can run beside the server part. C2 (T030) blocks every page.
- **User stories (Phases 3 to 6)**: need Phase 2.
- **Test Project and Polish (Phase 7)**: T062 to T064 need Phase 2 only, but B14 needs the pages. The rest needs all stories.

### User Story Dependencies

```text
Setup ─> Foundational ─> US1 (list) ─┬─> US2 (move)
                                     ├─> US3 (details, source)
                                     └─> US4 (context)
```

- **US1** creates the controller, the queue and the page that US2 and US3 extend.
- **US2** and **US3** do not need each other, but both change `Project.cs`, `ProjectBoundariesController.cs`, `boundaryQueue.ts` and
  `ProjectBoundariesPage.tsx`. One person does them one after the other.
- **US4** needs only the API and the query of US1 (T038).

### Within Each User Story

Tests first, then domain, contracts, commands and controller, generated types, queue, page.

### Parallel Opportunities

- Phase 2: the server part (T004 to T011) beside the frontend part (T012 to T029). Inside the latter, T012 to T015 one after the other, and beside
  them T016 to T022. Then T023 and T025 to T028.
- US1: T031, T032 and T033; T036 beside T035.
- US2, US3 and US4: the domain and server tests of a story beside each other. The stories themselves share `Project.cs`, `schema.d.ts` and frontend
  tests, so do them one after the other.
- Phase 7: T062 and T064.

---

## Parallel Example: Phase 2

```text
Task: "T016 boundaryTypes.ts in boundaries/"
Task: "T017 pastedLines.ts in boundaries/"
Task: "T019 SelectField in components/ui/Field"
Task: "T020 wrap in components/ui/InlineEdit"
Task: "T021 flat SortableTree"
Task: "T022 close(id) in components/ui/Toast"
```

## Parallel Example: User Story 1

```text
Task: "T031 Domain tests for text, remove and restore"
Task: "T032 Integration tests per action"
Task: "T033 Endpoints in the membership tests"
```

---

## Implementation Strategy

### MVP First

1. Phase 1 with checkpoint C1.
2. Phase 2 with checkpoint C2. The two deletes (T010) and the extraction (T012) carry the biggest risk and come first in their part.
3. Phase 3 (US1). **Stop and validate**: the three lists work and survive every tested failure.

US2 has the same priority. The lists are usable without it, but resolving assumptions is the reason to keep them apart, so deliver both.

### Incremental Delivery

1. US1: lists. 2. US2: resolving assumptions. 3. US3: details and sources. 4. US4: context for AI. 5. Test project and polish.

Each story leaves the earlier ones working; run the tests of all finished stories at each checkpoint.

---

## Notes

- Agents never publish the database and never commit unless the developer asks.
- `src/frontend/src/lib/api/schema.d.ts` is generated, never edited.
- While the database is not published, say so in every summary.
- A task that says "stop and ask" uses `AskUserQuestion` and waits.
