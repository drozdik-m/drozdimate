---

description: "Task list for feature 005: Work Items and Work Breakdown Structure"
---

# Tasks: Work Items and Work Breakdown Structure

**Input**: Design documents from `specs/005-work-items-wbs/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md),
[contracts/frontend.md](./contracts/frontend.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-032 to FR-035) and the constitution. Within a story, write the tests first and see
them fail.

**Organization**: Tasks are grouped by user story. The Foundational phase holds the schema, the breakdown skeleton,
idempotency keys, the read side, the client queue and all reviewed components, because the constitution orders both
checkpoints (C1 database publish, C2 Storybook review) before any page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: the user story the task belongs to (US1 to US6)
- Paths are relative to the repository root. `R-xx` refers to [research.md](./research.md).
- `data-model.md` is the source of every limit and constraint; tasks cite its fields instead of repeating them.

---

## Phase 1: Setup

**Purpose**: Prove the one unproven interaction before anything depends on it. No packages are added (R-01).

- [X] T001 Build a throwaway-quality story of a flat tree with keyboard moves (up/down one row, left/right one level) through the dnd-kit keyboard sensor's `offset` in `src/frontend/src/components/ui/SortableTree/SortableTree.stories.tsx`, with a browser `play` test. If the sensor cannot do it, let the handle process the arrow keys itself. Record the result in R-10 of `specs/005-work-items-wbs/research.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Everything the stories share. **No user story can start before this phase is done.**

### Database

- [X] T002 Add the schema `idempotency` to `db/DrozdimateDb/Security/Schemas.sql`
- [X] T003 [P] Create `db/DrozdimateDb/projects/WorkBreakdown.sql` with the columns, keys and cascade of `data-model.md` (`WorkBreakdown.Id`, `WorkBreakdown.ProjectId`, `WorkBreakdown.ConcurrencyToken`)
- [X] T004 [P] Create `db/DrozdimateDb/projects/ProjectWorkItem.sql` with the constraints, named checks and commented indexes of `data-model.md` (`ProjectWorkItem.Id`, `ProjectWorkItem.WorkBreakdownId`, `ProjectWorkItem.AreaId`, `ProjectWorkItem.ParentWorkItemId`, `ProjectWorkItem.Name`, `ProjectWorkItem.Description`, `ProjectWorkItem.Position`, `ProjectWorkItem.ConcurrencyToken`). Only the key to `WorkBreakdown` cascades (R-15)
- [X] T005 [P] Create `db/DrozdimateDb/idempotency/IdempotentRequest.sql` as in `data-model.md` (`IdempotentRequest.Id`, `IdempotentRequest.UserId`, `IdempotentRequest.Key`, `IdempotentRequest.Operation`, `IdempotentRequest.RequestHash`, `IdempotentRequest.Answer`, `IdempotentRequest.CreatedAt`)
- [X] T006 Add the three files and the `idempotency` folder to `db/DrozdimateDb/DrozdimateDb.sqlproj` (after T002, T003, T004, T005)
- [X] T007 **Checkpoint C1**: ask with `AskUserQuestion`: "Could you please publish the Local + Tests database?" with "I did it" and "Not now", for the project `db/DrozdimateDb/DrozdimateDb.sqlproj`. Mention that local projects from before this feature must be deleted (plan decision 12). Never publish it yourself. On "Not now", continue without tests that need the tables and say so in every summary

### Domain skeleton

- [X] T008 [P] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/WorkItemNameTests.cs`: accepted, trimmed, line breaks to spaces, empty, both sides of the length limit, equality
- [X] T009 [P] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/WorkItemDescriptionTests.cs`: empty, line breaks kept, both sides of the length limit, equality
- [X] T010 [P] Create `src/Drozdimate.Domain/Projects/WorkItems/WorkItemName.cs` as a `TextValueObject` with the rules and codes of `data-model.md` (`WorkItemName`, used by `ProjectWorkItem.Name`)
- [X] T011 [P] Create `src/Drozdimate.Domain/Projects/WorkItems/WorkItemDescription.cs` with the rules and code of `data-model.md` (`WorkItemDescription`, used by `ProjectWorkItem.Description`)
- [X] T012 Create `src/Drozdimate.Domain/Projects/WorkItems/ProjectWorkItem.cs` with the members of `data-model.md` (`ProjectWorkItem.Id`, `ProjectWorkItem.AreaId`, `ProjectWorkItem.ParentWorkItemId`, `ProjectWorkItem.Position`, `ProjectWorkItem.ConcurrencyToken`), a private constructor and `internal` factory and mutators (after T010, T011)
- [X] T013 Create `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs`: `WorkBreakdown.Id`, `WorkBreakdown.MaxItems`, `WorkBreakdown.MaxLevels`, `WorkBreakdown.Items` and `WorkBreakdown.ConcurrencyToken` of `data-model.md`, `IsBranch`, `LevelOf`, `CountInArea`, and private helpers for sibling order, subtree and height (after T012)
- [X] T014 Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/WorkBreakdownLoadingTests.cs`: a new project has an empty breakdown; `RemoveArea` throws `InvalidOperationException` when it is `null`. Every later domain task adds its method here
- [X] T015 Add `WorkBreakdown? WorkBreakdown` to `src/Drozdimate.Domain/Projects/Project.cs`, created in `Project.Create`, with one private accessor that throws when it is not loaded (R-02; after T013)
- [X] T016 [P] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/AddWorkItemTests.cs`: top level and child, order, unknown area or parent, parent in another area, item and level limits on both sides
- [X] T017 [P] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/WorkBreakdownTests.cs`: `IsBranch`, `LevelOf` and `CountInArea` on several levels and areas, for an empty breakdown and an unknown item (FR-007)
- [X] T018 Add `AddWorkItem` to `src/Drozdimate.Domain/Projects/Project.cs` and `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs`; the test data of all later tests needs it (after T015, T016, T017)
- [X] T019 Extend `src/Drozdimate.Domain.Tests/Projects/ProjectAreasTests.cs` for `RemoveArea` with an expected item count: equal, higher and lower than actual, items on several levels removed, both tokens changed. Existing calls get the new argument (after T018)
- [X] T020 Change `RemoveArea` in `src/Drozdimate.Domain/Projects/Project.cs` as in `data-model.md`, with the code `ProjectAreaWorkItemsChanged`, and pass a count of 0 from `src/Drozdimate.Business/Projects/Areas/DeleteProjectAreaCommand.cs` so the solution keeps compiling until T036 (after T019)

### Mapping and loading

- [X] T021 [P] Create `src/Drozdimate.Infrastructure/Conversions/Projects/WorkItemNameConversion.cs` and `src/Drozdimate.Infrastructure/Conversions/Projects/WorkItemDescriptionConversion.cs` (after T010, T011)
- [X] T022 Create `src/Drozdimate.Infrastructure/Configurations/Projects/WorkBreakdownConfiguration.cs` and `src/Drozdimate.Infrastructure/Configurations/Projects/ProjectWorkItemConfiguration.cs`, and map the 1:1 relation without `AutoInclude` in `src/Drozdimate.Infrastructure/Configurations/Projects/ProjectConfiguration.cs`, all as in the "EF Core mapping" section of `data-model.md` (after T015, T021)
- [X] T023 [P] Create `src/Drozdimate.Infrastructure/Idempotency/IdempotentRequest.cs` and `src/Drozdimate.Infrastructure/Idempotency/IdempotentRequestConfiguration.cs`, not an aggregate, without references to Drozdimate business types; lengths from `data-model.md` (`IdempotentRequest.Operation`, `IdempotentRequest.RequestHash`)
- [X] T024 [P] Create in `src/Drozdimate.Business.Api/Projects/WorkItems/`: `WorkItemLimits.cs`, `WorkItemErrorCodes.cs`, `ProjectWorkItemModel.cs` and `ProjectWorkItemsModel.cs`, with the fields of `data-model.md` (`WorkItemLimits.NameMaxLength`, `WorkItemLimits.DescriptionMaxLength`, `WorkItemLimits.MaxItems`, `WorkItemLimits.MaxLevels`; `ProjectWorkItemModel.Id`, `ProjectWorkItemModel.AreaId`, `ProjectWorkItemModel.ParentWorkItemId`, `ProjectWorkItemModel.Position`, `ProjectWorkItemModel.Name`, `ProjectWorkItemModel.Description`, `ProjectWorkItemModel.IsBranch`, `ProjectWorkItemModel.Version`; `ProjectWorkItemsModel.Items`), and add `ProjectAreaWorkItemsChanged` to `src/Drozdimate.Business.Api/Projects/Areas/ProjectAreaErrorCodes.cs`
- [X] T025 Extend `src/Drozdimate.Business/Projects/ProjectLoading.cs` with loading a project with its breakdown (member check, split query) and `ChangeWorkBreakdownAsync`: at most 3 attempts, change tracker cleared between them, then 409 `WorkBreakdownBusy` (R-05; after T022, T024)

### Idempotency keys (R-17)

- [X] T026 Create `src/Drozdimate.Business/Idempotency/IdempotencyKeys.cs`: look up person and key, compare the request hash, return the stored answer or add a new entry to the context; codes `IdempotencyKeyRequired` and `IdempotencyKeyReused` in `src/Drozdimate.Business.Api/Idempotency/IdempotencyErrorCodes.cs` (after T023)
- [X] T027 Use it inside every attempt of `ChangeWorkBreakdownAsync` in `src/Drozdimate.Business/Projects/ProjectLoading.cs`: member check first, then the key, then the change, one save. Treat a unique violation of the key (`SqlUniqueViolation`) as a lost race (after T025, T026)
- [X] T028 Create `src/Drozdimate.Server/Idempotency/IdempotencyKeyHeader.cs`, which reads the UUID or answers 400 `IdempotencyKeyRequired`, and an OpenAPI operation transformer in the same folder that documents the header as required, registered in `src/Drozdimate.Server/Program.cs`
- [X] T029 [P] Write `src/Drozdimate.Server.Tests/Idempotency/IdempotencyCleanupTaskTests.cs` (older than the retention deleted, newer kept, with `WithFakeTime`) and a `RecurringTaskSmokeTests` class in the same folder
- [X] T030 Create `src/Drozdimate.Business/Idempotency/IdempotencyCleanupTask.cs` (`IRecurringTask`) and validated options with the retention in `src/Drozdimate.Business/Idempotency/IdempotencyOptions.cs`; register them in `src/Drozdimate.Business/Options/OptionsServiceExtensions.cs` and `src/Drozdimate.Server/Program.cs`, hourly (after T023)

### Read side and deletes of areas and projects

- [X] T031 Extend `src/Drozdimate.Server.Tests/Projects/ProjectTestData.cs`: create a project with areas and a work item tree through the domain, read items untracked, send requests with an `Idempotency-Key`, and remove the test users' idempotency entries on clean-up (after T018, T022, T023)
- [X] T032 Write `src/Drozdimate.Server.Tests/Projects/WorkItems/GetProjectWorkItemsTests.cs` from the test matrix in `contracts/http-api.md` (after T031)
- [X] T033 Write `src/Drozdimate.Server.Tests/Projects/WorkItems/ProjectWorkItemsAccessTests.cs`: a theory over the controller's actions for 401, 403, outsider 404 and, for changes, missing `X-CSRF`. Every later endpoint task adds its action here (after T031)
- [X] T034 Create `src/Drozdimate.Business/Projects/WorkItems/GetProjectWorkItemsQuery.cs` and `src/Drozdimate.Business/Projects/WorkItems/ProjectWorkItemMapping.cs`, register the query in `src/Drozdimate.Business/ServiceExtensions.cs`, and create `src/Drozdimate.Server/Projects/ProjectWorkItemsController.cs` with `GET /` (after T025)
- [X] T035 Extend `src/Drozdimate.Server.Tests/Projects/DeleteProjectTests.cs` (items and breakdown gone through the API, and through a direct SQL delete, which verifies R-15) and `src/Drozdimate.Server.Tests/Projects/Areas/DeleteProjectAreaTests.cs` (count equal, higher, missing, too low). If the direct SQL delete is refused, delete items first in `ProjectTestData` and correct R-15 (after T031)
- [X] T036 Load with the breakdown in `src/Drozdimate.Business/Projects/DeleteProjectCommand.cs` and `src/Drozdimate.Business/Projects/Areas/DeleteProjectAreaCommand.cs`; replace the temporary 0 of T020 with a `workItemCount` in the command and in `DeleteAsync` in `src/Drozdimate.Server/Projects/ProjectAreasController.cs` (after T020, T025)
- [X] T037 Build the server and run `npm run generate:api` to update `src/frontend/src/lib/api/schema.d.ts` (after T034, T036). Repeat after every story's endpoints

### Frontend plumbing

- [X] T038 [P] Add `--color-level-1` to `--color-level-8` and `--color-branch-surface` to `src/frontend/src/styles/tokens/themes/_light.scss`, with the contrasts of FR-014 checked in `src/frontend/src/styles/tokens/themes/light.test.ts` and `src/frontend/src/storybook/foundations/contrastPairs.ts`
- [X] T039 [P] Create `src/frontend/src/lib/api/idempotency.ts` with `idempotency.test.ts`: creates keys; repeats a request without an answer or with a 5xx after 1 and 3 seconds with the same key, then reports the outcome as unknown; never repeats a 4xx (R-17)
- [X] T040 [P] Create `src/frontend/src/lib/api/sessionHold.ts` with `sessionHold.test.ts`, and use it in the 401 branch of `src/frontend/src/lib/api/client.ts` with cases in `src/frontend/src/lib/api/client.test.ts`: held, a 401 throws an `ApiError` and reports "session ended"; session ended, nothing but `GET /api/auth/me` is sent until the same person is confirmed; a 403 or 404 during a hold checks the person first; released, sign-in navigates as today (R-18)
- [X] T041 [P] Add the work item limits to `src/frontend/src/features/projects/limits.ts` and name and description schemas to `src/frontend/src/features/projects/schemas.ts`, with cases in `src/frontend/src/features/projects/schemas.test.ts`; values from `data-model.md` (`ProjectWorkItem.Name`, `ProjectWorkItem.Description`)
- [X] T042 Add `projectKeys.workItems` to `src/frontend/src/features/projects/api/projectKeys.ts`, `projectWorkItemsQuery` to `src/frontend/src/features/projects/api/projectQueries.ts` and the types to `src/frontend/src/features/projects/api/types.ts`; invalidate the query in `src/frontend/src/features/projects/api/useDeleteProjectArea.ts` (after T037)
- [X] T043 Create `src/frontend/src/features/projects/workItems/workItemTree.ts` with `workItemTree.test.ts`: flattening into rows with level, branch and counts over all levels (after T042). Each story adds its operation here
- [X] T044 Create `src/frontend/src/features/projects/workItems/workItemQueue.ts` with `workItemQueue.test.ts`: pending operations that outlive the page, one mutation scope, client keys resolved when sending, versions read when sending, revert or "Not saved" with frozen content when the outcome is unknown, a rename queued behind an add, refetch when the queue is empty, pause and continue (R-08, R-17; after T043, T039, T040)
- [X] T045 [P] Create `src/frontend/src/features/projects/workItems/useCollapsedWorkItems.ts` with a test: per project in `localStorage`, expanded by default, works without storage

### Shared components

- [X] T046 [P] Build `src/frontend/src/components/ui/InlineEdit/` (component, styles, stories, tests, index) as in `contracts/frontend.md` and R-13
- [X] T047 [P] Build `src/frontend/src/components/ui/Popover/` (component, styles, stories, tests, index) on Base UI, with the size limits of R-13
- [X] T048 [P] Build `src/frontend/src/components/ui/Tooltip/` (component, styles, stories, tests, index) on Base UI
- [X] T049 [P] Build `src/frontend/src/components/ui/Menu/` (component, styles, stories, tests, index) on Base UI
- [X] T050 [P] Extend `src/frontend/src/components/ui/Toast/` with `action` and `timeout`, a story and tests; the timer pauses while the toast is pointed at or focused
- [X] T051 [P] Create `src/frontend/src/components/ui/SortableTree/projectDrop.ts` with `projectDrop.test.ts`: levels allowed at a drop position (FR-021), first position in a group, height of the dragged subtree, collapsed branch and group
- [X] T052 Finish `src/frontend/src/components/ui/SortableTree/` (`Root`, `Group`, `Item`, `Handle`, styles, all stories of `contracts/frontend.md` with browser tests), including touch dragging only from the handle, scrolling near the edge and no animation with reduced motion (FR-023), moving code shared with `SortableList` to `src/frontend/src/components/ui/sortable/` and allowing dnd-kit imports there in `src/frontend/eslint.config.js` (after T001, T051)

### Feature components

- [X] T053 Build `src/frontend/src/features/projects/components/WorkItemRow.tsx` with styles, all stories of `contracts/frontend.md` (including sample number columns across levels) and tests: grid with a `cells` slot, level mark, lines, tint, hidden level text, actions, phone menu, touch sizes (R-12; after T046, T047, T048, T049, T052, T038)
- [X] T054 [P] Build `src/frontend/src/features/projects/components/NewWorkItemRow.tsx` with styles, stories and tests: Enter commits and continues, empty closes, blur stores, Escape discards (after T046, T041)
- [X] T055 [P] Build `src/frontend/src/features/projects/components/WorkItemDescriptionPanel.tsx` with styles, stories and tests on `useAppForm`: blur, close and Escape store; it stays open when that fails (after T041)
- [X] T056 [P] Build `src/frontend/src/features/projects/components/WorkItemAreaHeading.tsx` with styles, stories and tests
- [X] T057 [P] Build `src/frontend/src/features/projects/components/WorkItemUndoMenu.tsx` with styles, stories and tests, including an unavailable entry with its reason (after T049)
- [X] T058 [P] Build `src/frontend/src/features/projects/components/SessionEndedBanner.tsx` with styles, stories and tests
- [X] T059 [P] Extend `src/frontend/src/features/projects/components/DeleteProjectAreaDialog.tsx`, its stories and tests with the item count: none, some, loading, grown
- [X] T060 Add the only 1,000-row story, `WorkItemRow`s inside a `SortableTree`, to `src/frontend/src/features/projects/components/WorkItemRow.stories.tsx` and measure it against SC-004; record the numbers in R-11 of `specs/005-work-items-wbs/research.md` (after T053)
- [X] T061 **Checkpoint C2**: ask the developer with `AskUserQuestion` to review the components listed in `specs/005-work-items-wbs/contracts/frontend.md` in Storybook at desktop and phone widths, and report the numbers of T060. If SC-004 fails, ask about `@tanstack/react-virtual`. Wait for approval

**Checkpoint**: schema published, components approved, reading works. Stories can start.

---

## Phase 3: User Story 1 - List work quickly (Priority: P1) 🎯 MVP

**Goal**: Areas with their items, fast adding, in-place rename, collapsible areas.

**Independent Test**: In a project with areas, add ten items to one area with the keyboard only after the first click,
rename one, reload, and see all ten in order.

### Tests for User Story 1

- [X] T062 [P] [US1] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/RenameWorkItemTests.cs`: new token, outdated version, unknown item, breakdown token unchanged
- [X] T063 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/WorkItems/AddProjectWorkItemTests.cs` from the test matrix, including two simultaneous adds
- [X] T064 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/WorkItems/RenameProjectWorkItemTests.cs` from the test matrix
- [X] T065 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/WorkItems/WorkItemIdempotencyTests.cs` with the "Every change" row of the test matrix, driven by add and rename. Every later endpoint task adds its action here
- [X] T066 [US1] Create `src/frontend/src/features/projects/projectWorkItems.test.tsx` (MSW) with the scenarios of User Story 1, failed stores with "Retry" and "Discard", a lost answer to an add with text edited afterwards, both 409 cases, an item deleted by someone else, a server error after a stored add, renaming an item that is not stored yet, the leave guard with its 2-second wait, a deleted project and lost access ("This project no longer exists"), and the end of the session (same person; another person, with the page and its text kept)

### Implementation for User Story 1

- [X] T067 [US1] Add `RenameWorkItem` to `src/Drozdimate.Domain/Projects/Project.cs` and `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs` (after T062)
- [X] T068 [US1] Create `AddWorkItemRequest.cs` and `RenameWorkItemRequest.cs`, each with its validator, in `src/Drozdimate.Business.Api/Projects/WorkItems/` with the fields of `data-model.md` (`AddWorkItemRequest.AreaId`, `AddWorkItemRequest.ParentWorkItemId`, `AddWorkItemRequest.Name`, `RenameWorkItemRequest.Name`, `RenameWorkItemRequest.Version`), `AddProjectWorkItemCommand.cs` and `RenameProjectWorkItemCommand.cs` in `src/Drozdimate.Business/Projects/WorkItems/`, and register them in `src/Drozdimate.Business/ServiceExtensions.cs` (after T067)
- [X] T069 [US1] Add `POST /` and `PUT /{itemId}/name` to `src/Drozdimate.Server/Projects/ProjectWorkItemsController.cs` with the header and every status of `contracts/http-api.md`; extend the access tests; regenerate `src/frontend/src/lib/api/schema.d.ts` (after T068)
- [X] T070 [US1] Add the add and rename operations to `src/frontend/src/features/projects/workItems/workItemTree.ts` and `src/frontend/src/features/projects/workItems/workItemQueue.ts`, with mutation functions in `src/frontend/src/features/projects/api/workItemRequests.ts` and tests (after T069)
- [X] T071 [US1] Create `src/frontend/src/features/projects/workItems/WorkItemsProvider.tsx` with `WorkItemsProvider.test.tsx`: owns the queue and the unsaved-text state; mount it keyed by project in `src/frontend/src/features/projects/pages/ProjectLayout.tsx` (R-08; after T070)
- [X] T072 [US1] Add the optional `settle` callback (up to 2 seconds) to `src/frontend/src/features/projects/hooks/useUnsavedChangesGuard.ts` (R-09)
- [X] T073 [US1] Create `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx` with styles: loading, error with retry, no areas, headings, rows, adding, renaming, collapsing, "Load latest", "Save as new item", "This project no longer exists", focus. Show only the row actions whose story is done; US2 to US6 each show theirs (after T071, T072, T045, T061)
- [X] T074 [US1] Add the route `work-items` with its loader to `src/frontend/src/app/router/routes.tsx`, export the page in `src/frontend/src/features/projects/index.ts`, and add "Work items" between "Areas" and "Settings" in `src/frontend/src/features/projects/pages/ProjectLayout.tsx` (after T073)
- [X] T075 [US1] Activate the session hold in `src/frontend/src/features/projects/workItems/WorkItemsProvider.tsx` while text is unsaved or operations are pending, and show `SessionEndedBanner` in `src/frontend/src/features/projects/pages/ProjectLayout.tsx`; continue only for the same person. Add a case to `src/frontend/src/features/projects/projectAreas.test.tsx`: saving an area during a hold gets a 401, and the page and the row's values stay (R-18; after T074)
- [X] T076 [US1] Pass the item count from the work items query to the dialog and the request in `src/frontend/src/features/projects/components/DeleteProjectArea.tsx` and `src/frontend/src/features/projects/api/useDeleteProjectArea.ts`, and handle `ProjectAreaWorkItemsChanged`, with cases in `src/frontend/src/features/projects/projectAreas.test.tsx` (FR-030)

**Checkpoint**: quickstart W1 to W4, W6 (areas), W15, W17, W20 (without the undo part) and W22 pass.

---

## Phase 4: User Story 2 - Break work down into a tree (Priority: P1)

**Goal**: Children under items, levels, branches that collapse. The server part exists since User Story 1.

**Independent Test**: Add an item, two children and one grandchild; reload; see three levels, each with its own mark, and
tinted branches.

### Tests for User Story 2

- [X] T077 [P] [US2] Add to `src/Drozdimate.Server.Tests/Projects/WorkItems/AddProjectWorkItemTests.cs` that the list shows the parent as a branch (`isBranch`) after its first child; the other child cases exist since T063
- [X] T078 [US2] Add the scenarios of User Story 2 to `src/frontend/src/features/projects/projectWorkItems.test.tsx`, including "Add child" being unavailable on level 8 and on a row that is not stored yet

### Implementation for User Story 2

- [X] T079 [US2] Support a parent in the add operation and hide collapsed subtrees with their counts in `src/frontend/src/features/projects/workItems/workItemTree.ts`, with tests
- [X] T080 [US2] Wire "Add child", expanding on add, and collapsing branches in `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx` (after T079)

**Checkpoint**: quickstart W5 and W6 pass.

---

## Phase 5: User Story 3 - Delete without fear (Priority: P1)

**Goal**: One-click delete with undo for the whole visit.

**Independent Test**: Delete a branch with several levels and descriptions, undo, reload, and see the identical subtree
in its place.

### Tests for User Story 3

- [X] T081 [P] [US3] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/RemoveWorkItemTests.cs`: subtree gone, gap closed, returned copy complete, and a reflection test that the copy has every content property of `ProjectWorkItem` (R-06)
- [X] T082 [P] [US3] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/RestoreWorkItemsTests.cs`: same place, earlier siblings partly gone, parent gone or too deep, area gone, item limit, every invalid copy, id map
- [X] T083 [P] [US3] Write `src/Drozdimate.Server.Tests/Projects/WorkItems/DeleteProjectWorkItemTests.cs` from the test matrix, including a repeat that returns the copy again
- [X] T084 [P] [US3] Write `src/Drozdimate.Server.Tests/Projects/WorkItems/RestoreProjectWorkItemsTests.cs` from the test matrix
- [X] T085 [P] [US3] Write `src/frontend/src/features/projects/workItems/deletedWorkItems.test.ts`: undo in any order, undo of a parent before its child with new ids, entries of a deleted area
- [X] T086 [US3] Add the scenarios of User Story 3 to `src/frontend/src/features/projects/projectWorkItems.test.tsx`: message and menu, undo while the delete is being sent, undo from another section, switching sections while the delete is being sent, lost answer to a delete and to an undo, repeated clicks, focus, undo after the end of the session

### Implementation for User Story 3

- [X] T087 [US3] Create `DeletedWorkItems.cs` and `RestoredWorkItems.cs` in `src/Drozdimate.Domain/Projects/WorkItems/` with the members of `data-model.md` (`DeletedWorkItems.AreaId`, `DeletedWorkItems.ParentWorkItemId`, `DeletedWorkItems.PreviousSiblingIds`, `DeletedWorkItems.Items`, `RestoredWorkItems.AtTopLevel`, and its new items and id map), and add `RemoveWorkItem` and `RestoreWorkItems` to `src/Drozdimate.Domain/Projects/Project.cs` and `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs` (after T081, T082)
- [X] T088 [US3] Create `DeletedWorkItemsModel.cs`, `RestoredWorkItemsModel.cs` and `RestoreWorkItemsRequest.cs` with its validator in `src/Drozdimate.Business.Api/Projects/WorkItems/` with the fields of `data-model.md` (`DeletedWorkItemsModel.AreaId`, `DeletedWorkItemsModel.ParentWorkItemId`, `DeletedWorkItemsModel.PreviousSiblingIds`, `DeletedWorkItemsModel.Items`, the same four of `RestoreWorkItemsRequest`, `RestoredWorkItemsModel.Items`, `RestoredWorkItemsModel.Ids`, `RestoredWorkItemsModel.AtTopLevel`), `DeleteProjectWorkItemCommand.cs` and `RestoreProjectWorkItemsCommand.cs` in `src/Drozdimate.Business/Projects/WorkItems/`, and register them in `src/Drozdimate.Business/ServiceExtensions.cs` (after T087)
- [X] T089 [US3] Add `DELETE /{itemId}` and `POST /restore` to `src/Drozdimate.Server/Projects/ProjectWorkItemsController.cs`; extend the access and idempotency tests; regenerate `src/frontend/src/lib/api/schema.d.ts` (after T088)
- [X] T090 [US3] Create `src/frontend/src/features/projects/workItems/deletedWorkItems.ts` (after T085)
- [X] T091 [US3] Add remove and restore to `src/frontend/src/features/projects/workItems/workItemTree.ts`, `src/frontend/src/features/projects/workItems/workItemQueue.ts` and `src/frontend/src/features/projects/api/workItemRequests.ts`, with tests (after T089)
- [X] T092 [US3] Add the undo history to `src/frontend/src/features/projects/workItems/WorkItemsProvider.tsx`, with tests, and hold the session while it has entries (after T090, T091, T075)
- [X] T093 [US3] Wire delete, the undo message, `WorkItemUndoMenu`, protection against repeated clicks, and focus in `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx` (after T092)

**Checkpoint**: quickstart W7 to W10, W20, W21 and W23 pass.

---

## Phase 6: User Story 4 - Rearrange the tree (Priority: P2)

**Goal**: Move subtrees within, between and out of branches and areas, by mouse, touch and keyboard.

**Independent Test**: Move an item among its siblings, into another branch, to the top level and into another area, once by
mouse and once by keyboard; reload after each move.

### Tests for User Story 4

- [X] T094 [P] [US4] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/MoveWorkItemTests.cs`: every target kind, first and last place, same place without a new token, own subtree, level limit on both sides, missing parent or neighbor, area of the whole subtree
- [X] T095 [P] [US4] Write `src/Drozdimate.Server.Tests/Projects/WorkItems/MoveProjectWorkItemTests.cs` from the test matrix
- [X] T096 [US4] Add keyboard moves, a move without a message, a refused move and a refresh during a drag to `src/frontend/src/features/projects/projectWorkItems.test.tsx`

### Implementation for User Story 4

- [X] T097 [US4] Add `MoveWorkItem` to `src/Drozdimate.Domain/Projects/Project.cs` and `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs` (R-04; after T094)
- [X] T098 [US4] Create `src/Drozdimate.Business.Api/Projects/WorkItems/MoveWorkItemRequest.cs` with its validator and the fields of `data-model.md` (`MoveWorkItemRequest.AreaId`, `MoveWorkItemRequest.ParentWorkItemId`, `MoveWorkItemRequest.AfterItemId`), and `src/Drozdimate.Business/Projects/WorkItems/MoveProjectWorkItemCommand.cs`, registered in `src/Drozdimate.Business/ServiceExtensions.cs` (after T097)
- [X] T099 [US4] Add `PUT /{itemId}/place` to `src/Drozdimate.Server/Projects/ProjectWorkItemsController.cs`; extend the access and idempotency tests; regenerate `src/frontend/src/lib/api/schema.d.ts` (after T098)
- [X] T100 [US4] Add the move operation to `src/frontend/src/features/projects/workItems/workItemTree.ts`, `src/frontend/src/features/projects/workItems/workItemQueue.ts` and `src/frontend/src/features/projects/api/workItemRequests.ts`, with tests (after T099)
- [X] T101 [US4] Wire `SortableTree`, expanding the target and focus in `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx`; hold back refreshed lists during a drag (after T100)

**Checkpoint**: quickstart W11 and W12 pass.

---

## Phase 7: User Story 5 - Describe an item (Priority: P2)

**Goal**: A description field below the row and a popover on the (i) icon.

**Independent Test**: Type two paragraphs, close, reload, and read them through the (i) icon.

### Tests for User Story 5

- [X] T102 [P] [US5] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/DescribeWorkItemTests.cs`: stored, cleared, new token, outdated version, unknown item
- [X] T103 [P] [US5] Write `src/Drozdimate.Server.Tests/Projects/WorkItems/DescribeProjectWorkItemTests.cs` from the test matrix
- [X] T104 [US5] Add the scenarios of User Story 5 to `src/frontend/src/features/projects/projectWorkItems.test.tsx`, including over the limit, failed, outdated, deleted by someone else, and a rename followed at once by a description

### Implementation for User Story 5

- [X] T105 [US5] Add `DescribeWorkItem` to `src/Drozdimate.Domain/Projects/Project.cs` and `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs` (after T102)
- [X] T106 [US5] Create `src/Drozdimate.Business.Api/Projects/WorkItems/DescribeWorkItemRequest.cs` with its validator and the fields of `data-model.md` (`DescribeWorkItemRequest.Description`, `DescribeWorkItemRequest.Version`), and `src/Drozdimate.Business/Projects/WorkItems/DescribeProjectWorkItemCommand.cs`, registered in `src/Drozdimate.Business/ServiceExtensions.cs` (after T105)
- [X] T107 [US5] Add `PUT /{itemId}/description` to `src/Drozdimate.Server/Projects/ProjectWorkItemsController.cs`; extend the access and idempotency tests; regenerate `src/frontend/src/lib/api/schema.d.ts` (after T106)
- [X] T108 [US5] Add the describe operation to `src/frontend/src/features/projects/workItems/workItemTree.ts`, `src/frontend/src/features/projects/workItems/workItemQueue.ts` and `src/frontend/src/features/projects/api/workItemRequests.ts`, with tests (after T107)
- [X] T109 [US5] Wire the panel, the (i) popover, focus after closing, and the description in "Save as new item" in `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx` (after T108)

**Checkpoint**: quickstart W13 and W16 pass.

---

## Phase 8: User Story 6 - Duplicate an item (Priority: P3)

**Goal**: One-click copy of an item with its subtree.

**Independent Test**: Duplicate a branch with two levels and descriptions and see an independent copy below it.

### Tests for User Story 6

- [X] T110 [P] [US6] Write `src/Drozdimate.Domain.Tests/Projects/WorkItems/DuplicateWorkItemTests.cs`: subtree, new ids, next sibling, original untouched, item limit on both sides with nothing copied
- [X] T111 [P] [US6] Write `src/Drozdimate.Server.Tests/Projects/WorkItems/DuplicateProjectWorkItemTests.cs` from the test matrix
- [X] T112 [US6] Add the scenarios of User Story 6 and repeated clicks to `src/frontend/src/features/projects/projectWorkItems.test.tsx`

### Implementation for User Story 6

- [X] T113 [US6] Add `DuplicateWorkItem` to `src/Drozdimate.Domain/Projects/Project.cs` and `src/Drozdimate.Domain/Projects/WorkItems/WorkBreakdown.cs` (after T110)
- [X] T114 [US6] Create `src/Drozdimate.Business/Projects/WorkItems/DuplicateProjectWorkItemCommand.cs`, registered in `src/Drozdimate.Business/ServiceExtensions.cs` (after T113)
- [X] T115 [US6] Add `POST /{itemId}/duplicate` to `src/Drozdimate.Server/Projects/ProjectWorkItemsController.cs`; extend the access and idempotency tests; regenerate `src/frontend/src/lib/api/schema.d.ts` (after T114)
- [X] T116 [US6] Add the duplicate operation to `src/frontend/src/features/projects/workItems/workItemTree.ts`, `src/frontend/src/features/projects/workItems/workItemQueue.ts` and `src/frontend/src/features/projects/api/workItemRequests.ts`, with tests (after T115)
- [X] T117 [US6] Wire "Duplicate" with the copy's name open and selected in `src/frontend/src/features/projects/pages/ProjectWorkItemsPage.tsx` (after T116)

**Checkpoint**: quickstart W14 passes.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T118 Check every announcement of FR-037 and every focus rule of FR-036 across the stories, and fill gaps in `src/frontend/src/features/projects/projectWorkItems.test.tsx`
- [X] T119 Measure SC-004 on the real page with a seeded local project of 1,000 items under the conditions of the spec, and record the numbers in R-11 of `specs/005-work-items-wbs/research.md`
- [X] T120 Run the gates of `specs/005-work-items-wbs/quickstart.md` section 5: `dotnet build` without new warnings, `dotnet test`, and in `src/frontend` `npm run lint`, `npm run build`, `npm run test`
- [X] T121 Run W1 to W23 and the manual checks of `specs/005-work-items-wbs/quickstart.md`. List those that need a person (screen reader, touch device, the 2-minute entry of SC-001) for the developer instead of marking them as passed (after T120)
- [X] T122 [P] Align `specs/005-work-items-wbs/` documents with what was built, including the results for R-10, R-11 and R-15

---

## Dependencies & Execution Order

- **Phase 1** can start at once. Its result can change T052 only.
- **Phase 2** blocks all stories. Server work before T007 needs no published database; T031 and later integration tests
  do. Frontend components need no database at all, so they can be built while waiting for C1.
- **Stories**, by what they build on:

```text
Foundational ──> US1 ──┬──> US2
                       ├──> US3
                       ├──> US4
                       ├──> US5
                       └──> US6
```

- US2 to US6 need the page, `WorkItemsProvider` and the session handling of US1, and are independent of each other. Without US2,
  trees for testing US3, US4 and US6 come from `ProjectTestData` or MSW handlers.
- Ship **US3 together with or right after US2**: the spec ties one-click delete to undo. Each row action
  appears with its own story (T073).
- **Within a story**: tests, domain, commands, endpoint and generated types, operations, page.
- **Shared files** that keep stories from being worked on at the same time without merges: `Project.cs`, `WorkBreakdown.cs`,
  `ServiceExtensions.cs`, `ProjectWorkItemsController.cs`, `workItemTree.ts`, `workItemQueue.ts`,
  `WorkItemsProvider.tsx`, `ProjectWorkItemsPage.tsx`, `projectWorkItems.test.tsx`.

## Parallel Examples

```text
Phase 2, database:    T003, T004, T005
Phase 2, domain:      T008, T009, T010, T011; later T016, T017
Phase 2, frontend:    T038, T039, T040, T041, T045
Phase 2, components:  T046, T047, T048, T049, T050, T051
US1 tests:            T062, T063, T064, T065
US2:                  T077 beside T079
US3 tests:            T081, T082, T083, T084, T085
US4 tests:            T094, T095
US5 tests:            T102, T103
US6 tests:            T110, T111
```

## Implementation Strategy

1. **MVP**: Phases 1 to 3. Members can list, add and rename work per area. It is flat and has no delete, so it is a
   checkpoint to validate rather than something to ship.
2. **First useful release**: add US2 and US3. This is the complete P1 scope: a tree that is safe to edit.
3. **Then** US4, US5 and US6, each on its own.
4. **Polish** after the last story that ships.

## Notes

- Commit only when the developer asks.
- Ask with `AskUserQuestion` before any decision the documents do not cover (constitution, Principle VII).
- A task is done when its tests pass, or when the summary says which could not run because C1 was answered "Not now".
