---

description: "Task list for feature 011: Duplicate a Boundary"
---

# Tasks: Duplicate a Boundary

**Input**: Design documents from `specs/011-duplicate-boundary/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/http-api.md](./contracts/http-api.md), [contracts/frontend.md](./contracts/frontend.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-008 to FR-011) and the constitution. Write them first and see them fail.

**Database**: No change. No task publishes anything.

**Organization**: The feature has one user story. Its phase goes from the server to the page, with one checkpoint (C1, Storybook review) before the page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to
- Paths are relative to the repository root. `R-xx` refers to [research.md](./research.md).
- `data-model.md` is the source of every value and limit; tasks cite its fields instead of repeating them.
- "Test matrix" is the table in [contracts/http-api.md](./contracts/http-api.md#test-matrix); "contract" alone is
  [contracts/frontend.md](./contracts/frontend.md).

---

## Phase 1: Setup

**Purpose**: A known starting point. No packages, projects or tables are added.

- [X] T001 Run the gates of `specs/004-project-areas/quickstart.md` section 5 on the unchanged code and note anything that already fails, so later failures can be told apart

---

## Phase 2: Foundational

Nothing to do: feature 010 has the boundary list, the idempotency keys, the queue, the row and the page.

---

## Phase 3: User Story 1 - Duplicate a boundary (Priority: P1) 🎯 MVP

**Goal**: One click puts a complete copy directly after a boundary and opens its text.

**Independent Test**: Duplicate the second of three constraints that has a description and a source, type a new text, press Enter, reload, and see
four constraints. The copy is the third one, with the new text and the same description and source. The original is unchanged.

### Domain

- [X] T002 [P] [US1] Write `src/Drozdimate.Domain.Tests/Projects/Boundaries/DuplicateBoundaryTests.cs`: the first, a middle and the last place of a type, with later ones shifted and other types untouched; a boundary without details; an outdated source; new id and version of the copy; every value and the version of the original stay; new list version; changing and removing the copy leaves the original alone; unknown boundary; the 500th is stored, the 501st is refused with its code and changes nothing, the list version included. One test compares all properties of `ProjectBoundary` between original and copy, except those that `data-model.md` lists as different. Add `Project.DuplicateBoundary` to `MethodsWithBoundaries` and `Call` in `src/Drozdimate.Domain.Tests/Projects/Boundaries/BoundariesLoadingTests.cs`
- [X] T003 [US1] Implement `BoundaryList.Duplicate` in `src/Drozdimate.Domain/Projects/Boundaries/BoundaryList.cs` in the order of `data-model.md`, with the values of its table "Values of the copy" (`data-model.md`: `ProjectBoundary.Type`, `ProjectBoundary.Text`, `ProjectBoundary.Description`, `ProjectBoundary.SourceDocumentId`, `ProjectBoundary.Position`, `ProjectBoundary.ConcurrencyToken`). It shares one private method for creating, inserting and numbering with `Restore`, whose tests pass unchanged. Add `DuplicateBoundary` to `src/Drozdimate.Domain/Projects/Project.cs`; it does not load or check the documents (R-02). Extend the remark on added content in `src/Drozdimate.Domain/Projects/Boundaries/ProjectBoundary.cs` to the copy (after T002)

### Server

- [X] T004 [P] [US1] Write `src/Drozdimate.Server.Tests/Projects/Boundaries/DuplicateProjectBoundaryTests.cs` with every case of the test matrix. The two races use `RaceInterceptor`, as `SetProjectBoundarySourceTests` does. Add "duplicate" to `Changes` and `Of` in `src/Drozdimate.Server.Tests/Projects/Boundaries/BoundaryActions.cs`, which brings the access, CSRF and idempotency tests, and the endpoint to `src/Drozdimate.Server.Tests/Projects/ProjectEndpoints.cs`
- [X] T005 [US1] Create `src/Drozdimate.Business/Projects/Boundaries/DuplicateProjectBoundaryCommand.cs` with command and handler, modelled on `DuplicateProjectWorkItemCommand` and built on `ProjectLoading.ChangeBoundariesAsync`. It answers with one `ProjectBoundaryModel`. Register it in `src/Drozdimate.Business/ServiceExtensions.cs`. Add the action of [contracts/http-api.md](./contracts/http-api.md) to `src/Drozdimate.Server/Projects/ProjectBoundariesController.cs`, with a response type per status. All tests of T004 pass (after T003, T004)
- [X] T006 [US1] Build the solution, which writes `src/Drozdimate.Server/OpenApi/Drozdimate.Server.json`, then run `npm run generate:api` in `src/frontend` for `src/frontend/src/lib/api/schema.d.ts`. The diff of both contains only the new endpoint (after T005)

### Queue in the browser

- [X] T007 [US1] Add the action `duplicate` with the limit, the 404 and the idempotency key to `src/frontend/src/test/boundariesServer.ts`. Write the cases of the contract's table "Tests" in `src/frontend/src/features/projects/boundaries/boundaryList.test.ts` and `src/frontend/src/features/projects/boundaries/boundaryQueue.test.ts` (after T006)
- [X] T008 [US1] Implement the duplicate in `src/frontend/src/features/projects/`: `sendDuplicateBoundary` in `api/boundaryRequests.ts`; `duplicateBoundary` in `boundaries/boundaryList.ts`; `DuplicateOperation`, `isDuplicating`, both keys in `keysOf` and failed texts and descriptions applied last in `boundaries/pendingBoundaries.ts` (R-03); `duplicate`, the request, the target `text` and the failure with its message key in `boundaries/boundaryQueue.ts` (R-05). In `failPlaced`, waiting texts and open inputs of the copy become failed changes before the list is fetched again (after T007)

### Row

- [X] T009 [US1] Write the cases of `BoundaryRow.test.tsx` from the contract's table "Tests" in `src/frontend/src/features/projects/components/BoundaryRow.test.tsx`, and extend its existing lists of actions and menu entries. Add `onDuplicate` to `src/frontend/src/features/projects/components/boundaryDemoData.ts` and let `src/frontend/src/features/projects/components/BoundaryDemo.tsx` make a copy with its text open. In `src/frontend/src/features/projects/components/BoundaryRow.stories.tsx`, add "Duplicated" (its play function checks focus and selection) and "Copy on its way", and let "Phone" check that the menu has the entry (after T008)
- [X] T010 [US1] Add `onDuplicate` and `textOpen` to `src/frontend/src/features/projects/components/BoundaryRow.tsx`, with the button and the menu entry between "Details" and "Delete", as in the contract. A row made anew with a resumed text starts as open (R-04). In `src/frontend/src/features/projects/components/BoundaryGroups.module.scss`, the width of the actions and its comment become those of four buttons (R-06). The type check of the page fails until T014, because `onDuplicate` is missing there; do not fill the gap with a placeholder (after T009)
- [X] T011 [US1] Run the stories of `BoundaryRow` at phone, tablet and desktop width, tablet with touch included. Measure "Five Hundred Rows" as described in R-12 of `specs/010-project-boundaries/research.md`, duplicating included, and add the numbers to R-06 in `specs/011-duplicate-boundary/research.md`. **If a limit of SC-003 of feature 010 is exceeded, stop and ask the developer** (after T010)
- [X] T012 [US1] **Checkpoint C1**: ask with `AskUserQuestion` for the review of the stories in `src/frontend/src/features/projects/components/BoundaryRow.stories.tsx` at desktop, tablet and phone widths, with "Approved" and "Changes needed", and give the measured numbers. T014 waits for the approval (after T011)

### Page

- [X] T013 [US1] Write the cases of `projectBoundaries.test.tsx` from the contract's table "Tests" in `src/frontend/src/features/projects/projectBoundaries.test.tsx`, as a block of its own after the existing user stories (after T008; beside T009 to T012)
- [X] T014 [US1] In `src/frontend/src/features/projects/pages/ProjectBoundariesPage.tsx`, add `onDuplicate` to the handlers and to the stable actions, doing nothing once the project is gone. A reveal with the target `text` keeps the key of the open text and adds it to `openTexts` (R-04). Closing that text forgets the key. Pass `textOpen` to the row (after T012, T013)

**Checkpoint**: All tests of the story pass, and boundaries can be duplicated on the page. The existing tests of boundaries and work items pass.

---

## Phase 4: Polish & Cross-Cutting Concerns

- [X] T015 Go through D1 to D11 of `specs/011-duplicate-boundary/quickstart.md` in the running app and fix what differs (after T014)
- [X] T016 Do the manual check of `specs/011-duplicate-boundary/quickstart.md` section 4: widths, 500 boundaries on the page, screen reader, keyboard and axe. Add the numbers of the page to R-06 in `specs/011-duplicate-boundary/research.md`. List what an agent cannot check, such as a real screen reader or a touch screen, for the developer (after T015)
- [X] T017 [P] Apply the `stop-slop` skill to the comments added in `src/` and to the changed documents in `specs/011-duplicate-boundary/` (after T014)
- [X] T018 Run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001: no new warnings, all tests pass (after T015, T016, T017)

---

## Dependencies & Execution Order

```text
T001 ─┬─> T002 ─> T003 ─┐
      └─> T004 ─────────┴─> T005 ─> T006 ─> T007 ─> T008 ─┬─> T009 ─> T010 ─> T011 ─> T012 (C1) ─┐
                                                          └─> T013 ──────────────────────────────┴─> T014 ─> Phase 4
```

- **One story**: nothing else can start or be delivered separately.
- **C1** blocks only T014.
- **Within the story**: tests before the code they cover; domain, server, generated types, queue, row, page.

### Parallel Opportunities

- T002 and T004: domain tests and server tests.
- T013 beside T009 to T012: the tests of the page can be written while the row is built and reviewed.
- T017 beside T015 and T016.

## Parallel Example: User Story 1

```text
Task: "T002 Domain tests in DuplicateBoundaryTests.cs"
Task: "T004 Integration tests in DuplicateProjectBoundaryTests.cs"
```

---

## Implementation Strategy

The MVP is the whole feature: User Story 1. Possible stops on the way:

1. **After T006**: the endpoint works and is tested. Nothing changes for members.
2. **At C1**: the row is ready for review in Storybook.
3. **After T014**: the story is complete. Validate it with D1 to D11 before the final gates.

---

## Notes

- Agents never publish the database and never commit unless the developer asks.
- `src/frontend/src/lib/api/schema.d.ts` is generated, never edited.
- A task that says "stop and ask" uses `AskUserQuestion` and waits.
