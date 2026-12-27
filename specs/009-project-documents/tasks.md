---

description: "Task list for feature 009: Project Documents"
---

# Tasks: Project Documents

**Input**: Design documents from `specs/009-project-documents/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md),
[contracts/frontend.md](./contracts/frontend.md), [seed-documents.md](./seed-documents.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-031 to FR-033) and the constitution. Within a story, write the tests first and see them fail.

**No data migration**: no production data exists. No task writes a migration script, a SQL default for existing rows or code that reads old
descriptions. Projects are deleted before the publish (R-16).

**Organization**: Tasks are grouped by user story. The Setup phase holds the schema. The Foundational phase holds the domain core, the
mapping, the removal of the description and all reviewed components, because the constitution orders both checkpoints (C1 database
publish, C2 Storybook review) before any page.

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
- [X] T002 [P] In `db/DrozdimateDb/projects/Project.sql`, remove `Description` and `CK_Project_Description` and add the column of `data-model.md` `Project.DocumentsConcurrencyToken`, without a default
- [X] T003 [P] Create `db/DrozdimateDb/projects/ProjectDocument.sql` and `db/DrozdimateDb/projects/ProjectDocumentContent.sql` with the columns, checks, keys and unique indexes of the "Database" section of `data-model.md` (`ProjectDocument.ProjectId`, `ProjectDocument.Name`, `ProjectDocument.ShortDescription`, `ProjectDocument.Origin`, `ProjectDocument.State`, `ProjectDocument.Position`, `ProjectDocument.LastChangedAt`, `ProjectDocument.LastChangedByUserId`, `ProjectDocument.ConcurrencyToken`, `ProjectDocumentContent.DocumentId`, `ProjectDocumentContent.Text`), and list both in `db/DrozdimateDb/DrozdimateDb.sqlproj`. Build the project
- [X] T004 **Checkpoint C1**: ask with `AskUserQuestion`: "Could you please publish the Local + Tests database?" with "I did it" and "Not now", for the project `db/DrozdimateDb/DrozdimateDb.sqlproj`. Say that all projects in both databases have to be deleted first, and that the app cannot store projects until T013 is done. Never publish it yourself. On "Not now", continue without tests that need the new schema, which from T013 on are all server tests that store or read a project, and say so in every summary (after T002, T003)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Everything the stories share. **No user story can start before this phase is done.**

### Domain

- [X] T005 [P] Write in `src/Drozdimate.Domain.Tests/Projects/Documents/`: `ProjectDocumentNameTests.cs`, `ProjectDocumentShortDescriptionTests.cs`, `ProjectDocumentOriginTests.cs`, `ProjectDocumentTextTests.cs` and `DocumentChangeTests.cs`: both sides of every limit, trimming or its absence, every kind of line break in name and origin, codes and detail keys, equality, an empty user
- [X] T006 [P] Create in `src/Drozdimate.Domain/Projects/Documents/`: `ProjectDocumentName.cs`, `ProjectDocumentShortDescription.cs`, `ProjectDocumentOrigin.cs`, `ProjectDocumentText.cs`, `DocumentChange.cs` and `ProjectDocumentDefinition.cs` with the rules and codes of the "Value objects" table of `data-model.md` (`ProjectDocument.Name`, `ProjectDocument.ShortDescription`, `ProjectDocument.Origin`, `ProjectDocumentContent.Text`, `DocumentChange.At`, `DocumentChange.UserId`; after T005)
- [X] T007 Write in `src/Drozdimate.Domain.Tests/Projects/Documents/`: `AddDocumentTests.cs` (last place, last change, new list version, the project's own version unchanged, the 50th and the 51st, names taken by case, width, spaces and an outdated document), `MarkDocumentTests.cs` (both ways, the same state changes nothing, document and list version unchanged, unknown document) and `DocumentsLoadingTests.cs` (every method that needs documents or a content throws when it is not loaded, R-03) (after T006)
- [X] T008 Create in `src/Drozdimate.Domain/Projects/Documents/` the enumeration `ProjectDocumentState.cs` (R-19), and `src/Drozdimate.Domain/Projects/Documents/ProjectDocument.cs` and `src/Drozdimate.Domain/Projects/Documents/ProjectDocumentContent.cs` with the members of `data-model.md` (`ProjectDocument.State`, `ProjectDocument.Position`, `ProjectDocument.LastChange`, `ProjectDocument.ConcurrencyToken`, `ProjectDocument.Content`, `ProjectDocumentContent.Text`). Add `Project.Documents`, `Project.DocumentsConcurrencyToken`, `Project.MaxDocuments`, `AddDocument` and `MarkDocument` to `src/Drozdimate.Domain/Projects/Project.cs`; areas and documents share the comparison of names (after T007)

### Mapping and removal of the description on the server

- [X] T009 [P] Create in `src/Drozdimate.Infrastructure/Conversions/Projects/`: `ProjectDocumentNameConversion.cs`, `ProjectDocumentShortDescriptionConversion.cs`, `ProjectDocumentOriginConversion.cs` and `ProjectDocumentTextConversion.cs`, and the generic `src/Drozdimate.Infrastructure/Conversions/EnumerationConversion.cs` (R-19; after T006)
- [X] T010 Create `ProjectDocumentConfiguration.cs` and `ProjectDocumentContentConfiguration.cs` in `src/Drozdimate.Infrastructure/Configurations/Projects/` and map `Project.Documents` and `Project.DocumentsConcurrencyToken` in `ProjectConfiguration.cs` there, as in the "EF Core mapping" section of `data-model.md`, without any `AutoInclude` (after T008, T009)
- [X] T011 Remove the description from the server as listed in R-16. Delete `src/Drozdimate.Domain/Projects/ProjectDescription.cs`, `src/Drozdimate.Infrastructure/Conversions/Projects/ProjectDescriptionConversion.cs`, `src/Drozdimate.Business.Api/Projects/UpdateProjectDescriptionRequest.cs`, `src/Drozdimate.Business/Projects/UpdateProjectDescriptionCommand.cs`, `src/Drozdimate.Domain.Tests/Projects/ProjectDescriptionTests.cs` and `src/Drozdimate.Server.Tests/Projects/UpdateProjectDescriptionTests.cs`. Remove its parts from `Project.cs`, `ProjectConfiguration.cs`, `ProjectModel.cs`, `ProjectLimits.cs`, `ProjectErrorCodes.cs`, `ProjectMapping.cs`, `src/Drozdimate.Business/ServiceExtensions.cs` and `src/Drozdimate.Server/Projects/ProjectsController.cs`. Move what `UpdateProjectDescriptionTests.cs` proves about conflicts to `src/Drozdimate.Server.Tests/Projects/RenameProjectTests.cs` where it is not covered there (after T010)
- [X] T012 Let `TestProjectSeed.Create` in `src/Drozdimate.Business/Seeds/TestProject/TestProjectSeed.cs` take the current time and add the former description as the document "Project brief" through `AddDocument`; `SeedTestProjectCommand.cs` beside it passes the time of `TimeProvider`. Create `src/Drozdimate.Business/Seeds/SeedDocument.cs`. Adjust `src/Drozdimate.Domain.Tests/Projects/ProjectTests.cs` and, in `src/Drozdimate.Server.Tests/`, `Admin/SeedTestProjectTests.cs`, `Projects/CreateProjectTests.cs`, `Projects/GetProjectTests.cs`, `Projects/ProjectOutsiderTests.cs` and `Projects/ProjectsAccessTests.cs`. The solution builds again (after T011)
- [X] T013 Write `src/Drozdimate.Server.Tests/Projects/Documents/ProjectDocumentMappingTests.cs`: the five cases of R-03 against SQL Server, and the row "Database" of the test matrix. Let `src/Drozdimate.Server.Tests/Projects/ProjectTestData.cs` create projects with documents, current and outdated ones, through the domain. **If a list that was not loaded is not `null` on SQL Server, stop and ask the developer**: decision 1 of the plan depends on it (after T004, T012)

### Frontend logic

- [X] T014 [P] Add the limits of `ProjectDocumentLimits` to `src/frontend/src/features/projects/limits.ts` and a schema for the four fields with the name check to `src/frontend/src/features/projects/schemas.ts`, with cases in `schemas.test.ts` beside it; limits as in `data-model.md` (`ProjectDocument.Name`, `ProjectDocument.ShortDescription`, `ProjectDocument.Origin`, `ProjectDocumentContent.Text`)
- [X] T015 [P] Create `originParts.ts` with `originParts.test.ts` in `src/frontend/src/features/projects/documents/` (R-13)
- [X] T016 [P] Create `formatLastChange.ts` with `formatLastChange.test.ts` in `src/frontend/src/features/projects/documents/` (R-09)
- [X] T017 [P] Create `copyContext.ts` with `copyContext.test.ts` in `src/frontend/src/features/projects/documents/`: it takes the request as a function; success waits for request and clipboard, refused clipboard, failed request, no `navigator.clipboard` (R-08)

### Shared components

- [X] T018 [P] Add `NavGroup` and `NavSubItem` to `src/frontend/src/components/layout/SectionLayout/SectionLayoutParts.tsx`, `SectionLayout.ts` and `SectionLayout.module.scss`, with all stories of the contract in `SectionLayout.stories.tsx` and the row `SectionLayout.test.tsx` of the contract's test obligations. The submenu scrolls inside itself and brings the current entry into sight without moving the page (R-10, FR-018 to FR-022)
- [X] T019 [P] Build `src/frontend/src/components/ui/Badge/` (component, styles, stories, tests, index) as in the contract, and add its colors to `src/frontend/src/storybook/foundations/contrastPairs.ts`
- [X] T020 [P] Let headings of a text rank from level 3 on in `src/frontend/src/components/ui/MarkdownView/MarkdownRenderer.tsx` without a visible change, with the story of the contract in `MarkdownView.stories.tsx` and cases in `MarkdownView.test.tsx`, including levels 5 and 6 (FR-010)

### Feature components

These take plain values as properties, because the generated API types appear only with the endpoints. Their stories are those of the contract.

- [X] T021 [P] Take `MarkdownTabs.tsx` with stories and tests out of `src/frontend/src/features/projects/components/ProjectDescriptionForm.tsx` into the same folder. The text box stays mounted while Preview shows
- [X] T022 [P] Add the subject `document` and the kind `documentGone` with "Save as new document" and "Discard" to `SaveProblem.tsx` and `toSaveProblem.ts` in `src/frontend/src/features/projects/components/`, and the subject to `LoadLatestDialog`, with stories and tests
- [X] T023 [P] Build `ProjectDocumentRow.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/`. The handle and the last change are optional until US5 and US6 (after T016, T019)
- [X] T024 [P] Build `ProjectDocumentView.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/`. The mark action and the last change are optional until US4 and US6 (after T015, T016, T019, T020)
- [X] T025 Build `ProjectDocumentForm.tsx` with styles, stories and tests in `src/frontend/src/features/projects/components/` on `useAppForm`: four fields, two `MarkdownTabs`, the bar with "Save", "Close" and the save problem that sticks to the bottom of the window (R-12, FR-012). In the story "taller than the window", check that the line being typed stays clear of the bar, also at phone width with little height; if browsers do not do it, scroll the line into sight and write the result into R-12 of `specs/009-project-documents/research.md` (after T014, T021, T022)
- [X] T026 Measure opening and typing in the story of `ProjectDocumentForm.stories.tsx` with 200,000 characters, and opening the same text in `ProjectDocumentView.stories.tsx`, under the conditions of SC-005. Add the numbers to R-14 of `specs/009-project-documents/research.md`. If a goal is missed, stop and ask the developer (after T024, T025)
- [X] T027 [P] Build `DeleteProjectDocumentDialog.tsx` with stories and tests in `src/frontend/src/features/projects/components/`, like `DeleteProjectAreaDialog.tsx`
- [X] T028 [P] Build `CopyContextButton.tsx` with stories and tests in `src/frontend/src/features/projects/components/` (after T017)
- [X] T029 **Checkpoint C2**: ask the developer with `AskUserQuestion` to review the components listed in `specs/009-project-documents/contracts/frontend.md` in Storybook at desktop, tablet and phone widths, the second menu level first (FR-022), then the bar of a long form. Report the numbers of T026. Wait for approval (after T018 to T028)

### Removal of the description in the browser

- [X] T030 Build the server, run `npm run generate:api` in `src/frontend`, and replace the section "Description" by "Documents" in one step (R-16). Delete `useUpdateProjectDescription.ts`, `ProjectDescriptionForm.tsx` and `ProjectDescriptionPage.tsx` and their exports, schema and limit in `src/frontend/src/features/projects/`. Replace `projectSections.description` by `documents` in `sections.ts`. In `src/frontend/src/app/router/routes.tsx`, add the routes `documents` and its index with a page that shows only its heading until T045, and point the project's crumb, its index route and the unknown section to `documents`. Adjust `ProjectLayout.tsx` and the comments that name Description (after T012, T021, T029)
- [X] T031 Adjust the tests to T030: `src/frontend/src/app/router/breadcrumbs.test.tsx` with the old address `description`, and in `src/frontend/src/features/`: `projects/projects.test.tsx`, `projects/projectAreas.test.tsx`, `projects/projectSettings.test.tsx`, `projects/schemas.test.ts` and `admin/admin.test.tsx`. Tests of unsaved changes and conflicts that used the description move to the name or, where they need long texts, to T035 (after T030)

**Checkpoint**: schema published, components approved, the description is gone, projects open on an empty "Documents" section. Stories can start.

---

## Phase 3: User Story 1 - Keep several documents in a project (Priority: P1) 🎯 MVP

**Goal**: Members add, read, change and delete documents, and no typed text is lost.

**Independent Test**: In an empty project add two documents, reload, read both, change one, delete the other, and see one document with the
changed text.

### Tests for User Story 1

- [X] T032 [P] [US1] Write `UpdateDocumentTests.cs` and `RemoveDocumentTests.cs` in `src/Drozdimate.Domain.Tests/Projects/Documents/`: new version only by saving texts, letter case of the own name, name taken, order of the refusals, a content that is not loaded; the gap closes, version older than the texts, delete after a mark (FR-015, FR-016)
- [X] T033 [P] [US1] Write in `src/Drozdimate.Server.Tests/Projects/Documents/`: `GetProjectDocumentsTests.cs`, `GetProjectDocumentTests.cs`, `AddProjectDocumentTests.cs`, `UpdateProjectDocumentTests.cs`, `DeleteProjectDocumentTests.cs` and `ProjectDocumentIdempotencyTests.cs` from the rows "List", "One", "Add", "Save", "Delete" and "Idempotency" of the test matrix, except `lastChangedAt` and `lastChangedBy` (T066) and cases that need a move (T061)
- [X] T034 [P] [US1] Write `ProjectDocumentStateMappingTests.cs` (R-19), `DocumentActions.cs` and `ProjectDocumentsAccessTests.cs` in `src/Drozdimate.Server.Tests/Projects/Documents/` for the row "Access", with one list of actions that later stories extend, and add the row "Delete the project" to `src/Drozdimate.Server.Tests/Projects/DeleteProjectTests.cs`
- [X] T035 [US1] Create `src/frontend/src/test/documentsServer.ts` with the refusals and the idempotency key of the API, and write `src/frontend/src/features/projects/projectDocuments.test.tsx` with the scenarios of User Story 1 and its edge cases: empty, filled, full and failed overview; adding, also after a lost answer; reading; editing; "Close"; conflict; name taken; a refused delete; deleted by someone else while reading and while editing; an unknown and a malformed address; unsaved changes when switching documents; a session that ends while editing and while adding; the positions of focus of the contract (after T031)

### Implementation for User Story 1

- [X] T036 [US1] Add `UpdateDocument` and `RemoveDocument` to `src/Drozdimate.Domain/Projects/Project.cs` and what they need to `src/Drozdimate.Domain/Projects/Documents/ProjectDocument.cs`, keeping `data-model.md` `ProjectDocument.ConcurrencyToken` and `ProjectDocument.Position` (after T032)
- [X] T037 [P] [US1] Create in `src/Drozdimate.Business.Api/Projects/Documents/`: `ProjectDocumentLimits.cs`, `ProjectDocumentErrorCodes.cs`, `ProjectDocumentsModel.cs`, `ProjectDocumentListModel.cs`, `ProjectDocumentModel.cs`, `ProjectDocumentStateModel.cs`, `AddProjectDocumentRequest.cs` and `UpdateProjectDocumentRequest.cs` with the properties of `specs/009-project-documents/contracts/http-api.md`; limits and codes as in `data-model.md` (`ProjectDocument.Name`, `ProjectDocument.ShortDescription`, `ProjectDocument.Origin`, `ProjectDocumentContent.Text`, `Project.MaxDocuments`). `lastChangedAt` and `lastChangedBy` follow in T067
- [X] T038 [US1] In `src/Drozdimate.Business/Projects/ProjectLoading.cs`, add loading with documents and `ChangeDocumentsAsync`, move the two existing loops for lost races and the new one into one private method, and count a violation of `UX_ProjectDocument_ProjectId_Name` as a lost race that ends in `ProjectDocumentNameTaken` when it repeats (R-04). The existing tests of work items and settings prove that nothing else changed (after T036)
- [X] T039 [US1] Create in `src/Drozdimate.Business/Projects/Documents/`: `ProjectDocumentMapping.cs`, `GetProjectDocumentsQuery.cs`, `GetProjectDocumentQuery.cs`, `AddProjectDocumentCommand.cs` with its idempotency key (R-05), `UpdateProjectDocumentCommand.cs` and `DeleteProjectDocumentCommand.cs`, loading only what the table "Loading per use case" of `data-model.md` allows, and register them in `src/Drozdimate.Business/ServiceExtensions.cs` (after T037, T038)
- [X] T040 [US1] Create `src/Drozdimate.Server/Projects/ProjectDocumentsController.cs` with the list, one document, add, save and delete, with every status of `specs/009-project-documents/contracts/http-api.md`. Build and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T033, T034, T039)
- [X] T041 [US1] Add the types to `src/frontend/src/features/projects/api/types.ts`, the keys to `projectKeys.ts` and the queries to `projectQueries.ts`, and create `storeProjectDocuments.ts`, `useAddProjectDocument.ts`, `useUpdateProjectDocument.ts` and `useDeleteProjectDocument.ts` in the same folder, as in the "API layer" of the contract (after T035, T040)
- [X] T042 [P] [US1] Give the breadcrumb type in `src/frontend/src/app/router/breadcrumb.ts` an optional `fallbackText`, and use it in `src/frontend/src/app/router/RouteBreadcrumbs.tsx` while a name is loading or cannot be loaded. The project's crumb has none and stays as it is (R-11, FR-023)
- [X] T043 [P] [US1] Take `src/frontend/src/features/projects/hooks/useHoldSession.ts` out of `src/frontend/src/features/projects/workItems/WorkItemsProvider.tsx` without changing its tests (R-12)
- [X] T044 [US1] Add `documents/new` and `documents/$documentId` to `src/frontend/src/app/router/routes.tsx` with loaders, crumbs and error components of the contract's "Routes". Every page of the section loads the list again. A 404 of a document is a state of its page. A document opens at its top: check what the router does today, and turn on what is missing without changing other sections (FR-010). Cover the three pages, an unknown document and one that fails to load in `src/frontend/src/app/router/breadcrumbs.test.tsx` (FR-023; after T041, T042)
- [X] T045 [US1] Build `src/frontend/src/features/projects/pages/ProjectDocumentsPage.tsx` with styles: the list, "Add document", the empty state and the limit, as in "Overview" of the contract (after T044)
- [X] T046 [US1] Build `src/frontend/src/features/projects/pages/NewProjectDocumentPage.tsx`: adding with a key that is kept while the texts stay the same, then moving to the new document without a question. It holds the session while there are unsaved changes (R-05, R-12; after T043, T044)
- [X] T047 [US1] Build `src/frontend/src/features/projects/pages/ProjectDocumentPage.tsx`: reading and editing as states of one address, conflicts, "Save as new document" after telling a deleted document from a deleted project, a refused delete, delete and then leaving the cache, focus and messages as in "Reading" and "Editing and adding" of the contract. It holds the session while there are unsaved changes, and a failed refetch does not replace the form (R-12; after T043, T044)

**Checkpoint**: quickstart D1 to D5, D7, D7a, D14a and D15 pass, D2 without the submenu and D4 with the overview in place of the menu.

---

## Phase 4: User Story 2 - Move between documents in the menu (Priority: P1)

**Goal**: All documents are one click away below "Documents" in the section menu.

**Independent Test**: In a project with five documents and a wide window, unfold "Documents", open each document from the submenu, fold it
again, and repeat with the keyboard only.

### Tests for User Story 2

- [X] T048 [US2] Write `src/frontend/src/features/projects/projectSectionMenu.test.tsx` with the row of the contract's test obligations, and: another project starts anew, "Documents" is marked while folded with a document open, the arrow asks nothing when there are unsaved changes

### Implementation for User Story 2

- [X] T049 [US2] Create `src/frontend/src/features/projects/components/ProjectSectionMenu.tsx` with the fold state of R-10 and the four sections, and use it in `src/frontend/src/features/projects/pages/ProjectLayout.tsx`, keyed by project. The link of "Documents" is current on the overview only (after T048)
- [X] T050 [US2] Let the loader of the project in `src/frontend/src/app/router/routes.tsx` start loading the list without waiting for it, and check with a test in `projectSectionMenu.test.tsx` that Areas opens while the list is still loading or has failed (after T049)

**Checkpoint**: quickstart D8 passes; D2 and D4 pass completely. The P1 scope is done.

---

## Phase 5: User Story 3 - Give the context to an AI assistant (Priority: P2)

**Goal**: One click puts all current documents into the clipboard as one text.

**Independent Test**: In a project with three documents, one of them outdated, copy the context, paste it into a text file, and compare it with
FR-026 and the two current documents. Until US4 is done, the outdated one comes from the test data.

### Tests for User Story 3

- [X] T051 [P] [US3] Write `src/Drozdimate.Domain.Tests/Projects/Documents/ComposeContextTests.cs` from "Text of the context" in `specs/009-project-documents/contracts/http-api.md`: the exact text of a fixed project, empty values, texts with headings, imitated marks with spaces, other letter case and every kind of line break, also in the project's name, the second and third label, outdated documents left out and counted, UTC date, no current document
- [X] T052 [P] [US3] Write `src/Drozdimate.Server.Tests/Projects/Documents/GetProjectContextTests.cs` from the row "Context" of the test matrix, and add the action to `DocumentActions.cs` there
- [X] T053 [US3] Add the scenarios of User Story 3 to `src/frontend/src/features/projects/projectDocuments.test.tsx`: the copied text and its message with and without outdated documents, no second start, refused clipboard, lost connection, only outdated documents, not offered without documents

### Implementation for User Story 3

- [X] T054 [US3] Create `src/Drozdimate.Domain/Projects/Documents/ProjectContext.cs` and add `ComposeContext` with the code `ProjectContextEmpty` to `src/Drozdimate.Domain/Projects/Project.cs` (R-06, R-07; after T051)
- [X] T055 [US3] Create `ProjectContextModel.cs` in `src/Drozdimate.Business.Api/Projects/Documents/` and `GetProjectContextQuery.cs` in `src/Drozdimate.Business/Projects/Documents/`, register it in `src/Drozdimate.Business/ServiceExtensions.cs`, add `GET /context` to `src/Drozdimate.Server/Projects/ProjectDocumentsController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T052, T054)
- [X] T056 [US3] Add `fetchProjectContext` to `src/frontend/src/features/projects/api/projectQueries.ts` without caching, teach it to `src/frontend/src/test/documentsServer.ts`, and put `CopyContextButton` with its messages on `ProjectDocumentsPage.tsx` (after T053, T055)

**Checkpoint**: quickstart D10 and D14 pass with a project of your own.

---

## Phase 6: User Story 4 - Mark a document as outdated (Priority: P2)

**Goal**: Old versions stay readable but do not mislead people or AI.

**Independent Test**: Mark one of two documents as outdated, see the mark in the overview, the submenu and the document, and remove it again. With
US3, copy the context without it.

### Tests for User Story 4

- [X] T057 [P] [US4] Write `src/Drozdimate.Server.Tests/Projects/Documents/MarkProjectDocumentTests.cs` from the row "Mark" of the test matrix, with a mark during a save of the texts, and add the action to `DocumentActions.cs` there
- [X] T058 [US4] Add the scenarios of User Story 4 to `src/frontend/src/features/projects/projectDocuments.test.tsx` and the mark of an entry to `projectSectionMenu.test.tsx` beside it: stored at once, announced, focus stays, one action when pressed repeatedly, failure, a save after someone else's mark is stored

### Implementation for User Story 4

- [X] T059 [US4] Create `MarkProjectDocumentRequest.cs` in `src/Drozdimate.Business.Api/Projects/Documents/`, whose `state` is required, and `MarkProjectDocumentCommand.cs` in `src/Drozdimate.Business/Projects/Documents/`, register it in `src/Drozdimate.Business/ServiceExtensions.cs`, add `PUT /{documentId}/state` to `src/Drozdimate.Server/Projects/ProjectDocumentsController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T057)
- [X] T060 [US4] Create `src/frontend/src/features/projects/api/useMarkProjectDocument.ts`, extend `src/frontend/src/test/documentsServer.ts`, and connect the mark in `ProjectDocumentPage.tsx`, `ProjectDocumentsPage.tsx` and `ProjectSectionMenu.tsx`. Make the action required in `ProjectDocumentView.tsx` (after T058, T059)

**Checkpoint**: quickstart D6 passes.

---

## Phase 7: User Story 5 - Put documents in reading order (Priority: P3)

**Goal**: One order for the overview, the submenu and the context.

**Independent Test**: Move the last of four documents to the first place by mouse and another one by keyboard, reload, and see the same order
in the overview, the submenu and the context.

### Tests for User Story 5

- [X] T061 [P] [US5] Write `src/Drozdimate.Domain.Tests/Projects/Documents/MoveDocumentTests.cs` and `src/Drozdimate.Server.Tests/Projects/Documents/MoveProjectDocumentTests.cs` from the row "Move" of the test matrix, add the action to `DocumentActions.cs`, and the cases "after a move" to `UpdateProjectDocumentTests.cs` and `DeleteProjectDocumentTests.cs` in the same folder
- [X] T062 [US5] Add the scenarios of User Story 5 to `src/frontend/src/features/projects/projectDocuments.test.tsx`: moving by keyboard with its announcement and focus, a refused and a failed move, no second drag while one is stored

### Implementation for User Story 5

- [X] T063 [US5] Add `MoveDocument` to `src/Drozdimate.Domain/Projects/Project.cs`, keeping `data-model.md` `ProjectDocument.Position` and `Project.DocumentsConcurrencyToken` (after T061)
- [X] T064 [US5] Create `MoveProjectDocumentRequest.cs` in `src/Drozdimate.Business.Api/Projects/Documents/` and `MoveProjectDocumentCommand.cs` in `src/Drozdimate.Business/Projects/Documents/`, register it in `src/Drozdimate.Business/ServiceExtensions.cs`, add `PUT /{documentId}/position` to `src/Drozdimate.Server/Projects/ProjectDocumentsController.cs`, and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T063)
- [X] T065 [US5] Take `src/frontend/src/features/projects/hooks/useRestoreHandleFocus.ts` out of `ProjectAreasPage.tsx` without changing its tests. Create `src/frontend/src/features/projects/api/useMoveProjectDocument.ts` with an optimistic order, extend `src/frontend/src/test/documentsServer.ts`, and turn the list of `ProjectDocumentsPage.tsx` into a `SortableList` (R-15; after T062, T064)

**Checkpoint**: quickstart D12 and D13 pass.

---

## Phase 8: User Story 6 - See how fresh a document is (Priority: P3)

**Goal**: Every document says when it was last changed and by whom.

**Independent Test**: Change a document as a second member and see the new time and that member's name in the overview and the document.

### Tests for User Story 6

- [X] T066 [P] [US6] Add to `GetProjectDocumentsTests.cs`, `GetProjectDocumentTests.cs`, `AddProjectDocumentTests.cs`, `UpdateProjectDocumentTests.cs`, `MarkProjectDocumentTests.cs` and `MoveProjectDocumentTests.cs` in `src/Drozdimate.Server.Tests/Projects/Documents/` who changed the document last and when, with a second member, a member without a name, a renamed member, and a move that changes neither (FR-029)

### Implementation for User Story 6

- [X] T067 [US6] Add `lastChangedAt` and `lastChangedBy` to `ProjectDocumentListModel.cs` and `ProjectDocumentModel.cs` in `src/Drozdimate.Business.Api/Projects/Documents/`, look the names up with one query per answer in `src/Drozdimate.Business/Projects/Documents/ProjectDocumentMapping.cs` (R-09; `data-model.md` `ProjectDocument.LastChange`, `DocumentChange.At`, `DocumentChange.UserId`), and regenerate `src/frontend/src/lib/api/schema.d.ts` (after T066)
- [X] T068 [US6] Show the last change in `ProjectDocumentsPage.tsx` and `ProjectDocumentPage.tsx` in `src/frontend/src/features/projects/pages/`, make it required in `ProjectDocumentRow.tsx` and `ProjectDocumentView.tsx`, extend `src/frontend/src/test/documentsServer.ts`, and add the scenarios of User Story 6 to `src/frontend/src/features/projects/projectDocuments.test.tsx` (after T067)

**Checkpoint**: all stories work.

---

## Phase 9: Sample Data, Polish & Cross-Cutting Concerns

- [X] T069 Extend `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs` with the ten situations of FR-030, the order and the number of documents, and a second run (after T036)
- [X] T070 Fill `src/Drozdimate.Business/Seeds/TestProject/TestProjectContent.cs` with the exact texts of `specs/009-project-documents/seed-documents.md`, and mark "Requirements v1" as outdated in `TestProjectSeed.cs` beside it. Compare the stored texts with the file once. Link the file from `specs/006-admin-seeds/seed-content.md` (after T069)
- [X] T071 [P] Name documents instead of a description on the seed's card in `src/frontend/src/features/admin/pages/AdminPage.tsx` and `src/frontend/src/features/admin/components/SeedCard.stories.tsx`
- [X] T072 [P] Check every accessible name, announcement and touch size of the contract, and the outline of headings on all three pages, and fill gaps in `src/frontend/src/features/projects/projectDocuments.test.tsx`
- [X] T073 Measure SC-003 and SC-005 on the real pages under the conditions of the spec, with a local project of 50 documents of 200,000 characters and one with 1,000,000 characters in total, both created through the API. Compare Areas with a project without documents. Add the numbers to R-14 of `specs/009-project-documents/research.md`. If a goal is missed, ask the developer (after T056, T068)
- [X] T074 Search `src/` and `db/DrozdimateDb/` for what is left of the project's description: names, comments, stories and tests. Descriptions of areas, work items and settings stay (after T068)
- [X] T075 Run the gates of `specs/009-project-documents/quickstart.md` section 5 (after all stories, T070 to T074)
- [X] T076 Run D1 to D16 with D7a and D14a and the manual checks of `specs/009-project-documents/quickstart.md`. List those that need a person for the developer instead of marking them as passed: pasting into an AI assistant (D11), Safari and Firefox, a screen reader, a touch device with its screen keyboard, the minute of SC-001 (after T075)
- [X] T077 [P] Align the documents in `specs/009-project-documents/` with what was built, including the results for R-03, R-12 and R-14

---

## Dependencies & Execution Order

- **Phase 1** can start at once. Ask C1 (T004) as early as possible: domain work and components go on meanwhile.
- **Phase 2** blocks all stories.
- **The published schema** is needed by T013, T033, T034, T052, T057, T061, T066 and T069, by the real pages in T073 and T076, and by the
  gates in T075. From T010 on, every other server test that stores or reads a project needs it too. All other work goes on without it.
- **Three proofs can lead to a question for the developer**: T013 (lists that are not loaded), T025 (the bar and the line being typed) and T026
  (200,000 characters).
- **The browser does not compile between regenerating the types and the end of T030.** Do T030 and T031 together.
- **Stories**, by what they build on:

```text
Foundational ──> US1 ──┬──> US2
                       ├──> US3
                       ├──> US4
                       ├──> US5
                       └──> US6
```

- US2 to US6 need US1 only and can be done in any order. Where two meet, the later one connects them: US4 marks entries of the menu of US2, and
  T066 covers marks and moves only if US4 and US5 are done.
- **Within a story**: tests, domain, commands, endpoint and generated types, requests, pages.
- **Shared files** that keep stories from being worked on at the same time without merges: `Project.cs`, `ServiceExtensions.cs`,
  `ProjectDocumentsController.cs`, `DocumentActions.cs`, `schema.d.ts`, `documentsServer.ts`, `ProjectDocumentsPage.tsx`,
  `ProjectDocumentPage.tsx`, `projectDocuments.test.tsx`.

## Parallel Examples

```text
Phase 1:                      T002, T003
Phase 2, domain and logic:    T005 beside T014, T015, T016, T017
Phase 2, shared components:   T018, T019, T020 (while waiting for C1)
Phase 2, feature components:  T021, T022, T027, T028; then T023, T024
Phase 2, server and browser:  T009 to T013 beside T014 to T028
US1:                          T032, T033, T034; T037 beside T036; T042, T043
US3:                          T051, T052
US4 and US5, server tests:    T057, T061 (DocumentActions.cs needs a merge)
Polish:                       T071, T072
```

## Implementation Strategy

1. **MVP**: Phases 1 to 3. Members keep several documents and lose no text. It replaces the description completely, so it could ship.
2. **First useful release**: add US2. This is the complete P1 scope and everything the first request named.
3. **Then** US3 and US4 in this order, shipped together: without the mark, the context cannot leave out an old version.
4. **US5 and US6** in any order.
5. **The seed** (T069, T070) can follow US1 at once. Do it before the manual checks of US3, which use it.

## Notes

- Commit only when the developer asks.
- Ask with `AskUserQuestion` before any decision the documents do not cover (constitution, Principle VII).
- A task is done when its tests pass, or when the summary says which could not run because C1 was answered "Not now".
