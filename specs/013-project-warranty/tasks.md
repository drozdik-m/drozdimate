---

description: "Task list for feature 013: Project Warranty"
---

# Tasks: Project Warranty

**Input**: Design documents from `specs/013-project-warranty/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/http-api.md](./contracts/http-api.md), [contracts/frontend.md](./contracts/frontend.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-009 to FR-012) and the constitution. Write them first and see them fail.

**Database**: Two new columns. Only the developer publishes them, at checkpoint P1.

**Organization**: The feature has one user story. Its phase goes from the domain to the page, with two checkpoints: P1 (publish) and C1 (Storybook review).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to
- Paths are relative to the repository root. `R-xx` refers to [research.md](./research.md).
- `data-model.md` is the source of every value and limit; tasks cite its fields instead of repeating them.
- "Test matrix" is the table in [contracts/http-api.md](./contracts/http-api.md#test-matrix); "contract" alone is
  [contracts/frontend.md](./contracts/frontend.md).

---

## Phase 1: Setup

**Purpose**: A known starting point. No packages or projects are added.

- [X] T001 Run the gates of `specs/004-project-areas/quickstart.md` section 5 on the unchanged code and note anything that already fails, so later failures can be told apart

---

## Phase 2: Foundational

Nothing to do: features 003 and 008 have Settings, its guard for unsaved changes, the project endpoints and the form that serves as the model.

---

## Phase 3: User Story 1 - Set the warranty of a project (Priority: P1) 🎯 MVP

**Goal**: Every project has a warranty of 20 %, which its members can change in Settings.

**Independent Test**: Create a project, open its Settings and see 20 %. Change it to 30, save, reload, and see 30 %. Another project still shows 20 %, and every
number in Work items and Risks is the same as before.

### Domain

- [X] T002 [P] [US1] Write `src/Drozdimate.Domain.Tests/Projects/WarrantyTests.cs`, modelled on `WorkloadShareTests`: both limits and values between them, values outside them with code, detail key and message, the default, equality
- [X] T003 [P] [US1] Write `src/Drozdimate.Domain.Tests/Projects/ProjectWarrantyTests.cs`, modelled on `ProjectEstimationSettingsTests`: a new project has the default; a change stores the value with a new version and leaves the versions of the project and the estimation settings alone; the results of `CalculateEffort` and `CalculateRiskReserve` stay the same; an outdated version is a conflict with its code and changes nothing; a rename and a change of the estimation settings in between are no conflict
- [X] T004 [US1] Create the value object `src/Drozdimate.Domain/Projects/Warranty.cs` as in the section "Warranty" of `data-model.md`, modelled on `WorkloadShare`. In `src/Drozdimate.Domain/Projects/Project.cs`, add the members of the section "Project" (`data-model.md`: `Project.Warranty`, `Project.WarrantyConcurrencyToken`), with `ChangeWarranty` and `WarrantyChangedException` built like `UpdateEstimationSettings` and its exception. T002 and T003 pass (after T002, T003)

### Database and mapping

- [X] T005 [US1] Add both columns to `db/DrozdimateDb/projects/Project.sql` with the types and the check of the section "Database" (`data-model.md`: `Project.Warranty`, `Project.WarrantyConcurrencyToken`). Create `src/Drozdimate.Infrastructure/Conversions/Projects/WarrantyConversion.cs`, modelled on `WorkloadShareConversion`, and map both properties in `src/Drozdimate.Infrastructure/Configurations/Projects/ProjectConfiguration.cs` (R-04) (after T004)
- [X] T006 [US1] **Checkpoint P1**: ask with `AskUserQuestion` "Could you please publish the Local + Tests database?" for `db/DrozdimateDb/projects/Project.sql`, with "I did it" and "Not now". From T005 until the publish, every integration test fails. After "Not now", continue with code, run no integration tests and say so in every summary (after T005)

### Server

- [X] T007 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/UpdateProjectWarrantyTests.cs` with every case of the test matrix, modelled on `UpdateEstimationSettingsTests`. The case about estimates and risks compares what `GET` answers for work items and risks before and after the change. Add the endpoint to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs` and `src/Drozdimate.Server.Tests/Projects/ProjectOutsiderTests.cs`, and the value with its version to the description of a project in `src/Drozdimate.Server.Tests/Projects/ProjectEndpointScenario.cs`. Assert the default and the version in `CreateProjectTests.cs` and `GetProjectTests.cs` of `src/Drozdimate.Server.Tests/Projects/`, and the default in `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs` (after T004)
- [X] T008 [P] [US1] Add the contracts of the section "Contracts" in `src/Drozdimate.Business.Api/Projects/`: `UpdateProjectWarrantyRequest.cs` with its validator (`data-model.md`: `UpdateProjectWarrantyRequest.Warranty`, `UpdateProjectWarrantyRequest.Version`), the fields in `ProjectModel.cs` (`data-model.md`: `ProjectModel.Warranty`, `ProjectModel.WarrantyVersion`), the limits in `ProjectLimits.cs` with a wider summary, and the codes in `ProjectErrorCodes.cs` (after T004)
- [X] T009 [US1] Create `src/Drozdimate.Business/Projects/UpdateProjectWarrantyCommand.cs` with command and handler, modelled on `UpdateProjectEstimationSettingsCommand`. Fill both fields in `src/Drozdimate.Business/Projects/ProjectMapping.cs`. Register the command with `projectChange` in `src/Drozdimate.Business/ServiceExtensions.cs` (R-02). Add the action of [contracts/http-api.md](./contracts/http-api.md) to `src/Drozdimate.Server/Projects/ProjectsController.cs`, with a response type per status. All tests of T007, `ProjectMembershipTests` and `CommandRegistrationTests` pass (after T006, T007, T008)
- [X] T010 [US1] Build the solution, which writes `src/Drozdimate.Server/OpenApi/Drozdimate.Server.json`, then run `npm run generate:api` in `src/frontend` for `src/frontend/src/lib/api/schema.d.ts`. The diff of both contains only the new endpoint, its request and the two fields of `ProjectModel` (after T009)

### Data in the browser

- [X] T011 [US1] Add the default warranty, as the API sends it, to `src/frontend/src/test/msw.ts` and spread it in the project fixtures of the 11 test files that use `defaultEstimationModel` (find them with a search in `src/frontend/src`). Write the cases of the contract's table "Tests" in `src/frontend/src/features/projects/schemas.test.ts` and `src/frontend/src/features/projects/api/types.test.ts` (after T010)
- [X] T012 [US1] Implement the changes of the contract's table "Other changes" in `src/frontend/src/features/projects/`, except the page: `limits.ts`, `schemas.ts`, `api/types.ts`, `api/errors.ts`, `api/useUpdateWarranty.ts` and `api/index.ts`. The tests of T011 and all existing frontend tests pass (after T011)

### Form

- [X] T013 [US1] Write `src/frontend/src/features/projects/components/WarrantyForm.test.tsx` with the cases of the contract's table "Tests", modelled on `EstimationSettingsForm.test.tsx`. For "2,5", make English the default locale of number formatting within the test, because the default of the machine decides otherwise (R-05) (after T012)
- [X] T014 [US1] Create `src/frontend/src/features/projects/components/WarrantyForm.tsx` as in the contract, with the text of FR-004 word for word, `locale="cs"` with a comment that gives the reason, and the styles of `ProjectForm.module.scss`. Add the subject `warranty` with its two texts to `src/frontend/src/features/projects/components/SaveProblem.tsx`. The tests of T013 pass; take `locale="cs"` out once and see the test for "2,5" fail (after T013)
- [X] T015 [US1] Create `src/frontend/src/features/projects/components/WarrantyForm.stories.tsx` with the stories of the contract. "Invalid", "Saving", "Failed" and "ChangedBySomeoneElse" reach their state with a play function, and "PhoneWidth" checks that nothing overflows sideways. Run them with `npm run test:storybook`, accessibility checks included (after T014)
- [X] T016 [US1] **Checkpoint C1**: ask with `AskUserQuestion` for the review of `src/frontend/src/features/projects/components/WarrantyForm.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Give the story link and name what to look at: the wording of FR-004 and the field with its percent sign. T018 waits for the approval (after T015)

### Page

- [X] T017 [US1] Extend `src/frontend/src/features/projects/projectSettings.test.tsx`: let its fake server store the warranty, change the expected order of the parts, and write the cases of the contract's table "Tests" as a block of its own (after T012; beside T013 to T016)
- [X] T018 [US1] Add the part between "Risks" and "Delete project" to `src/frontend/src/features/projects/pages/ProjectSettingsPage.tsx`, connected to `useUpdateWarranty`, with its unsaved changes in the one guard of the page. Correct the comments there that speak of two forms and list the parts. All tests of T017 pass (after T016, T017)

**Checkpoint**: All tests of the story pass, and the warranty can be changed in Settings. The existing tests of Settings, work items and risks pass.

---

## Phase 4: Polish & Cross-Cutting Concerns

- [X] T019 Go through G1 to G9 of `specs/013-project-warranty/quickstart.md` in the running app, G5 in both browser languages, and fix what differs. (after T018)
- [X] T020 Do the manual check of `specs/013-project-warranty/quickstart.md` section 4: widths, keyboard, screen reader and axe. List what an agent cannot check, such as a real screen reader, for the developer (after T019)
- [X] T021 [P] Apply the `stop-slop` skill to the comments added in `src/` and to the changed documents in `specs/013-project-warranty/` (after T018)
- [X] T022 Run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001: no new warnings, all tests pass (after T019, T020, T021)

---

## Dependencies & Execution Order

```text
T001 ─┬─> T002 ─┐        ┌─> T005 ─> T006 (P1) ─┐
      └─> T003 ─┴─> T004 ┼─> T007 ──────────────┼─> T009 ─> T010 ─> T011 ─> T012 ─┐
                         └─> T008 ──────────────┘                                 │
      ┌───────────────────────────────────────────────────────────────────────────┘
      ├─> T013 ─> T014 ─> T015 ─> T016 (C1) ─┐
      └─> T017 ──────────────────────────────┴─> T018 ─> Phase 4
```

- **One story**: nothing else can start or be delivered separately.
- **P1** blocks every integration test, not only the new ones. **C1** blocks only T018.
- **Within the story**: tests before the code they cover; domain, database, server, generated types, form, page.

### Parallel Opportunities

- T002 and T003: two new files of domain tests.
- T007 and T008 beside T005 and T006: tests and contracts can be written while the database waits for its publish.
- T017 beside T013 to T016: the tests of the page can be written while the form is built and reviewed.
- T021 beside T019 and T020.

## Parallel Example: User Story 1

```text
Task: "T002 Tests of the value object in WarrantyTests.cs"
Task: "T003 Tests of the project in ProjectWarrantyTests.cs"
```

---

## Implementation Strategy

The MVP is the whole feature: User Story 1. Possible stops on the way:

1. **After T010**: the endpoint works and is tested. Nothing changes for members.
2. **At C1**: the form is ready for review in Storybook.
3. **After T018**: the story is complete. Validate it with G1 to G9 before the final gates.

---

## Notes

- Agents never publish the database and never commit unless the developer asks.
- `src/frontend/src/lib/api/schema.d.ts` is generated, never edited.
- A checkpoint uses `AskUserQuestion` and waits.
- The shares of areas read "2,5" as 25 in an English browser ([plan](./plan.md#findings-outside-this-feature)). No task changes that; the developer has not
  decided yet.
