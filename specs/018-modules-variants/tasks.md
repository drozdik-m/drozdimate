---

description: "Task list for feature 018: Modules and Variants"
---

# Tasks: Modules and Variants

**Input**: Design documents from `specs/018-modules-variants/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md), [contracts/frontend.md](./contracts/frontend.md),
[seed-modules.md](./seed-modules.md) (approved), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-037 to FR-040) and the constitution. Within a story, write the tests first and see them fail.

**No data migration**: no task writes a migration script, a default, or code for projects without a `VariantPlan`. Projects are deleted before the publish (R-02).

**Organization**: Tasks are grouped by user story. The Setup phase holds the schema. The Foundational phase holds the part of the domain that the mapping tests and every story need, and all reviewed components. Both checkpoints (C1 database
publish, C2 Storybook review) come before any page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to (US1 to US6)
- `R-xx` refers to [research.md](./research.md), "test matrix" to the table in [http-api.md](./contracts/http-api.md#test-matrix), "contract" alone to [frontend.md](./contracts/frontend.md)
- `data-model.md` is the source of every limit and constraint; tasks cite its fields instead of repeating them
- "stop and ask" means `AskUserQuestion`, then wait

**Paths** are relative to the repository root, with these short forms:

| Short | Folder |
|---|---|
| `D/`, `DT/` | `src/Drozdimate.Domain/Projects/`, `src/Drozdimate.Domain.Tests/Projects/` |
| `A/`, `B/` | `src/Drozdimate.Business.Api/Projects/`, `src/Drozdimate.Business/Projects/` |
| `I/` | `src/Drozdimate.Infrastructure/` |
| `C/`, `T/` | `src/Drozdimate.Server/Projects/`, `src/Drozdimate.Server.Tests/Projects/` |
| `W/`, `F/` | `src/frontend/src/`, `src/frontend/src/features/projects/` |

`data-model.md`, `research.md`, `spec.md`, `seed-modules.md`, `quickstart.md` and `contracts/` are those of `specs/018-modules-variants/`.

---

## Phase 1: Setup

**Purpose**: A known starting point and the published schema. No packages are added (R-01).

- [X] T001 Run the automated gates of `specs/004-project-areas/quickstart.md` section 5 and note their results, so later failures can be told apart. Start Docker Desktop if it is not running, and leave it running
- [X] T002 [P] Create `VariantPlan.sql`, `ProjectModule.sql`, `ProjectVariant.sql` and `ProjectVariantModule.sql` in `db/DrozdimateDb/projects/`, add `ModuleId` and `ModuleConcurrencyToken` to `ProjectWorkItem.sql`, `ProjectRisk.sql` and `ProjectBoundary.sql` there, and include the four files in `db/DrozdimateDb/DrozdimateDb.sqlproj`. Columns, constraints and commented indexes as in the section "Database" of `data-model.md` (`data-model.md`: `ProjectModule.Name`, `ProjectModule.Color`, `ProjectModule.Description`, `ProjectModule.Position`, `ProjectVariant.Name`, `ProjectVariant.Position`). No defaults. The database project builds
- [X] T003 **Checkpoint C1**: ask the developer with `AskUserQuestion`: *"Could you please publish the Local + Tests database?"* with "I did it" and "Not now", and say that all projects in both databases have to be deleted first. It is the project `db/DrozdimateDb/DrozdimateDb.sqlproj`. Never publish it yourself. On "Not now", go on with the tasks that need no database, and say in every later summary that it is not published (after T002)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Everything the stories share. **No user story can start before this phase is done.**

### Domain

- [X] T004 [P] Write `ModuleNameTests.cs`, `VariantNameTests.cs`, `ModuleDescriptionTests.cs` and `ModuleColorTests.cs` in `DT/Variants/`: both sides of every limit, trimming, line breaks, codes, equality; the ten stored values in their order (FR-001, FR-004, FR-008)
- [X] T005 Create `ModuleName.cs`, `VariantName.cs`, `ModuleDescription.cs` and `ModuleColor.cs` in `D/Variants/`, built directly on the types of MartinDrozdik.DDD (`data-model.md`: `ProjectModule.Name`, `ProjectVariant.Name`, `ProjectModule.Description`, `ProjectModule.Color`; after T004)
- [X] T006 Write in `DT/Variants/`: `VariantSamples.cs` with the project of FR-033; `AddModuleTests.cs` (the 30th and 31st, taken names in another case and width, the color with 0, 9, 10 and 11 modules); `AddVariantTests.cs` (the 10th and 11th, taken names, the same name as a module is allowed); `IncludeModuleTests.cs` (in, out, the same state keeps every version, unknown module); `AssignWorkItemTests.cs` (each row "Assign" of R-06, the returned changes, old version, the other versions of the item unchanged, new version of `WorkBreakdown`); `AssignRiskTests.cs` and `AssignBoundaryTests.cs` (set, replaced, removed, old version, a risk that follows its work item, lists keep their version); `RemoveModuleTests.cs` (entries of each kind, ticks, gap closed, counts equal, smaller and grown, a risk with an inactive own module); and `VariantPlanLoadingTests.cs` (every method throws when a list it needs is not loaded). Extend the tests of duplicate and remove in `DT/WorkItems/`, `DT/Risks/` and `DT/Boundaries/`: a duplicate and a deleted copy have the own modules, and `ModuleConcurrencyToken` joins the properties that `RemoveWorkItemTests.cs`, `RiskSamples.cs`, `RestoreRiskTests.cs`, `DuplicateBoundaryTests.cs` and `RestoreBoundaryTests.cs` list as not copied (FR-002, FR-007 to FR-009, FR-015 to FR-019; after T005)
- [X] T007 Create `VariantPlan.cs`, `ProjectModule.cs`, `ProjectVariant.cs`, `ProjectVariantModule.cs`, `ModuleEntryCounts.cs` and `ModuleChange.cs` in `D/Variants/` (`data-model.md`: `VariantPlan.MaxModules`, `VariantPlan.MaxVariants`, `VariantPlan.ConcurrencyToken`, `ProjectModule.Position`, `ProjectModule.ConcurrencyToken`, `ProjectVariant.Position`, `ProjectVariant.ModuleIds`, `ProjectVariant.ConcurrencyToken`). Give `D/WorkItems/ProjectWorkItem.cs`, `D/Risks/ProjectRisk.cs` and `D/Boundaries/ProjectBoundary.cs` their own module (`data-model.md`: `ProjectWorkItem.ModuleId`, `ProjectWorkItem.ModuleConcurrencyToken`, `ProjectRisk.ModuleId`, `ProjectRisk.ModuleConcurrencyToken`, `ProjectBoundary.ModuleId`, `ProjectBoundary.ModuleConcurrencyToken`). Add `AddModule`, `DescribeModule`, `RemoveModule`, `CountEntries`, `AddVariant`, `IncludeModule`, `AssignWorkItem`, `AssignRisk` and `AssignBoundary` to `D/Project.cs`, and the rule for one own module on each way to `D/WorkItems/WorkBreakdown.cs`. Let duplicate and remove of all three lists copy the own modules, with `ModuleId` in `DeletedWorkItem.cs`, `DeletedRisk.cs` and `DeletedBoundary.cs`. Restoring them follows in T030 and T059; until then the mappings of the restore requests in `B/` pass `null` (after T006)

### Mapping

- [X] T008 Create `ModuleNameConversion.cs`, `VariantNameConversion.cs` and `ModuleDescriptionConversion.cs` in `I/Conversions/Projects/`, and `VariantPlanConfiguration.cs`, `ProjectModuleConfiguration.cs`, `ProjectVariantConfiguration.cs` and `ProjectVariantModuleConfiguration.cs` in `I/Configurations/Projects/`. Extend `ProjectConfiguration.cs`, `ProjectWorkItemConfiguration.cs`, `ProjectRiskConfiguration.cs` and `ProjectBoundaryConfiguration.cs` there. The color uses `EnumerationConversion` as the values of a risk do. All as in "EF Core mapping" of `data-model.md`; no `DbSet` (after T007)
- [X] T009 Let `B/ProjectRaces.cs` treat violations of the four new foreign keys and the three new unique indexes as lost races (R-05). Create `ProjectModuleLimits.cs`, `ProjectVariantLimits.cs` and `ProjectVariantErrorCodes.cs` in `A/Variants/` (`data-model.md`: `ProjectModule.Name`, `ProjectModule.Description`, `ProjectVariant.Name`, `VariantPlan.MaxModules`, `VariantPlan.MaxVariants`; after T008)
- [X] T010 Write `T/Variants/VariantPlanMappingTests.cs` against SQL Server. **First** the order risks of the plan: deleting a module with entries of each kind and ticks, a project with modules, and an area and a branch whose items have modules. Then a round trip of all values, a plan that was not loaded is `null`, and each `CHECK`, unique index and foreign key. Let `T/ProjectTestData.cs` create projects with modules and variants through the domain. **If one of the deletes fails, stop and ask**: R-03 depends on it. All existing tests pass, unchanged except for the lists of T006 (after T003, T009)

### Frontend logic

- [X] T011 [P] Add the limits of `ProjectModuleLimits` and `ProjectVariantLimits` to `F/limits.ts`, and schemas for both names and the description to `F/schemas.ts`, with cases in `F/schemas.test.ts` (`data-model.md`: `ProjectModule.Name`, `ProjectModule.Description`, `ProjectVariant.Name`, `VariantPlan.MaxModules`, `VariantPlan.MaxVariants`)
- [X] T012 [P] Create `F/variants/entryModules.ts` with `entryModules.test.ts` on plain values: own, followed and no module for each kind of entry, with the source; what an assignment and a move remove; the cases of T006 and FR-033

### Components

These take plain values as properties, because the generated API types appear only with the endpoints. Stories as in the [contract](./contracts/frontend.md#components), at desktop and phone width. New properties of existing rows are optional, and without them nothing changes: the existing tests of each row pass unchanged.

- [X] T013 Add the tokens of ten module colors and `--color-text-outside` to `W/styles/tokens/_palette.scss` and the light theme in `W/styles/tokens/themes/`, their names to `light.test.ts` there, and each pair of R-14 and R-15 to `W/storybook/foundations/contrastPairs.ts`
- [X] T014 Build `ModuleChip.tsx` with styles, stories and tests in `F/components/` (FR-020; after T013)
- [X] T015 Add the chip to `WorkItemRow.tsx`, `WorkItemAreaHeading.tsx` and `WorkItemColumnHeadings.tsx` in `F/components/`, with the sizes in `_workItemSizes.scss` and `WorkItemTree.module.scss` there, and "Module" in the menu of a row (R-12). **Start with two stories**: level 8 at 53rem of list width, and 1,000 rows, measured with and without chips. Add the numbers to R-12 of `specs/018-modules-variants/research.md`. If a name has less than 80 points or typing becomes slower, stop and ask (after T014)
- [X] T016 Build `ModulePicker.tsx` with styles, stories and tests in `F/components/`: the choice, "New module…", and the note of a followed module (R-13; after T014)
- [X] T017 [P] Add the chip to `RiskRow.tsx` and `BoundaryRow.tsx` in `F/components/`, in a column and on the second line (R-12; after T014)
- [X] T018 Build `AssignBar.tsx` with styles, stories and tests in `F/components/`, and give `WorkItemRow.tsx`, `RiskRow.tsx` and `BoundaryRow.tsx` there the state for "Assign several" (FR-022, R-20; after T015, T017)
- [X] T019 [P] Build `ModuleRow.tsx` and `NewModuleRow.tsx` with styles, stories and tests in `F/components/` on `TextRow` and `NewTextRow`, the effort in MH or MD. Details below the row with `useAppForm`: description with the hint of FR-005, color with its name. The number of variants is optional until US2 (FR-006; after T011, T013)
- [X] T020 [P] Build `DeleteModuleDialog.tsx` and `DeleteVariantDialog.tsx` with stories and tests in `F/components/`, after the model of `DeleteProjectAreaDialog.tsx` (FR-007, FR-009)
- [X] T021 Build `VariantCard.tsx`, `VariantCards.tsx` and `NewVariantCard.tsx` with styles, stories and tests in `F/components/`, the numbers in MH or MD (FR-010 to FR-012, R-19). **Start with the story that moves cards over wrapped lines**, by mouse and keyboard. If that fails, add "Move earlier" and "Move later" to the menu of a card as R-19 says (after T013)
- [X] T022 [P] Build `VariantSwitch.tsx` and `VariantsExplained.tsx` with styles, stories and tests in `F/components/` (FR-013, FR-023)
- [X] T023 Show entries outside the variant in `WorkItemRow.tsx` and `RiskRow.tsx` in `F/components/`, each beside one inside (FR-026, R-15; after T018)
- [X] T024 [P] Add the name of the variant to `ReportHeader.tsx`, `EffortSummary.tsx` and `RiskReserveSummary.tsx` in `F/components/` with the words of the contract, for an area only in the text for screen readers, and make the offered parts of `F/components/ExportParts.tsx` a property, so the new detail can be shown or missing, with stories and tests (FR-026 to FR-028)
- [X] T025 **Checkpoint C2**: start Storybook and ask the developer to review C2a to C2s of `specs/018-modules-variants/contracts/frontend.md`, **one component per question and one question per dialog**, each with its story link and what to look at. C2a includes the exact shades of FR-004. Report the numbers of T015. Correct and ask again until each is approved (after T013 to T024)

**Checkpoint**: schema published, all deletes proven, components approved. Stories can start.

---

## Phase 3: User Story 1 - Split a project into modules (Priority: P1) 🎯 MVP

**Goal**: Members create modules and assign work items to them, and see what each module takes.

**Independent Test**: In the example project of FR-033, add its three modules, assign the work items, reload, and compare the expected effort of each module with the table there.

### Tests for User Story 1

- [X] T026 [P] [US1] Write `ChangeModuleTests.cs`, `MoveModuleTests.cs` and `RestoreWorkItemModulesTests.cs` in `DT/Variants/`: each value with an old version and a taken name, every position, each skip and refusal of R-07, and the undo after a move, also when an item above has a module by then. Extend `MoveWorkItemTests.cs` and `RestoreWorkItemsTests.cs` in `DT/WorkItems/` with their rows of the table in R-06, a module that is gone, and a copy with two own modules on one way
- [X] T027 [P] [US1] Write in `T/Variants/`: `VariantScenario.cs`, `VariantActions.cs` with one list of actions that later stories extend, `GetProjectModulesTests.cs`, `AddProjectModuleTests.cs`, `RenameProjectModuleTests.cs`, `DescribeProjectModuleTests.cs`, `RecolorProjectModuleTests.cs`, `MoveProjectModuleTests.cs`, `DeleteProjectModuleTests.cs`, `ProjectVariantsIdempotencyTests.cs`, `ProjectVariantsAccessTests.cs` and `ModuleColorMappingTests.cs`, from the rows "Lists", "Another project", "Delete" and "Mapping" of the test matrix (FR-014, FR-036)
- [X] T028 [P] [US1] Write `AssignProjectWorkItemToModuleTests.cs` and `RestoreProjectWorkItemModulesTests.cs` in `T/WorkItems/`, with the rows "Another project", "Assigning a branch", "Separate versions" and, through `RaceInterceptor`, "Races" of the test matrix (FR-018). Extend `MoveProjectWorkItemTests.cs`, `DuplicateProjectWorkItemTests.cs`, `DeleteProjectWorkItemTests.cs` and `RestoreProjectWorkItemsTests.cs` there with the rows "Move, duplicate, restore" and "Another project". Add the nine endpoints of this story to `T/ProjectEndpoints.cs`, and a module, a variant and an entry of each kind with a module to `T/ProjectEndpointScenario.cs`
- [X] T029 [US1] Create `W/test/variantsServer.ts` with the refusals and the idempotency key of the API, and extend `W/test/workItemsServer.ts`. Write `F/projectVariants.test.tsx` and `F/assigning.test.tsx` with the scenarios of User Story 1 and its edge cases: empty section; adding with the keyboard; limit; taken name; details; moving; delete with counts that have grown; each state of the chip; the choice by typing; "New module…" stored, refused and while leaving the section; a branch with "Undo", also with skipped items; a move with "Undo", also when the former place is gone; a module deleted by someone else; modules not loaded; ended session; focus and announcements; a project without modules in which nothing has changed (FR-003, FR-036, SC-004)

### Implementation for User Story 1

- [X] T030 [US1] Add `RenameModule`, `RecolorModule`, `MoveModule` and `RestoreWorkItemModules` to `D/Project.cs` and `D/Variants/VariantPlan.cs`, and create `ModuleToRestore.cs` in `D/Variants/`. Let move and restore in `D/WorkItems/WorkBreakdown.cs` handle own modules, with `RestoredWorkItems.cs` there (`data-model.md`: `ProjectModule.Position`, `ProjectModule.ConcurrencyToken`, `ProjectWorkItem.ModuleId`, `ProjectWorkItem.ModuleConcurrencyToken`; R-06, R-07; after T026)
- [X] T031 [US1] Create in `A/Variants/`: `ModuleColorModel.cs`, `ProjectModuleModel.cs`, `ProjectModulesModel.cs`, `AddProjectModuleRequest.cs`, `RenameProjectModuleRequest.cs`, `DescribeProjectModuleRequest.cs`, `RecolorProjectModuleRequest.cs`, `MoveProjectModuleRequest.cs`, `AssignModuleRequest.cs`, `WorkItemModuleChangesModel.cs` and `RestoreWorkItemModulesRequest.cs` with the properties of `contracts/http-api.md` (`data-model.md`: `ProjectModule.Name`, `ProjectModule.Color`, `ProjectModule.Description`). Create `MovedWorkItemModel.cs` in `A/WorkItems/`. Add `moduleId` and `moduleVersion` to the models of all three kinds of entries, and `moduleId` to the copies and restore requests of work items. Ids that may be `null` are required all the same
- [X] T032 [US1] Create in `B/Variants/`: `ProjectVariantMapping.cs`, `GetProjectModulesQuery.cs`, `AddProjectModuleCommand.cs`, `RenameProjectModuleCommand.cs`, `DescribeProjectModuleCommand.cs`, `RecolorProjectModuleCommand.cs`, `MoveProjectModuleCommand.cs` and `DeleteProjectModuleCommand.cs`. Create `AssignProjectWorkItemToModuleCommand.cs` and `RestoreProjectWorkItemModulesCommand.cs` in `B/WorkItems/`, and change move, duplicate, delete, restore and `ProjectWorkItemMapping.cs` there, `B/Risks/ProjectRiskMapping.cs` and `B/Boundaries/ProjectBoundaryMapping.cs`. Load only what "Loading per use case" of `data-model.md` allows. Register the commands with `projectChange` in `src/Drozdimate.Business/ServiceExtensions.cs`. Create `C/ProjectModulesController.cs` and add two actions to `C/ProjectWorkItemsController.cs` with every status of `contracts/http-api.md`. Build and regenerate `W/lib/api/schema.d.ts` with `npm run generate:api` (after T010, T027, T028, T030, T031)
- [X] T033 [US1] Add the types to `F/api/types.ts`, `modules` to `projectKeys.ts` and `projectModulesQuery` to `projectQueries.ts` in `F/api/`, and create `variantRequests.ts` there. Extend `workItemRequests.ts` there, and let it read the new answer of a move. Give the entries in the servers of `W/test/`, in stories and in tests the new required properties. Save `W/test/testProject.json` anew from the running app, so its entries have the new properties; this needs C1, Docker and the development accounts, and the file must contain no personal data or tokens. All existing tests pass (after T032)
- [X] T034 [US1] Add `whenStored(key)` to `F/changes/changeQueue.ts`. In `F/workItems/`, add `assign`, `restoreModules` and the undo of a move to `workItemQueue.ts` and `pendingWorkItems.ts`, own modules to `deletedWorkItems.ts`, and the messages of the contract to `workItemMessages.ts`, with cases in `workItemQueue.test.ts` and `deletedWorkItems.test.ts`: two assignments not sent yet become one, an entry not stored yet, a refused one goes back (R-04, R-07, R-20; after T012, T033)
- [X] T035 [US1] Create `moduleQueue.ts`, `nextColor.ts`, `variantMessages.ts`, `variantsContext.ts` and `VariantsProvider.tsx` in `F/variants/`, with `moduleQueue.test.ts` and `nextColor.test.ts` with the color cases of T006. Make the requests for duplicate, delete and restore optional in `F/textList/textListQueue.ts` as R-10 says; the tests of risks and boundaries pass unchanged. Mount the provider in `F/pages/ProjectLayout.tsx` between `RisksProvider` and `ExportProvider`. The project route in `W/app/router/routes.tsx` starts the read without waiting (R-10, R-16; after T034)
- [X] T036 [US1] Add `variants` with the icon `Blocks` to `F/sections.ts` and `F/components/ProjectSectionMenu.tsx`, and the route with breadcrumb and a loader that starts the reads of the contract to `W/app/router/routes.tsx`, with cases in `W/app/router/breadcrumbs.test.tsx` and `F/projectSectionMenu.test.tsx`. Create `F/variants/variantNumbers.ts` with the numbers of a module and `variantNumbers.test.ts`. Build `F/pages/ProjectVariantsPage.tsx` with styles, the explanation, the `EffortUnitSwitch` with `useEffortUnit`, and the list of modules, and export it from `F/index.ts` (after T025, T029, T035)
- [X] T037 [US1] Create `F/api/useDeleteProjectModule.ts` and connect `DeleteModuleDialog` in `F/pages/ProjectVariantsPage.tsx`: wait for changes on their way, count, refuse grown numbers, then fetch the lists of R-10 again (FR-007; after T036)
- [X] T038 [US1] Create `F/variants/useAssigning.ts` with the assignment of one entry and "New module…" (R-11), and connect chip, choice, row menu, note and messages in `F/pages/ProjectWorkItemsPage.tsx`. Without modules, the page passes none of the new properties (FR-016, FR-020, FR-021; after T036)

**Checkpoint**: quickstart K1 to K6, K8, K13 to K15 and K23 pass, K1 without the switch.

---

## Phase 4: User Story 2 - Compose variants and compare them (Priority: P1)

**Goal**: Cards side by side show what each version of the project takes.

**Independent Test**: In the example project of FR-033, create both variants, tick their modules and compare every number with the table there.

### Tests for User Story 2

- [X] T039 [P] [US2] Write `RenameVariantTests.cs`, `MoveVariantTests.cs`, `DuplicateVariantTests.cs` and `RemoveVariantTests.cs` in `DT/Variants/`: old version, taken name, every position, the same modules in a copy, each name of R-21 including one of 60 characters, the limit, gap closed, entries unchanged
- [X] T040 [P] [US2] Write `GetProjectVariantsTests.cs`, `AddProjectVariantTests.cs`, `RenameProjectVariantTests.cs`, `IncludeModuleInVariantTests.cs`, `MoveProjectVariantTests.cs`, `DuplicateProjectVariantTests.cs` and `DeleteProjectVariantTests.cs` in `T/Variants/` from the rows "Lists" and "Another project" of the test matrix. Add the seven actions to `VariantActions.cs` there and to `T/ProjectEndpoints.cs`
- [X] T041 [US2] Add the scenarios of User Story 2 to `F/projectVariants.test.tsx` and the actions to `W/test/variantsServer.ts`: add, tick and untick, two quick ticks, a tick with a lost answer and a refused one, rename, duplicate with the name open, reorder by mouse and keyboard, delete, limit, the mark "Shown first" on the first card with a module, a module added or deleted while cards are shown, not estimated, nothing estimated, risks that cannot be loaded, MH and MD with the choice shared with the Summary (FR-013)

### Implementation for User Story 2

- [X] T042 [US2] Add `RenameVariant`, `MoveVariant`, `DuplicateVariant` and `RemoveVariant` to `D/Project.cs` and `D/Variants/VariantPlan.cs` (`data-model.md`: `ProjectVariant.Name`, `ProjectVariant.Position`, `ProjectVariant.ModuleIds`, `ProjectVariant.ConcurrencyToken`, `VariantPlan.MaxVariants`; after T039)
- [X] T043 [US2] Create in `A/Variants/`: `ProjectVariantModel.cs`, `ProjectVariantsModel.cs`, `AddProjectVariantRequest.cs`, `RenameProjectVariantRequest.cs`, `IncludeModuleRequest.cs` and `MoveProjectVariantRequest.cs` (`data-model.md`: `ProjectVariant.Name`). Create in `B/Variants/`: `GetProjectVariantsQuery.cs`, `AddProjectVariantCommand.cs`, `RenameProjectVariantCommand.cs`, `IncludeModuleInVariantCommand.cs`, `MoveProjectVariantCommand.cs`, `DuplicateProjectVariantCommand.cs` and `DeleteProjectVariantCommand.cs`, registered in `src/Drozdimate.Business/ServiceExtensions.cs`. Create `C/ProjectVariantsController.cs`, and regenerate `W/lib/api/schema.d.ts` (after T040, T042)
- [X] T044 [US2] Add the types, key, query and requests of variants to `types.ts`, `projectKeys.ts`, `projectQueries.ts` and `variantRequests.ts` in `F/api/`, and create `useDeleteProjectVariant.ts` there. Create `variantQueue.ts` and `copyName.ts` with tests in `F/variants/`, `copyName.test.ts` with the names of T039, and add the queue to `VariantsProvider.tsx` there. The project route in `W/app/router/routes.tsx` starts this read too (after T043)
- [X] T045 [P] [US2] Create `F/variants/variantContent.ts` with `variantContent.test.ts`: every rule of FR-024, a branch that is partly or fully outside, its kept estimate, a risk linked to a branch with items of different modules. Add the numbers of a card to `F/variants/variantNumbers.ts`, with the table of FR-033 and the sum of SC-005 in `variantNumbers.test.ts` (R-08, R-09)
- [X] T046 [US2] Show the cards, `NewVariantCard` and `DeleteVariantDialog` in `F/pages/ProjectVariantsPage.tsx`, and make the number of variants required in `F/components/ModuleRow.tsx` (after T041, T044, T045)

**Checkpoint**: quickstart K9 and K10 pass, K9 without the Summary.

---

## Phase 5: User Story 3 - See the whole estimate of one variant (Priority: P1)

**Goal**: One switch makes Summary, Work items and Risks show one variant.

**Independent Test**: Choose each variant and "All work" in the example project and compare the numbers of the Summary, Work items, Risks and the cards. They are equal.

**Order**: T050, T051 and T053 change no number of "All work". The existing tests of work items, risks, Summary and export pass unchanged after each, apart from the new to-do 12 and changed constructors or properties in test data. **If an expected number has to change, stop and ask.**

### Tests for User Story 3

- [X] T047 [P] [US3] Write `DT/Variants/VariantContentTests.cs` with the cases of T045, and `DT/Summary/VariantSummaryTests.cs` with the table of FR-033, areas without work in the variant, nothing estimated, and "All work" equal to a project without modules. Add to-do 12 and the to-dos 2, 4, 8 and 11 of the whole project to `DT/Summary/SummaryTodosTests.cs`, and the plan to `SummaryLoadingTests.cs` there (FR-025, FR-034)
- [X] T048 [P] [US3] Write `F/variants/chosenVariant.test.ts`: nothing stored with no variant, an empty one and one with a module; a stored, a deleted and an unreadable choice; "All work"; loading and failed (FR-023, R-16)
- [X] T049 [US3] Write `F/chosenVariant.test.tsx` and extend `F/projectSummary.test.tsx`, `F/projectWorkItems.test.tsx`, `F/projectRisks.test.tsx` and `F/projectSettings.test.tsx`: one choice in all sections and after a reload; the same numbers as on the cards; entries outside dimmed, named and editable; totals of the project named after the variant, those of areas in their note; one scale for the impact of all risks; a link to an entry outside missing on the Summary; to-do 12 in both forms with its link; lists that cannot be loaded show no totals; the chosen variant deleted; the note in Settings; no switch without a variant

### Implementation for User Story 3

- [X] T050 [US3] Create `D/Variants/VariantContent.cs`, add `ContentOf` and the variant of `CalculateSummary` to `D/Project.cs`, and let `D/Summary/SummaryCalculator.cs`, `ProjectSummary.cs` and `SummaryTodoKind.cs` there use it, with to-do 12 (R-08, R-09; after T047)
- [X] T051 [US3] Add `describe-modules` to `A/Export/SummaryTodoKindModel.cs`, load the plan in `B/Export/GetProjectExportQuery.cs`, and regenerate `W/lib/api/schema.d.ts`. Add the kind with the words of FR-034 to `F/summary/todos.ts` and to the map in `F/api/projectExport.ts`, because the frontend does not compile without it. Do it together with T050: in between, the export has no plan. `T/Export/SummaryTodoKindMappingTests.cs` passes (after T050)
- [X] T052 [US3] Create `F/variants/chosenVariant.ts` and let `F/variants/VariantsProvider.tsx` offer the choice with its state (after T044, T048)
- [X] T053 [US3] Let `F/workItems/useWorkItemsView.ts`, `useProjectEffort.ts` and `workItemTotals.ts` there, `F/risks/useRisksView.ts`, `F/risks/riskEffort.ts`, and `projectSummary.ts`, `todos.ts` and `useProjectSummary.ts` in `F/summary/` take the content of a variant, with to-do 12 and the cases of T047 in their tests. An unknown choice gives no number (FR-025, FR-034; after T045, T051, T052)
- [X] T054 [P] [US3] Put the switch on `F/pages/ProjectWorkItemsPage.tsx` and `F/pages/ProjectRisksPage.tsx`, dim the entries outside with their own numbers, and name the variant in the totals of the project and in the notes of the areas, with `F/estimation/notes.tsx` (FR-026, R-15). `F/pages/RisksSettingsPage.tsx` always uses "All work" and says so above the explanation when the project has a variant (after T049, T053)
- [X] T055 [P] [US3] Put the switch on `F/pages/ProjectSummaryPage.tsx`, and leave out links to entries outside the variant (after T049, T053)

**Checkpoint**: quickstart K9, K11 (without Export), K12 and K22 pass. The P1 scope is done. Until US6, Export shows all work and has no switch.

---

## Phase 6: User Story 4 - Assign risks and boundaries (Priority: P2)

**Goal**: A variant carries only the risks and conditions that belong to it.

**Independent Test**: Assign a risk and an assumption to "Profile picture", link another risk to a work item in "Sign-in", choose "Basic user", and compare the risk reserve with FR-033 and the boundaries on the Summary.

### Tests for User Story 4

- [X] T056 [P] [US4] Extend `RestoreRiskTests.cs` and `LinkRiskTests.cs` in `DT/Risks/`, and `RestoreBoundaryTests.cs` in `DT/Boundaries/`: own module restored, a module that is gone, one of another project, an own module that is inactive and returns (FR-017, FR-019)
- [X] T057 [P] [US4] Write `T/Risks/AssignProjectRiskToModuleTests.cs` and `T/Boundaries/AssignProjectBoundaryToModuleTests.cs` with the rows "Separate versions", "Races" and "Another project" of the test matrix. Extend the tests of duplicate, delete and restore in both folders. Add both actions to `T/Risks/RiskActions.cs`, `T/Boundaries/BoundaryActions.cs` and `T/ProjectEndpoints.cs`
- [X] T058 [US4] Add the scenarios of User Story 4 to `F/assigning.test.tsx`, and the actions to `risksServer.ts` and `boundariesServer.ts` in `W/test/`: each state of the chip in both lists, the link to the work item, a removed link, undo of a delete with and without its module, a refused assignment

### Implementation for User Story 4

- [X] T059 [US4] Let restore in `D/Risks/RiskList.cs` and `D/Boundaries/BoundaryList.cs` bring back the own module, with `RestoredRisk.cs` and `RestoredBoundary.cs` beside them, and give `RestoreRisk` and `RestoreBoundary` in `D/Project.cs` the plan they need (`data-model.md`: `ProjectRisk.ModuleId`, `ProjectRisk.ModuleConcurrencyToken`, `ProjectBoundary.ModuleId`, `ProjectBoundary.ModuleConcurrencyToken`; after T056)
- [X] T060 [US4] Add `moduleId` and `moduleRemoved` to the copies, restore requests and restore answers in `A/Risks/` and `A/Boundaries/`. Create `B/Risks/AssignProjectRiskToModuleCommand.cs` and `B/Boundaries/AssignProjectBoundaryToModuleCommand.cs`, load the plan in both restore commands, register the new commands in `src/Drozdimate.Business/ServiceExtensions.cs`, add one action each to `C/ProjectRisksController.cs` and `C/ProjectBoundariesController.cs`, and regenerate `W/lib/api/schema.d.ts` (after T057, T059)
- [X] T061 [US4] Add `assign` and the own module in copies to `riskQueue.ts` and `pendingRisks.ts` in `F/risks/`, and to `boundaryQueue.ts` and `pendingBoundaries.ts` in `F/boundaries/`, with tests, and the requests to `riskRequests.ts` and `boundaryRequests.ts` in `F/api/` (after T060)
- [X] T062 [US4] Connect chip, choice, row menu and note in `F/pages/ProjectRisksPage.tsx` and `F/pages/ProjectBoundariesPage.tsx` with `useAssigning` (after T058, T061)

**Checkpoint**: quickstart K7 passes, and K11 with the risk reserve of FR-033.

---

## Phase 7: User Story 5 - Assign many entries at once (Priority: P2)

**Goal**: An existing estimate is split into modules with one press for each entry.

**Independent Test**: Assign ten work items on different levels to one module by mouse, and ten others by keyboard, without opening a menu for any of them.

### Tests for User Story 5

- [X] T063 [US5] Add the scenarios of User Story 5 to `F/assigning.test.tsx` for all three lists: the first module picked at first, "No module", one press per entry by mouse and keyboard, 20 entries in 23 presses, an entry that has the module already, one that follows, a branch with "Undo", folding, no editing, dragging or actions, text that cannot be stored keeps the mode from starting, "Done", Escape and leaving with assignments on their way, announcements (FR-022, SC-002)

### Implementation for User Story 5

- [X] T064 [US5] Add the mode to `F/variants/useAssigning.ts`, and connect `AssignBar` in `F/pages/ProjectWorkItemsPage.tsx`, `F/pages/ProjectRisksPage.tsx` and `F/pages/ProjectBoundariesPage.tsx` (R-20; after T062, T063)

**Checkpoint**: quickstart K19 passes, in a project of your own until the seed has modules.

---

## Phase 8: User Story 6 - Offer a variant to a client (Priority: P2)

**Goal**: The client reads the number of one variant and what it does not include.

**Independent Test**: Export "Basic user" and "Full user management" of the example project with the preset Client and compare both with FR-027 to FR-031.

### Tests for User Story 6

- [X] T065 [P] [US6] Extend `T/Export/GetProjectExportTests.cs` with the row "Export" of the test matrix, except the seed: each variant of FR-033, only its entries, a risk linked to an entry outside, left-out modules in order, an unknown variant and one of another project, no variant as before
- [X] T066 [P] [US6] Extend `exportParts.test.ts`, `exportChoice.test.ts`, `emptyParts.test.ts`, `exportContent.test.ts` and `toMarkdown.test.tsx` in `F/export/`: the detail offered only with a variant, in both presets, empty, alone, without "Descriptions and sources", a module without a description, marks in a name; the name of the variant in both exports; no mention of variants with "All work"
- [X] T067 [US6] Extend `F/projectExport.test.tsx` and `F/projectReport.test.tsx`: the switch, its choice from another section, both exports, waiting for changes of modules and variants, reload, an address without a variant, a variant that is gone, the title for the file name, nothing of a left-out module but itself (SC-007)

### Implementation for User Story 6

- [X] T068 [US6] Add `variantId` to `B/Export/GetProjectExportQuery.cs` and the export action of `C/ProjectsController.cs`, and `variant` and `leftOutModules` to `A/Export/ProjectExportModel.cs` with `ExportVariantModel.cs` and `LeftOutModuleModel.cs` beside it. Fill them in `B/Export/ProjectExportMapping.cs`, with no id of an entry outside the variant, and regenerate `W/lib/api/schema.d.ts` (after T051, T065)
- [X] T069 [US6] Add `left-out-modules` to `F/export/exportParts.ts`, and let `exportChoice.ts`, `emptyParts.ts`, `exportContent.ts`, `exportTexts.ts` and `toMarkdown.ts` there know it and the variant. Let `F/api/projectExport.ts` and `F/api/projectKeys.ts` carry the variant (FR-027 to FR-030, R-18; after T066, T068)
- [X] T070 [US6] Put the switch on `F/pages/ProjectExportPage.tsx`, let `useExportFacts.ts` and `useExportActions.ts` in `F/export/` use the chosen variant, and wait for the queues of modules and variants too (after T053, T067, T069)
- [X] T071 [US6] Add `variant` to the address of the report in `W/app/router/routes.tsx`, and use it in `F/pages/ProjectReportPage.tsx` for content, header and title. A variant that is gone leads to Export with its message (FR-031, R-17; after T069, T070)

**Checkpoint**: K11 passes with Export. The example project exports as in FR-027 to FR-031.

---

## Phase 9: Test Project and Polish

**Purpose**: The seed, the measured goals and the final checks.

- [X] T072 [P] Extend `src/Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs`: each situation of FR-035, modules, colors, variants and assigned entries of `seed-modules.md` in order, its "Expected numbers" through `CalculateSummary` and the export for each variant, "All work" with the numbers of before and to-do 12 in addition, a second run (the row "Export" of the test matrix for the seed)
- [X] T073 Create `SeedModule.cs` and `SeedVariant.cs` in `src/Drozdimate.Business/Seeds/`, put the content of `seed-modules.md` word for word into `TestProjectContent.cs` in `src/Drozdimate.Business/Seeds/TestProject/`, and add it through the domain in `TestProjectSeed.cs` there, after the risks. Entries are named by their path or text (after T072)
- [X] T074 [P] Put the text of `seed-modules.md` into the card and the dialog in `W/features/admin/pages/AdminPage.tsx`, into `W/features/admin/components/SeedCard.stories.tsx`, and into the tests in `W/features/admin/` that name it
- [X] T075 Save `W/test/testProject.json` anew from the running app: all answers of one newly seeded project, with modules, variants and the export of each variant. Add them to `W/test/testProject.ts`. `W/test/openTestProject.ts` opens it with "All work" unless a test names a variant, so the tests of features 015 to 017 keep their numbers; where they list all to-dos, they gain number 12. Add the numbers of each variant of `seed-modules.md` to `F/variants/variantNumbers.test.ts` and `F/summary/projectSummary.test.ts`, and compare `summarize()` with the export of the server for each variant in `F/export/exportContent.test.ts` (FR-032, SC-003, SC-005; after T071, T073)
- [X] T076 Measure SC-009 and the delete of a module that 2,000 entries have, as in section 4 of `specs/018-modules-variants/quickstart.md`, in a production build. Add the numbers to R-03 and R-12 of `specs/018-modules-variants/research.md`. If a goal is missed or the delete takes more than 2 seconds, stop and ask (after T071)
- [X] T077 Run K1 to K24 of `specs/018-modules-variants/quickstart.md` and the manual checks of its section 4 that can be run in a browser: widths, colors, keyboard alone, 360 and 320 points (SC-010), reduced motion, axe. Use the development accounts only. List what is left for the developer: first use (SC-001, SC-006, SC-008), a real screen reader and a real touch device (after T074, T075)
- [X] T078 Compare the result with `specs/018-modules-variants/spec.md` and the checklist for finished work in `.specify/memory/constitution.md`: no new `DbSet`, no `px`, no `any`, no leftover optional properties, no unused code. Review new comments and changed docs with `/stop-slop`. Correct the design documents where the implementation differs. Mention the library suggestion of R-22 in the final report, and change nothing in the library (after T077)
- [X] T079 Run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001. Stop the AppHost and the containers you started, by id, and leave Docker running (after T078)

---

## Phase 10: Left-out modules in Boundaries and on the Summary

**Goal**: The exclusions that follow from a variant can be seen before it is exported (FR-041, R-23). Asked for by the developer on 2027-01-02.

- [X] T080 Build `LeftOutModules.tsx` with its stories, and extend `BoundaryRow.tsx`, `BoundaryDemo.tsx`, `BoundarySummary.tsx` and `VariantSwitch.tsx` in `F/components/`. Ask for C2t and C2u one by one
- [X] T081 Add `F/variants/useLeftOutModules.ts` and use it in `F/export/useExportFacts.ts`, `F/pages/ProjectBoundariesPage.tsx` and `F/pages/ProjectSummaryPage.tsx`. Boundaries gets the switch and dims what is outside (after T080)
- [X] T082 Extend `F/chosenVariant.test.tsx` and `F/components/BoundarySummary.test.tsx` (after T081)
- [X] T083 Build `F/components/NameLabel.tsx` with its stories and use it wherever a text contains the name of a variant or a module (C2v, R-24; after T082)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: starts at once. T003 waits for the developer.
- **Foundational (Phase 2)**: the domain (T004 to T007) needs no database. The mapping tests (T010) need C1. The frontend part (T011 to T024) needs neither and can run beside the server part. C2 (T025) blocks every page.
- **User stories (Phases 3 to 8)**: need Phase 2.
- **Test Project and Polish (Phase 9)**: T072 to T075 need US2, US3, US4 and US6, because the numbers include risks and the export. T074 needs only Phase 2. The rest needs all stories.

### User Story Dependencies

```text
Setup ─> Foundational ─> US1 (modules) ─┬─> US2 (variants) ─> US3 (switch) ─> US6 (export)
                                        └─> US4 (risks, boundaries) ─> US5 (assign several)
```

- **US1** creates the provider, the section and `useAssigning`, which all others extend.
- **US3** needs a variant to choose, and **US6** the content and the choice of US3.
- **US4** needs only US1. Its independent test needs US2 and US3 as well.
- **US5** works for work items after US1. It comes after US4 to cover all three lists at once.
- US2, US3 and US4 change `schema.d.ts` and `VariantsProvider.tsx` or the same pages. One person does them one after the other.

### Within Each User Story

Tests first, then domain, contracts, commands and controller, generated types, queue, page.

### Parallel Opportunities

- Phase 1: T002 beside T001.
- Phase 2: the server part (T004 to T010) beside the frontend part. In the latter, T011 and T012 beside T013; then T017 beside T015 and T016; T019, T020, T022 and T024 beside each other.
- US1: T026, T027 and T028. US2: T039 and T040; T045 beside T042 to T044, because it only needs the types of US1. US3: T047 and T048; T054 and T055. US4: T056 and T057. US6: T065 and T066.
- Phase 9: T072 and T074.

---

## Parallel Example: Phase 2

```text
Task: "T004 to T010 domain and mapping, one after the other"
Task: "T011 limits and schemas"
Task: "T012 entryModules.ts"
Task: "T013 tokens, then T014 ModuleChip, T015 WorkItemRow and T016 ModulePicker"
Task: "T020 both delete dialogs"
```

## Parallel Example: User Story 1

```text
Task: "T026 Domain tests for modules, moves and undo"
Task: "T027 Integration tests for the modules"
Task: "T028 Integration tests for assigning work items"
```

## Parallel Example: User Stories 2, 3, 4 and 6

```text
US2: "T039 Domain tests for variants"             beside "T040 Integration tests for variants"
US3: "T047 Domain tests for content and summary"  beside "T048 Tests for the stored choice"
US4: "T056 Domain tests for risks and boundaries" beside "T057 Integration tests for both"
US6: "T065 Integration tests for the export"      beside "T066 Tests for parts and content"
```

---

## Implementation Strategy

### MVP First

1. Phase 1 with checkpoint C1.
2. Phase 2 with checkpoint C2. The deletes (T010), the chip in 1,000 rows (T015) and the cards (T021) carry the biggest risk and come first in their part.
3. Phase 3 (US1). **Stop and validate**: modules show what each part of the project takes, and a project without modules is unchanged.

US1 alone is useful. The question the feature answers, what each version takes, needs US2 and US3, which have the same priority.

### Incremental Delivery

1. US1: modules. 2. US2: variants and cards. 3. US3: the switch. 4. US4: risks and boundaries. 5. US5: assign several. 6. US6: export. 7. Test Project and polish.

Each story leaves the earlier ones working; run the tests of all finished stories at each checkpoint.

---

## Notes

- Agents never publish the database and never commit unless the developer asks.
- `W/lib/api/schema.d.ts` is generated, never edited.
- While the database is not published, say so in every summary. Besides the integration tests, T033 and T075 to T077 need it.
- Do not touch the staged change in `TODO.md`. It belongs to the developer.
