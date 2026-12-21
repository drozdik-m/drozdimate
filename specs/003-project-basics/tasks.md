---

description: "Task list for feature 003: Project Basics"
---

# Tasks: Project Basics

**Input**: Design documents from `specs/003-project-basics/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md),
[contracts/frontend.md](./contracts/frontend.md), [quickstart.md](./quickstart.md)

**Tests**: Required. The spec asks for them (FR-037 to FR-041), and the constitution requires unit
tests for domain types, integration tests for every endpoint (success, edge, failure, auth),
Vitest for frontend logic, and Storybook stories for reusable components.

**Organization**: Tasks are grouped by user story. Shared database, domain, mapping, UI components
and the two checkpoints (C1 database publish, C2 Storybook review) sit in the Foundational phase,
because the constitution orders them before any feature page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: The user story the task belongs to (US1 to US6)
- Paths are relative to the repository root. Server code is under `src/`, the frontend under
  `src/frontend/`, and the database project under `db/DrozdimateDb/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: New packages and the new database schema.

- [X] T001 Add `@tanstack/react-form` ^1.33.6, `zod` ^4.6.7, `react-markdown` ^10.1.0 and `remark-gfm` ^4.0.1 to `src/frontend/package.json` with `npm install` in `src/frontend` (research R-01); commit the updated `package-lock.json`
- [X] T002 [P] Add `CREATE SCHEMA [projects];` to `db/DrozdimateDb/Security/Schemas.sql` (data-model.md "Database")

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The schema, the whole `Project` aggregate, its EF mapping, the shared contracts, the
shared frontend plumbing and the reviewed UI components. Every user story builds on them.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete, including checkpoints
C1 and C2.

### Database (Principle III)

- [X] T003 [P] Create `db/DrozdimateDb/projects/Project.sql` with columns, `CK_Project_Name` and `CK_Project_Description` per data-model.md `projects.Project` (`Id`, `Name`, `Description`, `CreatedAt`, `UpdatedAt`, `ConcurrencyToken`), grouped under `-- Section` comments as in `db/DrozdimateDb/users/User.sql`
- [X] T004 [P] Create `db/DrozdimateDb/projects/ProjectMember.sql` with `FK_ProjectMember_Project_ProjectId` (cascade), `FK_ProjectMember_User_UserId` (no cascade), `UX_ProjectMember_ProjectId_UserId` and `IX_ProjectMember_UserId` per data-model.md `projects.ProjectMember` (`ProjectId`, `UserId`), each index with a comment naming the query it serves
- [X] T005 Add `<Folder Include="projects" />`, `<Build Include="projects\Project.sql" />` and `<Build Include="projects\ProjectMember.sql" />` to `db/DrozdimateDb/DrozdimateDb.sqlproj`, then build the SQL project (`dotnet build db/DrozdimateDb/DrozdimateDb.sqlproj` or the IDE) without publishing it
- [X] T006 **Checkpoint C1**: ask with `AskUserQuestion`: *"Could you please publish the Local + Tests database?"* with options **"I did it"** and **"Not now"**. Never publish it yourself. On "Not now", continue with code work, skip tests that need `projects.*`, and state in every later summary that the database is not published

### Domain with unit tests (Principle I, IV)

- [X] T007 [P] Create the `ProjectName` value object in `src/Drozdimate.Domain/Projects/ProjectName.cs` per data-model.md `ProjectName.Value` and `ProjectName.ValueMaxLength` (trim, then validate; codes `ProjectNameEmpty`, `ProjectNameTooLong`), following the `FaqQuestion` pattern in the constitution
- [X] T008 [P] Create the `ProjectDescription` value object with `Empty` in `src/Drozdimate.Domain/Projects/ProjectDescription.cs` per data-model.md `ProjectDescription.Value` and `ProjectDescription.ValueMaxLength` (no trimming, `null` to empty; code `ProjectDescriptionTooLong`; length counted in UTF-16 code units, research R-04)
- [X] T009 [P] Create the `ProjectMember` child entity (`IDomainEntity<Guid>`) in `src/Drozdimate.Domain/Projects/ProjectMember.cs` per data-model.md `ProjectMember.Id` and `ProjectMember.UserId`, with an internal factory used only by `Project`
- [X] T010 Create the `Project` aggregate root in `src/Drozdimate.Domain/Projects/Project.cs` per data-model.md `Project.Id`, `Project.Name`, `Project.Description`, `Project.Members` and `Project.ConcurrencyToken`: `Create`, `Rename(name, expectedVersion)`, `UpdateDescription(description, expectedVersion)`, `AddMember`, `IsMember`, the `ProjectChanged` and `ProjectMemberAlreadyAdded` errors via `ErrorBuilder`, and a new token on every mutation (research R-05; depends on T007 to T009)
- [X] T011 [P] Write `src/Drozdimate.Domain.Tests/Projects/ProjectNameTests.cs`: accepted names, 100 characters accepted, 101 rejected, empty/whitespace/`null` rejected (`Assert.ThrowsAny<BusinessRuleException>` and error code), trimming, Unicode, equality via `EqualityAssert`
- [X] T012 [P] Write `src/Drozdimate.Domain.Tests/Projects/ProjectDescriptionTests.cs`: empty and `null` give `Empty`, stored exactly (leading and trailing blank lines, `\n`, Markdown, `<script>` text), 50,000 accepted, 50,001 rejected with code, an emoji counts as 2, equality
- [X] T013 Write `src/Drozdimate.Domain.Tests/Projects/ProjectTests.cs`: `Create` makes the creator the only member with an empty description; `Guid.Empty` creator rejected; `Rename` and `UpdateDescription` succeed with the current version and regenerate the token; both reject a stale version with `ProjectChanged` and change nothing; `AddMember` adds, regenerates the token and rejects a duplicate with `ProjectMemberAlreadyAdded`; `IsMember` true and false (depends on T010)

### Infrastructure mapping

- [X] T014 [P] Create `src/Drozdimate.Infrastructure/Conversions/Projects/ProjectNameConversion.cs` and `ProjectDescriptionConversion.cs` (`internal static` converters, as `EmailAddressConversion`)
- [X] T015 Create `src/Drozdimate.Infrastructure/Configurations/Projects/ProjectConfiguration.cs` and `ProjectMemberConfiguration.cs` per data-model.md "EF Core mapping" (`Project.Name`, `Project.Description` as `nvarchar(max)`, `Project.ConcurrencyToken`, `Project.Members` with shadow `ProjectId`, cascade, field access and `AutoInclude`; `ProjectMember.UserId`; public constant for `UX_ProjectMember_ProjectId_UserId`) (depends on T014)
- [X] T016 Add `public DbSet<Project> Projects => Set<Project>();` with XML docs to `src/Drozdimate.Infrastructure/AppDomainContext.cs`; run the existing `src/Drozdimate.Server.Tests/Contexts/AppDomainContextTests.cs` against the published Tests database to confirm the model matches the schema (needs C1)

### Shared server contracts and access

- [X] T017 [P] Create `src/Drozdimate.Business.Api/Projects/ProjectLimits.cs` (`NameMaxLength`, `DescriptionMaxLength` equal to data-model.md `ProjectName.ValueMaxLength` and `ProjectDescription.ValueMaxLength`) and `ProjectErrorCodes.cs` (the five codes listed in data-model.md "Error codes")
- [X] T018 [P] Create `src/Drozdimate.Business.Api/Projects/ProjectModel.cs` per data-model.md `ProjectModel.Id`, `ProjectModel.Name`, `ProjectModel.Description` and `ProjectModel.Version` (the aggregate's concurrency token), and `ProjectListModel.cs` per data-model.md `ProjectListModel.Id` and `ProjectListModel.Name`
- [X] T019 [P] Add a protected `CurrentUserId` property to `src/Drozdimate.Server/Authentication/ApiControllerBase.cs` that reads `SessionClaims.GetUserId(User)` and throws `BusinessNotFoundException` when the session has none (research R-06)
- [X] T020 Create `src/Drozdimate.Server/Projects/ProjectsController.cs`: route `api/projects`, `[Tags("Projects")]`, derives from `ApiControllerBase`, primary constructor with `IMediator`, no actions yet (each user story adds its actions; contracts/http-api.md)
- [X] T021 [P] Create `src/Drozdimate.Server.Tests/Projects/ProjectTestData.cs`: owns a `UserTestData`, creates users through `UserTestData.SignInAsync`, creates projects through the domain (`Project.Create`) saved via `AppDomainContext`, adds extra members via `Project.AddMember`, and in `DisposeAsync` deletes its projects before disposing the user data (research R-03, R-15)

### Shared frontend plumbing

- [X] T022 [P] Extend `ApiError` with `errors: Record<string, string[]>` parsed from the problem-details `errors` object in `src/frontend/src/lib/api/errors.ts`, with tests in `src/frontend/src/lib/api/errors.test.ts` (well-formed, missing, malformed values ignored)
- [X] T023 [P] Create `src/frontend/src/features/projects/limits.ts` (`nameMaxLength`, `descriptionMaxLength`, a comment pointing to `ProjectLimits`) and `schemas.ts` (Zod `projectNameSchema` trims then checks, `projectDescriptionSchema`) per data-model.md `ProjectName.Value` and `ProjectDescription.Value`, with `schemas.test.ts`

### UI components with stories and tests (Principle V; contracts/frontend.md "Components")

- [X] T024 [P] Create `AlertDialog` parts on Base UI `AlertDialog` in `src/frontend/src/components/ui/AlertDialog/` (`AlertDialog.tsx`, `.module.scss`, `.stories.tsx` with default, danger, form content and pending states, `.test.tsx` for open, focus trap, Escape, focus return, `index.ts`)
- [X] T025 [P] Create `TextArea.tsx` and `TextAreaField.tsx` in `src/frontend/src/components/ui/Field/` (monospace token, about 20 lines minimum, auto-grow then scroll, counter `n / max` linked by `aria-describedby` and announced near the limit), export from `index.ts`, and add stories (default, long text, near limit, over limit, disabled) and `TextAreaField.test.tsx`
- [X] T026 [P] Create `Tabs` parts on Base UI `Tabs` in `src/frontend/src/components/ui/Tabs/` with `keepMounted` support, stories and `Tabs.test.tsx` (arrow keys, selected state)
- [X] T027 [P] Create `MarkdownView` in `src/frontend/src/components/ui/MarkdownView/`: `react-markdown` + `remark-gfm`, `skipHtml`, the default safe `urlTransform`, links with `target="_blank" rel="noopener noreferrer"`, images rendered as links with their alt text, tables in a scroll container, "Nothing to preview" for empty input, design-token typography, lazily loadable default export (research R-10); stories and `MarkdownView.test.tsx` (table, empty, HTML dropped, `javascript:` removed, image as link)
- [X] T028 [P] Create `Toast` (`ToastProvider`, `ToastViewport`, `useToast`) on Base UI `Toast` in `src/frontend/src/components/ui/Toast/` (polite announcement, reduced motion), stories and `Toast.test.tsx`; mount the provider and viewport in `src/frontend/src/app/providers.tsx` (research R-17)
- [X] T029 [P] Create `EmptyState` (title, text, optional action slot) in `src/frontend/src/components/ui/EmptyState/` with stories and a test
- [X] T030 [P] Create `SectionLayout` (`Root`, `Nav`, `NavItem` with a `render` element, `Content`) in `src/frontend/src/components/layout/SectionLayout/`: mobile-first horizontal row scrolling inside itself, two-column grid from `up(md)`, `<nav aria-label>`, `aria-current="page"`, current state shown by border, background and weight (research R-09); stories for desktop, mobile viewport, many items, long name and focus; `SectionLayout.test.tsx`
- [X] T031 Create `src/frontend/src/lib/forms/` with `useAppForm.ts` (`createFormHook` binding `TextField`, `TextAreaField` and `SubmitButton`), `SubmitButton.tsx` (disabled and showing progress while submitting) and `toFieldErrors.ts` (last path segment, case-insensitive, unknown keys and `code` to a form message), plus `toFieldErrors.test.ts` and an `index.ts` (research R-12; depends on T022 and T025)
- [X] T032 Create the presentational two-step `DeleteProjectDialog` in `src/frontend/src/features/projects/components/DeleteProjectDialog.tsx` (+ `.module.scss`, `.stories.tsx`, `.test.tsx`) on `AlertDialog` per research R-14: props `projectName`, `open`, `onOpenChange`, `onConfirm`, `pending`, `error`, no data fetching; step 1 warning with "Continue", step 2 exact-name match (ordinal, no trimming), reset to step 1 on close, not dismissible while pending. Stories: step 1, step 2 not matching, step 2 matching, pending, error. Tests: Cancel and Escape at each step, the delete button disabled for a case or space mismatch and enabled for the exact name, `onConfirm` called once (FR-029, FR-030, FR-040; depends on T024)
- [X] T033 Run `npm run lint`, `npm run test:unit` and `npm run test:storybook` in `src/frontend`; fix a11y violations in the new stories
- [X] T034 **Checkpoint C2**: ask the developer with `AskUserQuestion` to review `AlertDialog`, `TextAreaField`, `Tabs`, `MarkdownView`, `Toast`, `EmptyState`, `SectionLayout` and the two-step `DeleteProjectDialog` in Storybook (`npm run storybook`, desktop and mobile viewports) and approve them; apply requested changes before any page work

**Checkpoint**: Foundation ready. The database is published (or recorded as not published), the
domain is tested, and the components are approved.

---

## Phase 3: User Story 1 - See my projects and create a new one (Priority: P1) 🎯 MVP

**Goal**: The home page lists the user's projects with loading, error and empty states. "New
project" creates one by name and lands on its detail page.

**Independent Test**: Sign in as a user with no projects, see the empty state, create "Garden",
land on its detail page, go home and see it listed; a second user does not see it (quickstart
V1 to V6).

### Server for User Story 1

- [X] T035 [P] [US1] Create `CreateProjectRequest` and `CreateProjectRequestValidator` in `src/Drozdimate.Business.Api/Projects/CreateProjectRequest.cs` per data-model.md `CreateProjectRequest.Name` (limits from `ProjectLimits`)
- [X] T036 [P] [US1] Create `GetProjectListQuery(Guid UserId)` and its handler in `src/Drozdimate.Business/Projects/GetProjectListQuery.cs`: `AsNoTracking`, membership filter, `Select` to `ProjectListModel`, `OrderBy(Name).ThenBy(Id)` (research R-08)
- [X] T037 [P] [US1] Create `GetProjectQuery(Guid Id, Guid UserId)` and its handler in `src/Drozdimate.Business/Projects/GetProjectQuery.cs`: membership filter, `BusinessNotFoundException` when nothing matches (research R-06), map to `ProjectModel`
- [X] T038 [P] [US1] Create `CreateProjectCommand(Guid UserId, CreateProjectRequest Data)` returning the new id, with its handler, in `src/Drozdimate.Business/Projects/CreateProjectCommand.cs` (`Project.Create`, one `SaveChangesAsync`)
- [X] T039 [US1] Register `GetProjectListQuery`, `GetProjectQuery` and `CreateProjectCommand` under a `// Projects` comment in `src/Drozdimate.Business/ServiceExtensions.cs`
- [X] T040 [US1] Add `GET /api/projects` (`GetProjectList`), `POST /api/projects` (`CreateProject`, 201 + `Location` via `CreatedAtAction`, returns `ActionResult<ProjectModel>`) and `GET /api/projects/{id:guid}` (`GetProject`) to `src/Drozdimate.Server/Projects/ProjectsController.cs`, with `EndpointName`, `EndpointSummary` and every `ProducesResponseType` from contracts/http-api.md
- [X] T041 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/ProjectListTests.cs` per the test matrix row `ProjectListTests` (own projects only, `[]`, case-insensitive order, duplicate names)
- [X] T042 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/CreateProjectTests.cs` per the test matrix row `CreateProjectTests`, including the missing `X-CSRF` case (the controller's CSRF test)
- [X] T043 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/GetProjectTests.cs` per the test matrix row `GetProjectTests` (member, unknown 404, non-member 404, malformed id 404)
- [X] T044 [P] [US1] Create `src/Drozdimate.Server.Tests/Projects/ProjectsAccessTests.cs`: an `EndpointSmokeTester` theory over the three actions, with no session (401) and a session without `user` (403)
- [X] T045 [US1] Build the server so `src/Drozdimate.Server/openapi/Drozdimate.Server.json` updates, then run `npm run generate:api` in `src/frontend` to regenerate `src/frontend/src/lib/api/schema.d.ts`

### Frontend for User Story 1

- [X] T046 [US1] Create `src/frontend/src/features/projects/api/` with `projectKeys`, `projectListQuery`, `projectQuery(id)` and `useCreateProject` (seeds the detail cache, invalidates the list) per contracts/frontend.md "API layer"
- [X] T047 [P] [US1] Create `ProjectList` in `src/frontend/src/features/projects/components/ProjectList.tsx` (+ `.module.scss`): loading, error with retry, `EmptyState` with "New project", `Card` links that wrap long names
- [X] T048 [P] [US1] Create `CreateProjectDialog` in `src/frontend/src/features/projects/components/CreateProjectDialog.tsx`: `useAppForm` with `projectNameSchema`, server field errors via `toFieldErrors`, cancel creates nothing, success navigates to `/projects/$projectId`
- [X] T049 [US1] Create `ProjectLayout` in `src/frontend/src/features/projects/pages/ProjectLayout.tsx` (+ `.module.scss`): the project name as `h1` (wrapping long names) and an `Outlet`; export the public API from `src/frontend/src/features/projects/index.ts`
- [X] T050 [US1] Add the `/projects/$projectId` route to `src/frontend/src/app/router/routes.tsx`: `params.parse` turns a non-GUID into `notFound()`, the loader runs `ensureQueryData(projectQuery(id))` and turns a 404 `ApiError` into `notFound()` (contracts/frontend.md "Routes")
- [X] T051 [US1] Rewrite `src/frontend/src/features/home/pages/HomePage.tsx` (+ `.module.scss`): heading "Projects", "New project" with `CreateProjectDialog`, `ProjectList`, and the admin link for admins; remove the greeting and roles list (research R-16)
- [X] T052 [US1] Update the feature 002 tests that assert the "Hello, …" greeting and the roles list, in `src/frontend/src/features/auth/auth.test.tsx` and `src/frontend/src/features/errors/errors.test.tsx`, to the new home content ("Projects" heading). Keep the admin-link visibility checks and the header's e-mail fallback when there is no display name
- [X] T053 [US1] Write the US1 part of `src/frontend/src/features/projects/projects.test.tsx` with MSW: list order kept, empty state, error with retry, create success navigates, empty and too-long names, server field error on the field, cancel, unknown project shows "page not found"

**Checkpoint**: User Story 1 works on its own (quickstart V1 to V6).

---

## Phase 4: User Story 2 - Write the project description (Priority: P1)

**Goal**: The Description section with a large text area, a counter, Write / Preview, Save, a
conflict message and the unsaved-changes guard.

**Independent Test**: Open a project, write multi-paragraph Markdown, save, reload, and see the same
text; Preview shows it formatted; leaving with unsaved text asks first (quickstart V7 to V13).

### Server for User Story 2

- [X] T054 [P] [US2] Create `UpdateProjectDescriptionRequest` and its validator in `src/Drozdimate.Business.Api/Projects/UpdateProjectDescriptionRequest.cs` per data-model.md `UpdateProjectDescriptionRequest.Description` and `UpdateProjectDescriptionRequest.Version` (empty description allowed; version not empty)
- [X] T055 [US2] Create `UpdateProjectDescriptionCommand(Guid Id, Guid UserId, UpdateProjectDescriptionRequest Data)` and its handler in `src/Drozdimate.Business/Projects/UpdateProjectDescriptionCommand.cs`: tracked load with the membership filter, `UpdateDescription(…, Data.Version)`, one save, `DbUpdateConcurrencyException` rethrown as `ProjectChanged` (research R-05); register it in `src/Drozdimate.Business/ServiceExtensions.cs`
- [X] T056 [US2] Add `PUT /api/projects/{id:guid}/description` (`UpdateProjectDescription`) returning `ProjectModel` (command, then `GetProjectQuery`) to `src/Drozdimate.Server/Projects/ProjectsController.cs`, and the action to `src/Drozdimate.Server.Tests/Projects/ProjectsAccessTests.cs`
- [X] T057 [P] [US2] Write `src/Drozdimate.Server.Tests/Projects/UpdateProjectDescriptionTests.cs` per the test matrix row `UpdateProjectDescriptionTests` (exact storage, 50,000 accepted, 50,001 rejected, more than 4,000 characters, empty clears, stale version, two saves with one version, non-member 404)
- [X] T058 [US2] Rebuild the server and run `npm run generate:api` in `src/frontend`

### Frontend for User Story 2

- [X] T059 [P] [US2] Add `useUpdateProjectDescription` (writes the response into the detail cache) and `isProjectChanged` to `src/frontend/src/features/projects/api/`
- [X] T060 [P] [US2] Create `useUnsavedChangesGuard(isDirty)` in `src/frontend/src/features/projects/hooks/useUnsavedChangesGuard.ts` on TanStack Router `useBlocker` (`withResolver`, `enableBeforeUnload`), and `UnsavedChangesDialog` ("Stay" / "Leave without saving") in `src/frontend/src/features/projects/components/UnsavedChangesDialog.tsx` (research R-13)
- [X] T061 [US2] Create `ProjectDescriptionForm` in `src/frontend/src/features/projects/components/ProjectDescriptionForm.tsx` (+ `.module.scss`): `Tabs` Write / Preview with `keepMounted`, `TextAreaField` with counter, a lazy `MarkdownView` with `LoadingState` fallback, Save disabled when unchanged or pending, toast "Description saved", reset to the saved value and version. The form takes its starting value and version from the project data when it mounts and after its own successful save only; a background refetch of `projectQuery` never resets it, so typed text is never replaced. `ProjectChanged` inline error with a confirmed "Load latest version", a 404 "This project no longer exists" message with a home link, and the unsaved-changes guard (contracts/frontend.md "Behaviour rules")
- [X] T062 [US2] Create `ProjectDescriptionPage` in `src/frontend/src/features/projects/pages/ProjectDescriptionPage.tsx`, and add the `description` child route and the index route redirecting to it (replace) in `src/frontend/src/app/router/routes.tsx`
- [X] T063 [US2] Extend `src/frontend/src/features/projects/projects.test.tsx` for US2: Description opens by default, text saved exactly, Save disabled when unchanged, counter and over-limit error, Preview formats Markdown and keeps unsaved text, raw HTML and `<script>` not executed, link `target` and `rel`, unsaved-changes "Stay" and "Leave", `ProjectChanged` keeps the text and offers reload, save failure keeps the text, a 404 on save shows "This project no longer exists" with a home link, and a background refetch (window focus) returning a newer project does not replace unsaved text

**Checkpoint**: User Stories 1 and 2 work (quickstart V7 to V13).

---

## Phase 5: User Story 3 - Rename the project in Settings (Priority: P2)

**Goal**: The Settings section with the name form.

**Independent Test**: Open `/projects/<id>/settings`, rename "Garden" to "Garden 2027", save, and
see the new name in the heading and the home list (quickstart V14, V15).

- [X] T064 [P] [US3] Create `RenameProjectRequest` and its validator in `src/Drozdimate.Business.Api/Projects/RenameProjectRequest.cs` per data-model.md `RenameProjectRequest.Name` and `RenameProjectRequest.Version`
- [X] T065 [US3] Create `RenameProjectCommand(Guid Id, Guid UserId, RenameProjectRequest Data)` and its handler in `src/Drozdimate.Business/Projects/RenameProjectCommand.cs` (same load, version and conflict handling as T055); register it in `src/Drozdimate.Business/ServiceExtensions.cs`
- [X] T066 [US3] Add `PUT /api/projects/{id:guid}/name` (`RenameProject`) returning `ProjectModel` to `src/Drozdimate.Server/Projects/ProjectsController.cs`, and the action to `src/Drozdimate.Server.Tests/Projects/ProjectsAccessTests.cs`
- [X] T067 [P] [US3] Write `src/Drozdimate.Server.Tests/Projects/RenameProjectTests.cs` per the test matrix row `RenameProjectTests`
- [X] T068 [US3] Rebuild the server and run `npm run generate:api` in `src/frontend`
- [X] T069 [P] [US3] Add `useRenameProject` (writes the detail cache, invalidates the list) to `src/frontend/src/features/projects/api/`
- [X] T070 [US3] Create `RenameProjectForm` in `src/frontend/src/features/projects/components/RenameProjectForm.tsx`: `useAppForm` with `projectNameSchema`, Save disabled when unchanged, toast "Name saved", the same starting-value rule (no reset on background refetch), `ProjectChanged` and 404 handling as in T061, and the unsaved-changes guard from T060
- [X] T071 [US3] Create `ProjectSettingsPage` in `src/frontend/src/features/projects/pages/ProjectSettingsPage.tsx` (+ `.module.scss`) containing `RenameProjectForm`, and add the `settings` child route in `src/frontend/src/app/router/routes.tsx`
- [X] T072 [US3] Extend `src/frontend/src/features/projects/projects.test.tsx` for US3: the field holds the current name, save updates heading and list, whitespace-only and too-long names rejected, unsaved-changes guard, a 404 on save shows "This project no longer exists", and a background refetch does not replace an edited name

**Checkpoint**: User Story 3 works (quickstart V14, V15).

---

## Phase 6: User Story 4 - Delete a project with two-step confirmation (Priority: P2)

**Goal**: The danger area in Settings and the two-step deletion dialog.

**Independent Test**: Cancel at step 1 and at step 2 and the project stays. Complete both steps and
the project is gone from the list, and its address shows "page not found" (quickstart V16 to V18).

- [X] T073 [US4] Create `DeleteProjectCommand(Guid Id, Guid UserId)` and its handler in `src/Drozdimate.Business/Projects/DeleteProjectCommand.cs` (membership filter, `BusinessNotFoundException`, `Remove` with members cascading); register it in `src/Drozdimate.Business/ServiceExtensions.cs`
- [X] T074 [US4] Add `DELETE /api/projects/{id:guid}` (`DeleteProject`, 204) to `src/Drozdimate.Server/Projects/ProjectsController.cs`, and the action to `src/Drozdimate.Server.Tests/Projects/ProjectsAccessTests.cs`
- [X] T075 [P] [US4] Write `src/Drozdimate.Server.Tests/Projects/DeleteProjectTests.cs` per the test matrix row `DeleteProjectTests` (memberships removed, second delete 404, non-member 404, missing `X-CSRF`)
- [X] T076 [US4] Rebuild the server and run `npm run generate:api` in `src/frontend`
- [X] T077 [P] [US4] Add `useDeleteProject` (removes the detail cache entry, invalidates the list) to `src/frontend/src/features/projects/api/`
- [X] T078 [US4] Create `DeleteProjectArea` in `src/frontend/src/features/projects/components/DeleteProjectArea.tsx` (+ `.module.scss`): a separated danger area with "Delete project" that opens the reviewed `DeleteProjectDialog` (T032) and connects it to `useDeleteProject`. Success navigates home with the "Project deleted" toast; failure passes the error to the dialog, which stays open. Add the area to `ProjectSettingsPage.tsx`
- [X] T079 [US4] Extend `src/frontend/src/features/projects/projects.test.tsx` for US4 with MSW: cancelling at either step sends no request, success navigates home with the toast and the project is gone from the list, failure keeps the dialog open with the error (the step rules are tested in T032)

**Checkpoint**: User Story 4 works (quickstart V16 to V18).

---

## Phase 7: User Story 5 - Section menu that adapts to the screen (Priority: P2)

**Goal**: The project detail uses `SectionLayout`: a left column on wide screens and a top row on
phones, with addressable sections and a fallback for unknown ones.

**Independent Test**: At desktop width the menu is on the left; at phone width it is a row above
the content; switching works by mouse, touch and keyboard; `/projects/<id>/nope` opens Description
(quickstart V19, manual check 1 and 2).

- [X] T080 [US5] Wire `SectionLayout` into `src/frontend/src/features/projects/pages/ProjectLayout.tsx`: a `nav` labelled "Project sections" with "Description" and "Settings" `NavItem`s rendering TanStack `Link`s (active state from the router), the `Outlet` in `Content`
- [X] T081 [US5] Add the splat child route `/projects/$projectId/$` redirecting (replace) to `description` in `src/frontend/src/app/router/routes.tsx` (FR-018)
- [X] T082 [US5] Extend `src/frontend/src/features/projects/projects.test.tsx` for US5: `aria-current` follows the address, clicking a section changes the address, back and forward restore the section, the unknown section redirects, and switching sections with unsaved text triggers the guard

**Checkpoint**: User Story 5 works.

---

## Phase 8: User Story 6 - Projects are shared by their members (Priority: P3)

**Goal**: Prove that every member of a shared project has equal access and outsiders get "not
found". No UI adds members (FR-007).

**Independent Test**: With two users stored as members of one project, both list, open, edit and
delete it; a third user gets 404 everywhere (spec US6).

- [X] T083 [P] [US6] Add shared-project cases to `src/Drozdimate.Server.Tests/Projects/ProjectListTests.cs` and `GetProjectTests.cs`: a project with two members (seeded with `ProjectTestData` and `AddMember`) is listed for and readable by both
- [X] T084 [P] [US6] Add shared-project cases to `src/Drozdimate.Server.Tests/Projects/UpdateProjectDescriptionTests.cs` and `RenameProjectTests.cs`: the second member saves; the first member then reads the saved value; the first member's stale version gets `ProjectChanged`
- [X] T085 [P] [US6] Add shared-project cases to `src/Drozdimate.Server.Tests/Projects/DeleteProjectTests.cs`: either member deletes; the project and both memberships are gone and absent from the other member's list
- [X] T086 [US6] Add an outsider test class `src/Drozdimate.Server.Tests/Projects/ProjectOutsiderTests.cs`: a non-member gets 404 on read, rename, description and delete, and the project is unchanged afterwards (US6 scenario 3)

**Checkpoint**: All user stories are complete.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Gates, manual checks and documentation.

- [X] T087 [P] Check the new SCSS files for `px` and raw values (`npm run lint:css` in `src/frontend`) and fix any finding
- [X] T088 [P] Review new comments and docs with `/stop-slop` (Principle VIII), including XML docs in `src/Drozdimate.Domain/Projects/` and `src/Drozdimate.Server/Projects/`
- [X] T089 Run the automated gates from quickstart §5: `dotnet build src/Drozdimate.slnx` with no new warnings, `dotnet test --solution src/Drozdimate.slnx`, then `npm run generate:api`, `npm run lint`, `npm run build` and `npm run test` in `src/frontend`; fix every failure (FR-041)
- [ ] T090 Walk through quickstart §3 scenarios V1 to V21 against the running app (`aspire run` in `src/`) and note any deviation
- [X] T091 Ask the developer to run the manual check in quickstart §4 (widths, keyboard only, screen reader, contrast, long text) and record the date and result for the PR description
- [X] T092 [P] Record the MartinDrozdik.DDD suggestions from plan.md "Library suggestions" for the developer (conflict exception mapped to 409; current-user-id accessor) in the final summary; do not edit the library repository

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: after Setup. Blocks every story.
  - T006 (C1) must be answered before T016 and before any server test runs.
  - T034 (C2) must be approved before any page or other feature component (T046 onward).
- **US1 (Phase 3)**: after Foundational. The MVP.
- **US2 (Phase 4)**: after US1. It opens projects through the detail route and `GetProjectQuery`
  from US1.
- **US3 (Phase 5)**: after US1. It reuses the unsaved-changes guard and the conflict handling from
  US2 (T060, T061). Do it after US2, or move T060 forward.
- **US4 (Phase 6)**: after US3. The delete area lives on the Settings page from US3.
- **US5 (Phase 7)**: after US2 and US3. The menu links to both sections.
- **US6 (Phase 8)**: after US1 to US4. It extends their server tests.
- **Polish (Phase 9)**: after every story.

### Within each story

- Contracts (Business.Api) → commands and queries → registration → controller action → server
  tests → API type regeneration → frontend hooks → components → pages and routes → frontend tests.
- Tasks that edit `ProjectsController.cs`, `ServiceExtensions.cs`, `routes.tsx`,
  `ProjectsAccessTests.cs` or `projects.test.tsx` run one after another.

### Parallel opportunities

- Setup: T001 ∥ T002.
- Foundational: T003 ∥ T004; T007 ∥ T008 ∥ T009, then T011 ∥ T012 alongside T010; T014, T017,
  T018, T019, T021 together; T022, T023 and T024 to T030 together (seven independent component
  folders); then the forms plumbing and `DeleteProjectDialog`, which build on them.
- US1: T035 ∥ T036 ∥ T037 ∥ T038; tests T041 ∥ T042 ∥ T043 ∥ T044; T047 ∥ T048.
- US2: T054 with T059 and T060 (different layers); T057 after T056.
- US3 and US4: requests, hooks and server test files in parallel, as marked.
- US6: T083 ∥ T084 ∥ T085.

---

## Parallel Example: Foundational components

```text
Task: "Create AlertDialog parts in src/frontend/src/components/ui/AlertDialog/"
Task: "Create TextArea and TextAreaField in src/frontend/src/components/ui/Field/"
Task: "Create Tabs parts in src/frontend/src/components/ui/Tabs/"
Task: "Create MarkdownView in src/frontend/src/components/ui/MarkdownView/"
Task: "Create Toast in src/frontend/src/components/ui/Toast/"
Task: "Create EmptyState in src/frontend/src/components/ui/EmptyState/"
Task: "Create SectionLayout in src/frontend/src/components/layout/SectionLayout/"
```

## Parallel Example: User Story 1

```text
Task: "Create CreateProjectRequest + validator in src/Drozdimate.Business.Api/Projects/CreateProjectRequest.cs"
Task: "Create GetProjectListQuery in src/Drozdimate.Business/Projects/GetProjectListQuery.cs"
Task: "Create GetProjectQuery in src/Drozdimate.Business/Projects/GetProjectQuery.cs"
Task: "Create CreateProjectCommand in src/Drozdimate.Business/Projects/CreateProjectCommand.cs"

# after the controller actions (T040):
Task: "Write ProjectListTests.cs"
Task: "Write CreateProjectTests.cs"
Task: "Write GetProjectTests.cs"
Task: "Create ProjectsAccessTests.cs"
```

---

## Implementation Strategy

### MVP first (User Story 1)

1. Phase 1 and Phase 2, including C1 (database publish) and C2 (Storybook approval).
2. Phase 3 (US1): the home list and creation.
3. **Stop and validate**: quickstart V1 to V6, `dotnet test`, `npm run test`.

### Incremental delivery

1. US1: projects can be created and listed.
2. US2: projects get their description (the core content).
3. US3 and US4: rename and delete in Settings.
4. US5: the adaptive section menu ties the sections together.
5. US6: shared-membership guarantees proven by tests.
6. Polish: gates and manual checks.

Each step keeps every earlier test green (FR-041).

---

## Notes

- [P] tasks touch different files and do not depend on unfinished tasks.
- Never publish the database. Use checkpoint C1 (Principle III).
- Commit after each task or logical group, only when the developer asks.
- Generated `schema.d.ts` is never edited by hand.
