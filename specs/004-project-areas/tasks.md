---

description: "Task list for feature 004: Project Areas"
---

# Tasks: Project Areas

**Input**: Design documents from `specs/004-project-areas/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md),
[contracts/frontend.md](./contracts/frontend.md), [quickstart.md](./quickstart.md)

**Tests**: Required. The spec asks for them (FR-030 to FR-034). The constitution also requires
unit tests for domain types, integration tests for every endpoint (success, edge, failure, auth),
Vitest for frontend logic, and Storybook stories for new components.

**Organization**: Tasks are grouped by user story. The Foundational phase holds the shared pieces:
the database, the whole `Project` area behaviour, the EF mapping, the read side (list query and
`GET` endpoint) and the reviewed UI components. It also holds both checkpoints (C1 database
publish, C2 Storybook review), because the constitution orders them before any page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: The user story the task belongs to (US1 to US4)
- Paths are relative to the repository root. Server code is under `src/`, the frontend under
  `src/frontend/`, and the database project under `db/DrozdimateDb/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: The new frontend packages.

- [X] T001 Add `@dnd-kit/react` ^0.5.4 and `@dnd-kit/helpers` ^0.5.4 to `src/frontend/package.json` with `npm install` in `src/frontend` (research R-01), keeping `package-lock.json` updated

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The schema, the area behaviour of the `Project` aggregate, its EF mapping, the shared
contracts, the read side, the shared frontend plumbing and the reviewed components. Every user
story builds on them.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete, including checkpoints
C1 and C2.

### Database (Principle III)

- [X] T002 [P] Add the `AreasConcurrencyToken` column (no default; existing data is not migrated) to `db/DrozdimateDb/projects/Project.sql` per data-model.md `projects.Project.AreasConcurrencyToken`, with the comment pointing to research R-03
- [X] T003 [P] Create `db/DrozdimateDb/projects/ProjectArea.sql` per data-model.md `projects.ProjectArea.Id`, `projects.ProjectArea.ProjectId`, `projects.ProjectArea.Name`, `projects.ProjectArea.Description`, `projects.ProjectArea.TargetWorkloadShare`, `projects.ProjectArea.Position` and `projects.ProjectArea.ConcurrencyToken`. Include `FK_ProjectArea_Project_ProjectId` (cascade), `CK_ProjectArea_Name`, `CK_ProjectArea_TargetWorkloadShare`, `CK_ProjectArea_Position`, and `UX_ProjectArea_ProjectId_Name` with a comment naming what it serves. Add no index on `Position` (research R-06) and no audit columns. Group the columns under `-- Section` comments as in `projects/Project.sql`
- [X] T004 Add `<Build Include="projects\ProjectArea.sql" />` to `db/DrozdimateDb/DrozdimateDb.sqlproj`, then build the SQL project (`dotnet build db/DrozdimateDb/DrozdimateDb.sqlproj`) without publishing it
- [X] T005 **Checkpoint C1**: ask with `AskUserQuestion`: *"Could you please publish the Local + Tests database?"* with options **"I did it"** and **"Not now"**. Never publish it yourself. On "Not now", continue with code work, skip tests that need `projects.ProjectArea` or the new column, and state in every later summary that the database is not published

### Domain with unit tests (Principle I, IV)

- [X] T006 [P] Create the `ProjectAreaName` value object (`TextValueObject` + `TextRules`) in `src/Drozdimate.Domain/Projects/ProjectAreaName.cs` per data-model.md `ProjectAreaName.Value` and `ProjectAreaName.ValueMaxLength`, following `ProjectName.cs`
- [X] T007 [P] Create the `ProjectAreaDescription` value object with `Empty` in `src/Drozdimate.Domain/Projects/ProjectAreaDescription.cs` per data-model.md `ProjectAreaDescription.Value` and `ProjectAreaDescription.ValueMaxLength`, following `ProjectDescription.cs`
- [X] T008 [P] Create the `WorkloadShare` value object (`ValueObject` with a validator, `Create(int)`, `Zero`, `Full`) in `src/Drozdimate.Domain/Projects/WorkloadShare.cs` per data-model.md `WorkloadShare.Value`, `WorkloadShare.MinPercent` and `WorkloadShare.MaxPercent`
- [X] T009 Create the `ProjectAreaDefinition` record in `src/Drozdimate.Domain/Projects/ProjectAreaDefinition.cs` per data-model.md `ProjectAreaDefinition` (depends on T006 to T008)
- [X] T010 Create the `ProjectArea` child entity (`IDomainEntity<Guid>`) in `src/Drozdimate.Domain/Projects/ProjectArea.cs` per data-model.md `ProjectArea.Id`, `ProjectArea.Name`, `ProjectArea.Description`, `ProjectArea.TargetWorkloadShare`, `ProjectArea.Position` and `ProjectArea.ConcurrencyToken`. It has a private constructor, an `internal static Create(definition, position)`, an `internal Update(definition)` that regenerates the token, and an `internal SetPosition(int)` that leaves the token alone (depends on T009)
- [X] T011 Extend `src/Drozdimate.Domain/Projects/Project.cs` per data-model.md `Project.MaxAreas`, `Project.Areas`, `Project.AreasConcurrencyToken`, `Project.AreaShareTotal` and `Project.HasCompleteAreaShares`, its "Error codes" table and its invariants:
  - a backing `_areas` list, exposed sorted by `Position`;
  - `Create` sets a first `AreasConcurrencyToken`;
  - `SetUpAreas`, `AddArea`, `UpdateArea`, `RemoveArea` and `MoveArea` with every rule in the data-model table; `SetUpAreas` validates all definitions before adding any, and a duplicate name there uses the detail key `Areas[i].Name`;
  - `AreasChangedException`, built like `ChangedException`;
  - the name comparison from research R-05 (trimmed, `InvariantCulture`, `IgnoreCase | IgnoreWidth`, skipping the area being renamed);
  - a new `AreasConcurrencyToken` on every area change except a move to the same position; `Project.ConcurrencyToken` never changes on area changes (research R-03).

  Depends on T010
- [X] T012 [P] Write `src/Drozdimate.Domain.Tests/Projects/ProjectAreaNameTests.cs` with the cases of `ProjectNameTests.cs`, each rejection checked by its error code: trimming, 100 accepted, 101 rejected, empty, whitespace and `null` rejected, Unicode, and equality via `EqualityAssert`
- [X] T013 [P] Write `src/Drozdimate.Domain.Tests/Projects/ProjectAreaDescriptionTests.cs`: empty and `null` give `Empty`; text stored exactly (line breaks, surrounding spaces); 1,000 accepted; 1,001 rejected with `ProjectAreaDescriptionTooLong`; equality
- [X] T014 [P] Write `src/Drozdimate.Domain.Tests/Projects/WorkloadShareTests.cs`: 0, 1, 99 and 100 accepted; -1 and 101 rejected with `ProjectAreaShareOutOfRange` on `TargetWorkloadShare`; `Zero` and `Full`; equality
- [X] T015 Write `src/Drozdimate.Domain.Tests/Projects/ProjectAreasTests.cs` (FR-030; depends on T011):
  - a new project has no areas, total 0 and is not complete;
  - set-up: in order with positions 1..n; refused on a non-empty project (`ProjectAreasNotEmpty`, nothing added); empty list (`ProjectAreasRequired`); 21 definitions (`ProjectAreaLimitReached`); duplicate names in another case or width (`ProjectAreaNameTaken`), with nothing added after any failure;
  - add: last position; the 21st area is refused; a taken name in any case or width is refused;
  - update: stores all three values and regenerates the area and list tokens while other areas keep theirs; renaming to its own name in another case is allowed; another area's name is refused; a stale area version gives `ProjectAreaChanged` and changes nothing; an unknown area gives `BusinessNotFoundException`;
  - remove: closes the gap and refuses a stale version or an unknown area;
  - move: up, down, to 1 and to n, with the others shifted; the same position changes nothing and keeps the token; positions 0 and n + 1 give `ProjectAreaPositionOutOfRange`; a stale list version gives `ProjectAreasChanged`; an unknown area is refused; area tokens do not change;
  - positions are exactly 1..n after every operation;
  - `AreaShareTotal` and `HasCompleteAreaShares` under, at and over 100;
  - `Project.ConcurrencyToken` does not change on any area change

### Infrastructure mapping

- [X] T016 [P] Create `ProjectAreaNameConversion.cs`, `ProjectAreaDescriptionConversion.cs` and `WorkloadShareConversion.cs` (`WorkloadShare` ↔ `decimal`) in `src/Drozdimate.Infrastructure/Conversions/Projects/`, as `ProjectNameConversion.cs` (depends on T006 to T008)
- [X] T017 Create `src/Drozdimate.Infrastructure/Configurations/Projects/ProjectAreaConfiguration.cs` per data-model.md "EF Core mapping" for `ProjectArea.Id`, `ProjectArea.Name`, `ProjectArea.Description`, `ProjectArea.TargetWorkloadShare` (`HasPrecision(3, 0)`) and `ProjectArea.ConcurrencyToken`, with a public constant for `UX_ProjectArea_ProjectId_Name` (depends on T010, T016)
- [X] T018 Extend `src/Drozdimate.Infrastructure/Configurations/Projects/ProjectConfiguration.cs` per data-model.md "EF Core mapping": `Project.AreasConcurrencyToken` as a concurrency token, `Ignore` for `Project.AreaShareTotal` and `Project.HasCompleteAreaShares`, and `Project.Areas` with shadow `ProjectId`, cascade, field access on `_areas` and `AutoInclude` (depends on T011, T017)
- [X] T019 Add `AsSplitQuery()` to `LoadForMemberAsync` in `src/Drozdimate.Business/Projects/ProjectLoading.cs` and to `src/Drozdimate.Business/Projects/GetProjectQuery.cs` (research R-10). Add `ProjectLoading.SaveAreasAsync`, which saves and rethrows `DbUpdateConcurrencyException` as `Project.AreasChangedException(cause)` (research R-03, R-09)
- [X] T020 Run `src/Drozdimate.Server.Tests/Contexts/AppDomainContextTests.cs` and the existing `Drozdimate.Server.Tests/Projects` tests against the published Tests database to confirm that the model matches the schema and nothing from feature 003 broke (needs C1)

### Shared server contracts and the read side

- [X] T021 [P] Create `src/Drozdimate.Business.Api/Projects/Areas/ProjectAreaLimits.cs` and `ProjectAreaErrorCodes.cs`. Per data-model.md `ProjectAreaLimits`, the limits equal `ProjectAreaName.ValueMaxLength`, `ProjectAreaDescription.ValueMaxLength`, `WorkloadShare.MinPercent`, `WorkloadShare.MaxPercent` and `Project.MaxAreas`. The error codes are those of the data-model.md "Error codes" table
- [X] T022 [P] Create `src/Drozdimate.Business.Api/Projects/Areas/ProjectAreaModel.cs` per data-model.md `ProjectAreaModel.Id`, `ProjectAreaModel.Name`, `ProjectAreaModel.Description`, `ProjectAreaModel.TargetWorkloadShare`, `ProjectAreaModel.Position` and `ProjectAreaModel.Version`, and `ProjectAreasModel.cs` per data-model.md `ProjectAreasModel.Version`, `ProjectAreasModel.ShareTotal`, `ProjectAreasModel.SharesComplete` and `ProjectAreasModel.Items`
- [X] T023 Create `src/Drozdimate.Business/Projects/Areas/ProjectAreaMapping.cs`: `Project` → `ProjectAreasModel`. Items come by position, the total and completeness come from the domain members, and the versions are the list and area tokens (depends on T011, T022)
- [X] T024 Create `GetProjectAreasQuery(Guid ProjectId, Guid UserId)` and its handler in `src/Drozdimate.Business/Projects/Areas/GetProjectAreasQuery.cs`. It loads the project `AsNoTracking` with the membership filter and its areas only (`IgnoreAutoIncludes` + `Include(Areas)`), throws `BusinessNotFoundException` when nothing matches, and maps with `ProjectAreaMapping`. Register it under the `// Projects` comment in `src/Drozdimate.Business/ServiceExtensions.cs` (depends on T019, T023)
- [X] T025 Create `src/Drozdimate.Server/Projects/ProjectAreasController.cs`: route `api/projects/{projectId:guid}/areas`, `[Tags("Project areas")]`, derives from `ApiControllerBase`, takes `IMediator`. Add `GET` (`GetProjectAreas`) with `EndpointName`, `EndpointSummary` and every `ProducesResponseType` from contracts/http-api.md (depends on T024)
- [X] T026 [P] Add a helper to `src/Drozdimate.Server.Tests/Projects/ProjectTestData.cs` that stores areas on a project through the domain (`Project.SetUpAreas` with given names and shares), saved via `AppDomainContext` (contracts/http-api.md "Test matrix")
- [X] T027 Write `src/Drozdimate.Server.Tests/Projects/Areas/GetProjectAreasTests.cs` per the test matrix row `GetProjectAreasTests` (depends on T025, T026; needs C1)
- [X] T028 Create `src/Drozdimate.Server.Tests/Projects/Areas/ProjectAreasAccessTests.cs` per the test matrix row `ProjectAreasAccessTests`:
  - an `EndpointSmokeTester` theory as in `ProjectsAccessTests.cs`, starting with the `GET` action: no session answers 401, and a session without `user` answers 403;
  - a second theory over the actions that change data (empty until US1): a member's request without `X-CSRF` answers 400 `CsrfHeaderMissing`, and nothing is stored (FR-031).

  Each story adds its actions to both theories
- [X] T029 [P] Extend `src/Drozdimate.Server.Tests/Projects/DeleteProjectTests.cs`: a project with areas is deleted and its areas are gone (FR-009; needs C1)
- [X] T030 Build the server so `src/Drozdimate.Server/openapi/Drozdimate.Server.json` updates, then run `npm run generate:api` in `src/frontend` to regenerate `src/frontend/src/lib/api/schema.d.ts`

### Shared frontend plumbing

- [X] T031 [P] Add `areaNameMaxLength`, `areaDescriptionMaxLength`, `areaShareMin`, `areaShareMax` and `maxAreas` to `src/frontend/src/features/projects/limits.ts` per data-model.md `ProjectAreaLimits`, with a comment pointing to `ProjectAreaLimits`
- [X] T032 Add `projectAreaFormSchema(otherNames)` to `src/frontend/src/features/projects/schemas.ts` per data-model.md `ProjectAreaName.Value`, `ProjectAreaDescription.Value` and `WorkloadShare.Value`. The client adds two narrowings: the name must differ from `otherNames` in a case-insensitive comparison only (quick feedback, while the server stays authoritative for width), and an empty share is an error ("Enter a share from 0 to 100.", research R-13). Extend `src/frontend/src/features/projects/schemas.test.ts` with trimming, empty and long names, a duplicate in another case, the description limit, share bounds, decimals and an empty share (depends on T031)
- [X] T033 [P] Create `src/frontend/src/features/projects/areaTemplates.ts` with `areaTemplates` (`full-software-development`, `only-implementation`) holding the exact content of spec FR-021 (research R-07). Write `areaTemplates.test.ts`: exact order and content, unique names, shares total 100, descriptions within `areaDescriptionMaxLength` (FR-032; depends on T031)
- [X] T034 [P] Add `projectKeys.areas(id)`, `projectAreasQuery(id)` (`staleTime` 0), `isProjectAreaChanged(error)` and the `ProjectAreas` and `ProjectArea` types to `src/frontend/src/features/projects/api/` (`projectKeys.ts`, `projectQueries.ts`, `errors.ts`, `types.ts`, `index.ts`) per contracts/frontend.md "API layer" (depends on T030)

### UI components with stories and tests (Principle V; contracts/frontend.md "Components")

- [X] T035 [P] Create `NumberField` on Base UI `NumberField` in `src/frontend/src/components/ui/Field/NumberField.tsx`: whole numbers, `min`, `max`, `step`, an optional suffix (`%`), increment and decrement buttons at least 2.75rem square, and the label, description and error parts from `FieldParts.tsx`. Export it from `index.ts`. Add `NumberField.stories.tsx` (default, suffix, focused, error, disabled, min and max reached) and `NumberField.test.tsx` (label wiring, the error linked to the input through `aria-invalid` and `aria-describedby` so it is announced (FR-011), arrow-key stepping, bounds, empty value) (research R-13)
- [X] T036 Add `FormNumberField` to `src/frontend/src/lib/forms/FormFields.tsx` and register it as `NumberField` in `src/frontend/src/lib/forms/useAppForm.ts`. Extend `useAppForm.test.tsx` with a number field bound to a form (depends on T035)
- [X] T037 [P] Create `SortableList` (`Root`, `Item`, `Handle`) in `src/frontend/src/components/ui/SortableList/` (`SortableList.tsx`, `SortableList.module.scss`, `index.ts`) per research R-11:
  - `Root<T>` takes `items`, `onMove({ id, fromIndex, toIndex })`, `label`, `getItemLabel` and `disabled`. It wraps `DragDropProvider`, keeps the order shown during a drag in local state, and calls `onMove` once on drop and only on a change. Escape or a drop outside the list restores the order;
  - the `Accessibility` plugin texts are replaced by the English announcements of R-11, with 1-based positions;
  - `Item` takes `id`, `index` and `disabled`. A disabled item is not a drop target. Its handle is disabled but stays focusable (`aria-disabled` through Base UI `focusableWhenDisabled`), so focus can still move to it after a delete or discard (FR-016);
  - `Handle` is an `IconButton` with a grip icon, `aria-label="Move {item}"` and instructions linked by `aria-describedby`. It is at least 2.75rem square, and focus stays on it after a drop. Only the handle sets `touch-action: none`, so swiping anywhere else still scrolls the page (User Story 3, scenario 5);
  - an overlay card with the item name follows the pointer, the drop place shows a dashed outline the size of the item, and motion is removed under `prefers-reduced-motion` (overlay and quiet grip handle changed at checkpoint C2);
  - every dnd-kit import stays inside this folder (depends on T001)
- [X] T038 Write `src/frontend/src/components/ui/SortableList/SortableList.stories.tsx` with the states idle, dragging with placeholder, keyboard move in progress, disabled handle, single item, empty, long list scrolling, reduced motion and mobile viewport. Add browser play functions: keyboard pick-up, move down two and drop, with `onMove` indexes and the live-region announcements; Escape cancels; a pointer drag reorders; a disabled item cannot be picked up; in the mobile story, only the handles have `touch-action: none` (FR-033; depends on T037)
- [X] T039 [P] Write `src/frontend/src/components/ui/SortableList/SortableList.test.tsx` (jsdom): handle labels and description, a disabled handle that still takes focus, a new order from the caller. "No `onMove` without a change" is tested by the stories' play functions, because dnd-kit needs a layout and the Web Animations API even for a keyboard drop (depends on T037)
- [X] T040 [P] Create `AreaShareTotal` in `src/frontend/src/features/projects/components/AreaShareTotal.tsx` (+ `.module.scss`, `.stories.tsx`, `.test.tsx`). Props: `shareTotal`, `sharesComplete`, `previewTotal` (or `undefined`). It has `role="status"` and an icon plus the exact texts of FR-014 ("Shares total T %, D % missing", "Shares total T %, D % over", "Shares total 100 %"), and "With unsaved changes: T %" when a preview is given (FR-013). Stories: complete, under, over, with preview. Tests: each text, and that the preview appears only when given
- [X] T041 [P] Create `AreaTemplatePicker` in `src/frontend/src/features/projects/components/AreaTemplatePicker.tsx` (+ `.module.scss`, `.stories.tsx`) inside `EmptyState`. It shows the FR-019 explanation word for word and one card per template from `areaTemplates`, listing area names and shares with an "Apply" action. It also has "Add an area yourself". Props: `onApply(templateId)`, `onAddArea`, `pending`, `error`; while pending, both cards are disabled. Stories: two templates, applying, error with retry (depends on T033)
- [X] T042 [P] Create `DeleteProjectAreaDialog` in `src/frontend/src/features/projects/components/DeleteProjectAreaDialog.tsx` (+ `.stories.tsx`, `.test.tsx`) on `AlertDialog`. Props: `areaName`, `hasUnsavedChanges`, `open`, `onOpenChange`, `onConfirm`, `pending`, `error`. Title "Delete the area "{name}"?"; with `hasUnsavedChanges` it adds that the unsaved changes will be lost. It is not dismissible while pending and stays open with the error. Stories: default, with unsaved changes, pending, error. Tests: Cancel and Escape call nothing, and Confirm calls `onConfirm` once (FR-016)
- [X] T043 Create `ProjectAreaRow` in `src/frontend/src/features/projects/components/ProjectAreaRow.tsx` (+ `.module.scss`, `.stories.tsx`, `.test.tsx`) per contracts/frontend.md and research R-12, R-14:
  - props: `area` or `draft` (with an optional `deletedElsewhere` note), `otherNames`, `onSave(values, version) → Promise`, `onDelete`, `onDiscard`, `onDirtyChange(dirty)`, `onLoadLatest`, and a `handle` slot;
  - one `useAppForm` with `projectAreaFormSchema`, using `TextField` for the name, a two-line growing `TextAreaField` for the description and `field.NumberField` with `%` for the share;
  - accessible names that include the area name ("Delete Analysis");
  - an "Unsaved changes" text badge for a changed row or a draft;
  - Save is disabled when unchanged or saving, and uses `focusableWhenDisabled`. Enter saves from the name and share fields;
  - server field errors are mapped with `toFieldErrors`, and a conflict is shown with `SaveProblemMessage` and `LoadLatestDialog`;
  - after the row's own save it resets to the response. During render it resets to new area values only when the version changed and the row is unchanged;
  - a draft shows "Discard" instead of "Delete";
  - the grid is laid out by a container query (handle | name | description | share | actions; stacked below `md`), with no `px`, and long text wraps.

  Stories: saved, changed, saving, field errors, name taken, conflict with "Load latest", draft, deleted by someone else, maximum-length text, narrow container. Tests: dirty reporting, Save and Discard states, server field errors on the right fields and linked to their inputs (`aria-invalid`, `aria-describedby`, FR-011), reset after save, Enter in the name field saves while Enter in the description does not (depends on T032, T036, T037)
- [X] T044 Run `npm run lint`, `npm run test:unit` and `npm run test:storybook` in `src/frontend`; fix a11y violations in the new stories
- [X] T045 **Checkpoint C2**: ask the developer with `AskUserQuestion` to review the following in Storybook (`npm run storybook`, desktop and mobile viewports) and approve them: `SortableList` (including the keyboard play function and the announcements), `NumberField`, `ProjectAreaRow`, `AreaShareTotal`, `AreaTemplatePicker` and `DeleteProjectAreaDialog`. Apply requested changes before any page work

**Checkpoint**: Foundation ready. The database is published (or recorded as not published), the
domain is tested, the list can be read, and the components are approved.

---

## Phase 3: User Story 1 - Start from a template (Priority: P1) 🎯 MVP

**Goal**: A project with no areas offers both templates in a new "Areas" section. Applying one
creates its areas in one step, and the list shows them with the share total.

**Independent Test**: Open a project with no areas, apply "Full Software Development", reload, and
see the six areas in order with "Shares total 100 %". Repeat on another project with "Only
Implementation" (quickstart A1 to A4).

### Server for User Story 1

- [X] T046 [P] [US1] Create `ProjectAreaContentRequest.cs` (+ validator) per data-model.md `ProjectAreaContentRequest.Name`, `ProjectAreaContentRequest.Description` and `ProjectAreaContentRequest.TargetWorkloadShare`, and `SetUpProjectAreasRequest.cs` (+ validator) per data-model.md `SetUpProjectAreasRequest.Areas`, in `src/Drozdimate.Business.Api/Projects/Areas/`. The validators check shape only (`NotNull` strings, `Areas` not null)
- [X] T047 [US1] Create `SetUpProjectAreasCommand(Guid ProjectId, Guid UserId, SetUpProjectAreasRequest Data)` and its handler in `src/Drozdimate.Business/Projects/Areas/SetUpProjectAreasCommand.cs`. It loads with `LoadForMemberAsync`, builds the definitions (a value-object error for entry i is rethrown under the detail key `Areas[i].<Field>`, per data-model.md "Error codes"), calls `SetUpAreas`, saves with `SaveAreasAsync` and returns `ProjectAreasModel`. Register it in `src/Drozdimate.Business/ServiceExtensions.cs`
- [X] T048 [US1] Add `POST …/areas/setup` (`SetUpProjectAreas`, 200) to `src/Drozdimate.Server/Projects/ProjectAreasController.cs` with every `ProducesResponseType` from contracts/http-api.md, and add the action to `ProjectAreasAccessTests.cs`
- [X] T049 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/Areas/SetUpProjectAreasTests.cs` per the test matrix row `SetUpProjectAreasTests` (needs C1)
- [X] T050 [US1] Rebuild the server and run `npm run generate:api` in `src/frontend`

### Frontend for User Story 1

- [X] T051 [P] [US1] Add `useSetUpProjectAreas(id)` (writes the response into `projectKeys.areas(id)`) to `src/frontend/src/features/projects/api/`
- [X] T052 [US1] Create `ProjectAreasPage` in `src/frontend/src/features/projects/pages/ProjectAreasPage.tsx` (+ `.module.scss`). It reads `projectAreasQuery` and has a section heading "Areas" with `tabIndex={-1}`. With no areas and no drafts, it shows `AreaTemplatePicker` wired to `useSetUpProjectAreas`. Any 409 from set-up (`ProjectAreasNotEmpty`, or `ProjectAreasChanged` when another member applied a template at the same moment) refetches and shows the current areas (FR-020). Any other error is shown at the picker with a retry. Otherwise it shows `AreaShareTotal` and the rows in stored order. Each row is a `ProjectAreaRow` inside a `SortableList.Item` keyed by area id, with `SortableList.Handle` in its `handle` slot and `getItemLabel` returning the stored name. The `SortableList.Root` stays `disabled` until T077 connects moves, so the handles are already there as focus targets (FR-016). "Add an area yourself", saving and deleting are wired in US2, and moving in US3. Errors and the retry use `SectionBoundary`. Export the page and `projectAreasQuery` from `src/frontend/src/features/projects/index.ts`
- [X] T053 [US1] Add the `areas` child route to `src/frontend/src/app/router/routes.tsx` with loader `ensureQueryData(projectAreasQuery(projectId))` and `pendingComponent` `LoadingState` "Loading the areas…". Add the "Areas" nav item (lucide `Layers`) between "Description" and "Settings" in `src/frontend/src/features/projects/pages/ProjectLayout.tsx` (FR-010)
- [X] T054 [US1] Write the US1 part of `src/frontend/src/features/projects/projectAreas.test.tsx` with MSW:
  - the nav item order and the address;
  - the empty state with the explanation and both templates;
  - applying each template sends its exact content and shows the rows and "Shares total 100 %";
  - the templates are disabled while applying and are sent once;
  - a 409 `ProjectAreasNotEmpty` and a 409 `ProjectAreasChanged` both show the current areas, and any other failure keeps the picker with a retry;
  - each row has a "Move {name}" handle;
  - a project with areas shows no templates

**Checkpoint**: User Story 1 works on its own (quickstart A1 to A4).

---

## Phase 4: User Story 2 - Edit areas in place (Priority: P1)

**Goal**: Every area is an editable row with its own Save and Delete. Members add and discard rows,
and see the share total with its unsaved preview. Conflicts never lose typed values.

**Independent Test**: With areas from a template, rename "Others" to "Support", change two shares,
save each row, reload and see the changes. Add an area, save it, delete another, and check the
total and the order (quickstart A5 to A7, A12 to A18, A20, A24 to A26).

### Server for User Story 2

- [X] T055 [P] [US2] Create `UpdateProjectAreaRequest.cs` (+ validator) in `src/Drozdimate.Business.Api/Projects/Areas/` per data-model.md `UpdateProjectAreaRequest.Version` (not empty), inheriting `ProjectAreaContentRequest`. Adding takes `ProjectAreaContentRequest` itself: an empty `AddProjectAreaRequest` subclass would break Sonar S2094
- [X] T056 [P] [US2] Create `AddProjectAreaCommand(Guid ProjectId, Guid UserId, ProjectAreaContentRequest Data)` and its handler in `src/Drozdimate.Business/Projects/Areas/AddProjectAreaCommand.cs`: `LoadForMemberAsync`, `AddArea`, `SaveAreasAsync`, return `ProjectAreasModel`
- [X] T057 [P] [US2] Create `UpdateProjectAreaCommand(Guid ProjectId, Guid AreaId, Guid UserId, UpdateProjectAreaRequest Data)` and its handler in `src/Drozdimate.Business/Projects/Areas/UpdateProjectAreaCommand.cs`: `UpdateArea(areaId, definition, Data.Version)`, `SaveAreasAsync`, return `ProjectAreasModel`
- [X] T058 [P] [US2] Create `DeleteProjectAreaCommand(Guid ProjectId, Guid AreaId, Guid UserId, Guid Version)` and its handler, with a validator that rejects `Guid.Empty` as `InvalidObject`, in `src/Drozdimate.Business/Projects/Areas/DeleteProjectAreaCommand.cs`: `RemoveArea(areaId, Version)`, `SaveAreasAsync`, return `ProjectAreasModel`
- [X] T059 [US2] Register the add, update and delete commands in `src/Drozdimate.Business/ServiceExtensions.cs`
- [X] T060 [US2] Add `POST …/areas` (`AddProjectArea`, 200), `PUT …/areas/{areaId:guid}` (`UpdateProjectArea`) and `DELETE …/areas/{areaId:guid}?version=` (`DeleteProjectArea`, 200 with the list) to `src/Drozdimate.Server/Projects/ProjectAreasController.cs` with every `ProducesResponseType` from contracts/http-api.md. A missing or empty `version` answers 400. Add the three actions to `ProjectAreasAccessTests.cs`
- [X] T061 [P] [US2] Write `src/Drozdimate.Server.Tests/Projects/Areas/AddProjectAreaTests.cs` per the test matrix row `AddProjectAreaTests`, including a name and a description that look like HTML (`<script>`) stored and returned exactly (FR-029; needs C1)
- [X] T062 [P] [US2] Write `src/Drozdimate.Server.Tests/Projects/Areas/UpdateProjectAreaTests.cs` per the test matrix row `UpdateProjectAreaTests`, including saving row B with its original version after row A was saved (needs C1)
- [X] T063 [P] [US2] Write `src/Drozdimate.Server.Tests/Projects/Areas/DeleteProjectAreaTests.cs` per the test matrix row `DeleteProjectAreaTests` (needs C1)
- [X] T064 [US2] Rebuild the server and run `npm run generate:api` in `src/frontend`

### Frontend for User Story 2

- [X] T065 [P] [US2] Add `useAddProjectArea(id)`, `useUpdateProjectArea(id)` and `useDeleteProjectArea(id)` (each writes the response into `projectKeys.areas(id)`) to `src/frontend/src/features/projects/api/`
- [X] T066 [US2] Wire saving and drafts in `src/frontend/src/features/projects/pages/ProjectAreasPage.tsx` (research R-12, FR-012, FR-015):
  - drafts live in page state with client ids. They are `SortableList` items after the saved rows, with disabled handles (FR-025);
  - "Add area" and "Add an area yourself" append a draft with focus in its name and a share of 100 when there are no stored areas and no drafts, else 0;
  - "Add area" is disabled at 20 (areas plus drafts) and says why;
  - a draft saves through `useAddProjectArea` and is replaced by the stored area; "Discard" removes it;
  - a saved row saves through `useUpdateProjectArea`, shows the "Area saved" toast, and keeps focus on Save;
  - `otherNames` is passed to each row
- [X] T067 [US2] Add the dirty set and the share preview to `ProjectAreasPage.tsx`. Rows report `onDirtyChange` and their typed share. `AreaShareTotal` gets the preview when typed shares differ from the stored ones, drafts included (FR-013). Leaving is guarded with `useUnsavedChangesGuard(dirty.size > 0 || drafts.length > 0)` and `UnsavedChangesDialog` (FR-017)
- [X] T068 [US2] Add deleting to `ProjectAreasPage.tsx`: "Delete" opens `DeleteProjectAreaDialog` with the row's unsaved state, and Confirm calls `useDeleteProjectArea` with the row's version. A 409 shows the row's conflict message, and a 404 removes the row. After a delete or discard, focus moves to the next row's handle, else the previous row's, else the section heading (FR-016)
- [X] T069 [US2] Add conflict and gone handling to `ProjectAreasPage.tsx` (FR-027, spec clarification 4):
  - on 409 `ProjectAreaChanged` or `ProjectAreasChanged` the row keeps its values, shows the message and offers "Load latest", which resets the row from a refetch after confirmation;
  - on 404 the page refetches the list. If the project is gone, it shows feature 003's "This project no longer exists" with the way home. If only the area is gone, the row becomes a draft that keeps its values, with the note "This area was deleted by someone else";
  - after any refetch, a changed row whose area is missing becomes such a draft, and an unchanged one leaves the list
- [X] T070 [US2] Extend `src/frontend/src/features/projects/projectAreas.test.tsx` for US2 (FR-032):
  - Save is enabled only when changed, with the request body, the toast and focus on Save; Enter saves from the name field;
  - field errors from the client (decimals, empty share) and from the server (name taken, share out of range);
  - "Add area": focus, a pre-filled 100 or 0, the draft's handle disabled, saving appends, discarding, disabled at 20 with the reason;
  - a name and a description containing `<script>` and `<b>` show as text and add no element (FR-029);
  - delete: confirm sends the version, cancel sends nothing; focus after delete and discard;
  - the total texts under, over and at 100 %, and the unsaved preview;
  - the unsaved-changes prompt for a changed row and for a draft;
  - a row conflict with "Load latest" and its confirmation;
  - an area deleted by someone else (404 on save, and missing after a refetch) becomes a draft with the note;
  - a 404 when the project is gone

**Checkpoint**: User Stories 1 and 2 work (quickstart A5 to A7, A12 to A18, A20, A24 to A26).

---

## Phase 5: User Story 3 - Reorder areas by drag and drop (Priority: P2)

**Goal**: Saved rows move by their handle with a mouse, by touch or with the keyboard. The new
order is stored at once, and it reverts on failure.

**Independent Test**: With six areas, drag "Project management" to the top and reload; move
"Delivery" one place up with the keyboard and reload (quickstart A8 to A11, A19).

### Server for User Story 3

- [X] T071 [P] [US3] Create `MoveProjectAreaRequest.cs` (+ validator: `Version` not empty) in `src/Drozdimate.Business.Api/Projects/Areas/` per data-model.md `MoveProjectAreaRequest.Position` and `MoveProjectAreaRequest.Version`
- [X] T072 [US3] Create `MoveProjectAreaCommand(Guid ProjectId, Guid AreaId, Guid UserId, MoveProjectAreaRequest Data)` and its handler in `src/Drozdimate.Business/Projects/Areas/MoveProjectAreaCommand.cs`: `MoveArea(areaId, Data.Position, Data.Version)`, `SaveAreasAsync`, return `ProjectAreasModel`. Register it in `src/Drozdimate.Business/ServiceExtensions.cs`
- [X] T073 [US3] Add `PUT …/areas/{areaId:guid}/position` (`MoveProjectArea`) to `src/Drozdimate.Server/Projects/ProjectAreasController.cs` with every `ProducesResponseType` from contracts/http-api.md, and add the action to `ProjectAreasAccessTests.cs`
- [X] T074 [P] [US3] Write `src/Drozdimate.Server.Tests/Projects/Areas/MoveProjectAreaTests.cs` per the test matrix row `MoveProjectAreaTests` (needs C1)
- [X] T075 [US3] Rebuild the server and run `npm run generate:api` in `src/frontend`

### Frontend for User Story 3

- [X] T076 [P] [US3] Add `useMoveProjectArea(id)` to `src/frontend/src/features/projects/api/` per contracts/frontend.md "API layer". `onMutate` writes the reordered list and keeps the previous one, `onError` restores it, `onSuccess` writes the response, and a 409 invalidates `projectKeys.areas(id)`
- [X] T077 [US3] Connect moves to the `SortableList` that T052 set up in `ProjectAreasPage.tsx` (FR-022 to FR-025):
  - `onMove` sends `toIndex + 1` with the cached list version;
  - the list is no longer always `disabled`: it is disabled only while a move or a delete is pending, not while a row saves;
  - a failure shows a toast; a 409 reloads the list while changed rows keep their values;
  - focus stays on the moved handle
- [X] T078 [US3] Extend `src/frontend/src/features/projects/projectAreas.test.tsx` for US3, driving moves through `onMove` (jsdom has no layout):
  - the request carries the position and the list version;
  - a failed move restores the order with a toast;
  - a 409 refetches while a changed row keeps its values;
  - dragging is disabled while a move or a delete is pending, and enabled again afterwards;
  - unsaved row values survive a move

**Checkpoint**: User Stories 1 to 3 work (quickstart A8 to A11, A19).

---

## Phase 6: User Story 4 - Areas on small screens (Priority: P3)

**Goal**: At phone width each row stacks, and the section stays fully usable, including
dragging, with no sideways scroll.

**Independent Test**: At about 360 wide, apply a template, edit and save a row, and reorder by
touch and by keyboard. The page never scrolls sideways (quickstart A21).

- [X] T079 [US4] In `src/frontend/src/features/projects/pages/ProjectAreasPage.module.scss`, make the row list a size container so `ProjectAreaRow` stacks below `md`. Let the total, "Add area" and its reason wrap, and use no `px`. Check that nothing overflows at 22.5rem
- [X] T080 [P] [US4] Add a mobile-viewport story with maximum-length values (100-character name without spaces, 1,000-character description) to `src/frontend/src/features/projects/components/ProjectAreaRow.stories.tsx`. Its browser play function checks that the row's `scrollWidth` does not exceed its `clientWidth` and that every action is reachable (User Story 4, scenario 3)

**Checkpoint**: All user stories are complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Gates, manual checks and documentation.

- [X] T081 [P] Check the new SCSS files for `px` and raw values (`npm run lint:css` in `src/frontend`) and fix any finding
- [X] T082 [P] Review new comments and XML docs with `/stop-slop` (Principle VIII), in `src/Drozdimate.Domain/Projects/`, `src/Drozdimate.Business/Projects/Areas/`, `src/Drozdimate.Server/Projects/ProjectAreasController.cs` and the new frontend files
- [X] T083 Run the automated gates from quickstart §5: `dotnet build src/Drozdimate.slnx` with no new warnings and `dotnet test --solution src/Drozdimate.slnx`. Then run `npm run generate:api`, `npm run lint`, `npm run build` and `npm run test` in `src/frontend`. Fix every failure (FR-034)
- [X] T084 Walk through quickstart §3 scenarios A1 to A26 against the running app (`aspire run` in `src/`) and note any deviation
  - Result (2026-12-22, scripted in Chromium against the running app): all scenarios pass, with one deviation and one bug found and fixed.
  - Deviation in A26: after Enter in the name field the row is saved, but focus stays in the name field, not on Save. Accepted by the developer; FR-012 and A26 now say so.
  - Fixed: a read of the areas that was still running when a change was stored could arrive later and put the old list back on screen (`storeProjectAreas.ts`, with a test for each of the five mutations).
- [X] T085 Ask the developer to run the manual check in quickstart §4 (widths, keyboard only, screen reader, touch, reduced motion, contrast) and record the date and result for the PR description
  - Result (2026-12-22): reviewed and approved by the developer.
- [X] T086 [P] Record the MartinDrozdik.DDD suggestions from plan.md "Library suggestions" in the final summary (`NumberValueObject<T>` with `NumberRules`; later, an ordered child-collection helper); do not edit the library repository
  - `NumberValueObject` shipped in 0.17.0 (2026-12-22); the packages are upgraded and `WorkloadShare` uses it.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: after Setup. Blocks every story.
  - T005 (C1) must be answered before T020 and before any server test runs.
  - T030 (API types) must finish before T034 and the feature components.
  - T045 (C2) must be approved before any page work (T052 onward).
- **US1 (Phase 3)**: after Foundational. The MVP. It creates the page, the route and the nav item.
- **US2 (Phase 4)**: after US1, because it extends `ProjectAreasPage.tsx` and wires "Add an area
  yourself" from the picker. Its server part (T055 to T063) can start right after Foundational.
- **US3 (Phase 5)**: after US2. The move works on saved rows, and the list is locked while a delete
  is pending. Its server part (T071 to T074) can start right after Foundational.
- **US4 (Phase 6)**: after US3. It checks the finished page at phone width, dragging included.
- **Polish (Phase 7)**: after every story.

### Within each phase

- Database → C1 → domain → tests → mapping → contracts → query and command → registration →
  controller action → server tests → API type regeneration → frontend hooks → page → frontend
  tests.
- Tasks that edit `Project.cs`, `ProjectAreasController.cs`, `ServiceExtensions.cs`,
  `ProjectAreasAccessTests.cs`, `ProjectAreasPage.tsx`, `routes.tsx` or `projectAreas.test.tsx`
  run one after another.
- Each `generate:api` run (T030, T050, T064, T075) follows the controller change of its phase.

### Parallel opportunities

- Foundational:
  - T002 ∥ T003;
  - T006 ∥ T007 ∥ T008, then T012 ∥ T013 ∥ T014 alongside T009 to T011;
  - T016 alongside T011;
  - T021, T022, T026 and T029 together;
  - T031, T033 (after T031), T035 and T037 together;
  - T039, T040, T041 and T042 together, after their inputs.
- US1: T046 ∥ T051 (different layers, once the types exist); T049 after T048.
- US2: T055 ∥ T056 ∥ T057 ∥ T058; tests T061 ∥ T062 ∥ T063 after T060.
- US3: T071 with T076 after T075; T074 after T073.
- Across stories: the server parts of US2 and US3 can run next to the US1 frontend.

---

## Parallel Example: Foundational domain

```text
Task: "Create ProjectAreaName in src/Drozdimate.Domain/Projects/ProjectAreaName.cs"
Task: "Create ProjectAreaDescription in src/Drozdimate.Domain/Projects/ProjectAreaDescription.cs"
Task: "Create WorkloadShare in src/Drozdimate.Domain/Projects/WorkloadShare.cs"

# then, alongside ProjectAreaDefinition, ProjectArea and Project:
Task: "Write ProjectAreaNameTests.cs"
Task: "Write ProjectAreaDescriptionTests.cs"
Task: "Write WorkloadShareTests.cs"
```

## Parallel Example: Foundational components

```text
Task: "Create NumberField in src/frontend/src/components/ui/Field/NumberField.tsx"
Task: "Create SortableList in src/frontend/src/components/ui/SortableList/"
Task: "Create AreaShareTotal in src/frontend/src/features/projects/components/AreaShareTotal.tsx"
Task: "Create AreaTemplatePicker in src/frontend/src/features/projects/components/AreaTemplatePicker.tsx"
Task: "Create DeleteProjectAreaDialog in src/frontend/src/features/projects/components/DeleteProjectAreaDialog.tsx"
```

## Parallel Example: User Story 2 server

```text
Task: "Create UpdateProjectAreaRequest in src/Drozdimate.Business.Api/Projects/Areas/"
Task: "Create AddProjectAreaCommand in src/Drozdimate.Business/Projects/Areas/AddProjectAreaCommand.cs"
Task: "Create UpdateProjectAreaCommand in src/Drozdimate.Business/Projects/Areas/UpdateProjectAreaCommand.cs"
Task: "Create DeleteProjectAreaCommand in src/Drozdimate.Business/Projects/Areas/DeleteProjectAreaCommand.cs"

# after the controller actions (T060):
Task: "Write AddProjectAreaTests.cs"
Task: "Write UpdateProjectAreaTests.cs"
Task: "Write DeleteProjectAreaTests.cs"
```

---

## Implementation Strategy

### MVP first (User Story 1)

1. Phase 1 and Phase 2, including C1 (database publish) and C2 (Storybook approval).
2. Phase 3 (US1): the Areas section with templates and the stored list.
3. **Stop and validate**: quickstart A1 to A4, `dotnet test`, `npm run test`.

### Incremental delivery

1. US1: a project gets a complete set of areas in one action.
2. US2: areas are edited, added and deleted in place, without losing typed values.
3. US3: areas are reordered by drag and drop and by keyboard.
4. US4: the section is checked and finished at phone width.
5. Polish: gates and manual checks.

Each step keeps every earlier test green (FR-034).

---

## Notes

- [P] tasks touch different files and do not depend on unfinished tasks.
- Never publish the database. Use checkpoint C1 (Principle III).
- Commit after each task or logical group, only when the developer asks.
- Generated `schema.d.ts` is never edited by hand.
- dnd-kit imports stay inside `src/frontend/src/components/ui/SortableList/` (research R-01).
