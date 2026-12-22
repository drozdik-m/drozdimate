---

description: "Task list for feature 006: Administration Seeds"
---

# Tasks: Administration Seeds

**Input**: Design documents from `specs/006-admin-seeds/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [seed-content.md](./seed-content.md),
[research.md](./research.md), [data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md),
[contracts/frontend.md](./contracts/frontend.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-020 to FR-022) and the constitution. Within a story, write the tests first and see
them fail.

**Organization**: Tasks are grouped by user story. The Foundational phase holds the test helpers and all reviewed
components, because the constitution orders the Storybook review (C1) before any page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: the user story the task belongs to (US1 to US3)
- Paths are relative to the repository root. `R-xx` refers to [research.md](./research.md).
- `data-model.md` is the source of the seed's fields and limits; tasks cite its fields instead of repeating them.

---

## Phase 1: Setup

**Purpose**: Start from a sound base. No packages and no schema change.

- [X] T001 Check the prerequisites of `specs/006-admin-seeds/quickstart.md` section 1: `dotnet build` and `dotnet test` on `src/Drozdimate.slnx` pass, which also shows that the Tests database has the tables of feature 005. If tables are missing, ask the developer to publish with `AskUserQuestion`; never publish yourself

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: What the stories share. The server part (T002, T003) and the components (T004 to T008) are independent.

### Test helpers

- [X] T002 [P] Let `AppFor` in `src/Drozdimate.Server.Tests/Projects/ProjectTestData.cs` take optional roles, `user` only by default, so tests can sign in as an administrator whose projects are cleaned up (R-08)
- [X] T003 [P] Add an optional number of matching commands to let through before failing to `src/Drozdimate.Server.Tests/Projects/DeadlockInterceptor.cs`, and expose how many went through; existing callers stay unchanged (R-08)

### Components

- [X] T004 [P] Create `src/frontend/src/components/ui/BackLink/` (`BackLink.tsx`, `BackLink.module.scss`, `BackLink.stories.tsx`, `BackLink.test.tsx`, `index.ts`) from the link in `src/frontend/src/features/projects/pages/ProjectLayout.tsx`, with the props of `contracts/frontend.md`. Leave `ProjectLayout` as it is until C1
- [X] T005 [P] Write `src/frontend/src/features/admin/components/SeedCard.test.tsx`: heading, description and button name; the dialog asks before anything runs; "Cancel" and Escape run nothing and return the focus; running blocks a second start, "Cancel" and Escape and is announced; success closes the dialog and returns the focus; each failure text of `contracts/frontend.md`; reopening shows no old error; another try succeeds
- [X] T006 Create `src/frontend/src/features/admin/components/SeedCard.tsx` and `SeedCard.module.scss` in the same folder with the props, states and texts of `contracts/frontend.md`. A rejected `onSeed` counts as a known failure only for an `ApiError` with a `title`, otherwise as an unknown result (R-05; after T005)
- [X] T007 Write `src/frontend/src/features/admin/components/SeedCard.stories.tsx` with the six stories of `contracts/frontend.md`, including two sample seeds side by side (FR-004; after T006)
- [X] T008 **Checkpoint C1**: run `npm run lint` and `npm run test` in `src/frontend`, then ask the developer with `AskUserQuestion` to review `BackLink` and `SeedCard` in Storybook (`src/frontend`, `npm run storybook`) at desktop and mobile widths. Wait for the approval before any page uses them (after T004, T007)

**Checkpoint**: helpers ready, components approved. Stories can start. T009 to T018 and US2 need no approval and can run while waiting for C1.

---

## Phase 3: User Story 1 - Create a test project (Priority: P1)

**Goal**: An administrator confirms the seed and gets a new "Test project" with its description and areas.

**Independent Test**: Run the seed, open the project from the message, and find the description and the 12 areas of
`seed-content.md`. The spec's test of US1 also compares the work items; that part passes with US2. Quickstart S2, S3, S8 to S10.

### Tests for User Story 1

- [X] T009 [P] [US1] Write `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs` with the cases of the test matrix in `contracts/http-api.md` that do not concern work items: 201 with `Location` and name, only member, in the caller's list, every formatting of FR-015, the areas of FR-016, no `\r` in the description and area texts, a second run beside a renamed first project, a missing `X-CSRF` (after T002)
- [X] T010 [P] [US1] Add the three refused callers of `POST /api/admin/seeds/test-project` (401, 403, 403) to `Matrix` in `src/Drozdimate.Server.Tests/Authentication/AccessRulesTests.cs`. Do not add a successful row: its clean-up cannot delete a member (R-08)
- [X] T011 [P] [US1] Extend `src/frontend/src/features/admin/admin.test.tsx` with the page cases of `contracts/frontend.md` except the back link: one request per confirmation, success toast and "Open project", the new project in a project list that was loaded before (FR-007), a 500 with and without problem details and a network failure, a 403 showing "No permission", the section showing when the figures fail

### Implementation for User Story 1

- [X] T012 [P] [US1] Create the records `src/Drozdimate.Business/Seeds/SeedArea.cs` (`SeedArea.Name`, `SeedArea.Description`, `SeedArea.Share`, `SeedArea.Items` of `data-model.md`) and `src/Drozdimate.Business/Seeds/SeedItem.cs` (`SeedItem.Name`, `SeedItem.Description`, `SeedItem.Children` of `data-model.md`), both `internal`
- [X] T013 [US1] Create `src/Drozdimate.Business/Seeds/TestProject/TestProjectContent.cs` with the project name, the description and the 12 areas exactly as in `specs/006-admin-seeds/seed-content.md`, still without items. "⏎" becomes a line break; multi-line texts go through `ReplaceLineEndings("\n")` (R-04; after T012)
- [X] T014 [US1] Create `src/Drozdimate.Business/Seeds/TestProject/TestProjectSeed.cs`: `Create(Guid userId)` builds the `Project` through the domain in the three steps of `data-model.md`, items included, so US2 adds content only (R-02; after T013)
- [X] T015 [US1] Create `src/Drozdimate.Business/Seeds/TestProject/SeedTestProjectCommand.cs` with its handler (one `SaveChangesAsync`, answers `ProjectMapping.ToModel`) and register it in `src/Drozdimate.Business/ServiceExtensions.cs` (R-03; after T014)
- [X] T016 [US1] Create `src/Drozdimate.Server/Admin/AdminSeedsController.cs` with `POST test-project` as in `contracts/http-api.md`, answering 201 with the address of `ProjectsController`'s `Get`. Build, so the OpenAPI document is regenerated, and run T009 and T010 (after T015)
- [X] T017 [US1] Run `npm run generate:api` in `src/frontend` to regenerate `src/frontend/src/lib/api/schema.d.ts` (after T016)
- [X] T018 [US1] Create `src/frontend/src/features/admin/api/useSeedTestProject.ts` with the cache rules for success, unknown result and 403 of `contracts/frontend.md` (R-06, R-07; after T017)
- [X] T019 [US1] Add the "Seeds" section with its own `SectionBoundary`, the card grid and the "Test Project" card to `src/frontend/src/features/admin/pages/AdminPage.tsx` and `src/frontend/src/features/admin/pages/AdminPage.module.scss`. Success shows the toast for 10 seconds with "Open project" (after T008, T011, T018)

**Checkpoint**: an administrator can create and open a project with a description and areas. The card already promises
work items, so ship it together with US2.

---

## Phase 4: User Story 2 - Find every situation in the test project (Priority: P1)

**Goal**: The seeded project contains all work items and all 24 situations.

**Independent Test**: Run the seed and find each row of the FR-017 table. Quickstart S4 to S7. Without the page, the
endpoint can be called directly.

### Tests for User Story 2

- [X] T020 [US2] Extend `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs`: items per area as in `data-model.md`; the situations of FR-017 on the stored project, by structure and length, each named in its assertion; no `\r` in any item text; the seeded project accepts a new item and the delete of an area with items (after T009)
- [X] T021 [US2] Add the failure case to `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs`: the database fails on a later insert of work items; assert an error answer, that at least one insert went through before, and that the caller has no project (FR-009; after T003, T020)

### Implementation for User Story 2

- [X] T022 [US2] Add all work items with their descriptions to `src/Drozdimate.Business/Seeds/TestProject/TestProjectContent.cs`, exactly as in `specs/006-admin-seeds/seed-content.md`, including D1 to D3. Split the areas into `private static` members so the file stays readable (after T014, T020)
- [X] T023 [US2] Compare the stored project with `specs/006-admin-seeds/seed-content.md` text by text with a throwaway script in the scratchpad, not in the repository, and fix differences in `src/Drozdimate.Business/Seeds/TestProject/TestProjectContent.cs` (FR-013; after T016, T022)

**Checkpoint**: the P1 scope is complete and can ship.

---

## Phase 5: User Story 3 - Go back to the projects (Priority: P2)

**Goal**: One click leads from Administration to the project list.

**Independent Test**: Open `/admin` by its address, choose "All projects", land on the list. Quickstart S1.

### Tests for User Story 3

- [X] T024 [US3] Add to `src/frontend/src/features/admin/admin.test.tsx`: the back link leads to the project list, and it is there while the figures load and after they fail (after T011)

### Implementation for User Story 3

- [X] T025 [US3] Add `BackLink` with the text "All projects" above the heading in `src/frontend/src/features/admin/pages/AdminPage.tsx` (after T008, T019, T024)
- [X] T026 [P] [US3] Use `BackLink` in `src/frontend/src/features/projects/pages/ProjectLayout.tsx` and remove the unused rules from `src/frontend/src/features/projects/pages/ProjectLayout.module.scss`. The existing tests in `src/frontend/src/features/projects/projects.test.tsx` stay green without changes (after T008)

**Checkpoint**: all stories work.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T027 Run the gates linked from `specs/006-admin-seeds/quickstart.md` section 5: `dotnet build` without new warnings, `dotnet test`, and in `src/frontend` `npm run lint`, `npm run build`, `npm run test`
- [X] T028 Run S1 to S10 and the manual checks of `specs/006-admin-seeds/quickstart.md`, and measure SC-002. List what needs a person (screen reader) for the developer instead of marking it as passed (after T027)
- [X] T029 [P] Align the documents in `specs/006-admin-seeds/` with what was built, including the measured duration

---

## Dependencies & Execution Order

- **Phase 1** first: it shows whether the Tests database is ready.
- **Phase 2**: T002 and T003 block server tests only. T004 to T008 block the pages only (T019, T025, T026).
- **Stories**:

```text
Foundational ──┬──> US1 ──> US2
               └──> US3
```

- **US2** adds content to the seed US1 builds. Its tasks need no frontend work.
- **US3** does not depend on the seeds. T025 follows T019 only because both edit `AdminPage.tsx`; without US1 it can go first.
- **Shared files**: `SeedTestProjectTests.cs` (T009, T020, T021), `TestProjectContent.cs` (T013, T022),
  `admin.test.tsx` (T011, T024), `AdminPage.tsx` (T019, T025).

## Parallel Examples

```text
Phase 2:             T002, T003, T004, T005
While C1 is open:    T009 to T018, then T020 to T023
US1 tests:           T009, T010, T011; beside them T012
US3:                 T026 beside T024
```

## Implementation Strategy

1. **MVP**: Phases 1 to 4. US1 alone works but creates a project without work items, so it is a checkpoint to validate,
   not something to ship.
2. **Then** US3, which is small and independent.
3. **Polish** after the last story.

## Notes

- Commit only when the developer asks.
- Ask with `AskUserQuestion` before any decision the documents do not cover (constitution, Principle VII).
- `seed-content.md` is binding until T022 is done. The developer approved it on 2026-12-22 (FR-015).
- No task on purpose: FR-012 (no setting is built) and FR-024 (a rule for later features, also in the constitution).
