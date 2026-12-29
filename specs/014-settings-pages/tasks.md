---

description: "Task list for feature 014: Settings Pages"
---

# Tasks: Settings Pages

**Input**: Design documents from `specs/014-settings-pages/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/frontend.md](./contracts/frontend.md), [contracts/constitution-amendment.md](./contracts/constitution-amendment.md), [quickstart.md](./quickstart.md)

**Tests**: Required by the spec (FR-016, FR-017) and the constitution. Write them first and see them fail.

**Database**: Nothing changes, so there is no publish checkpoint.

**Organization**: One phase per user story. The four pages come first, because the menu, the links, the cards and the warranty all need them (R-12). Until User Story 2 is
done, `/settings` shows today's long page.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel with its neighbors (different files). Tasks named after "after" have to be done first
- **[Story]**: the user story the task belongs to
- Paths are relative to the repository root, and `F/` stands for `src/frontend/src/features/projects/`. `R-xx` refers to [research.md](./research.md).
- "Contract" is [contracts/frontend.md](./contracts/frontend.md). It has the names, properties, addresses, wording and test cases; tasks do not repeat them.

---

## Phase 1: Setup

**Purpose**: A known starting point. No packages or projects are added.

- [X] T001 Run the gates of `specs/004-project-areas/quickstart.md` section 5 on the unchanged code and note anything that already fails, so later failures can be told apart

---

## Phase 2: Foundational

**Purpose**: The four pages exist and can be opened by their address. Nothing leads to them yet, and `/settings` stays as it is.

- [X] T002 [P] Create the shared helper `src/frontend/src/test/projectMenu.ts`, which opens a section or a settings page from the menu "Project sections" and tells the two levels apart (R-10). Use it instead of the `go(name)` helpers in `F/projectBoundaries.test.tsx`, `F/projectRisks.test.tsx`, `F/projectWorkItems.test.tsx` and both blocks of `F/projectSettings.test.tsx`, and for "Risks" in `F/projectSectionMenu.test.tsx`. All tests still pass
- [X] T003 [P] Move the folding logic of `F/components/ProjectSectionMenu.tsx` to the hook `F/hooks/useSubmenu.ts` as in the contract and the table "Submenu state" of `data-model.md`, and use it for Documents (R-03). `F/projectSectionMenu.test.tsx` passes without a change to its tests for Documents
- [X] T004 [P] Create `F/settingsPages.ts` with the four entries (`data-model.md`: `settingsPages.path`, `settingsPages.icon`, `settingsPages.text`, `settingsPages.description`; paths and icons in R-02, descriptions word for word from FR-010), and `F/components/SettingsPageLayout.tsx` with `F/components/SettingsPageLayout.module.scss` as in the contract, with the look of today's page and the existing `useFocusHeading`, `useUnsavedChangesGuard` and `UnsavedChangesDialog` (R-08)
- [X] T005 [P] In `F/projectSettings.test.tsx`, let `openSettings` open a given page, move the tests of the estimation settings, the warranty and the explanation of risks to the addresses of their pages, and add: each page shows its content of FR-002 and nothing of the others; `#calculation` unfolds and focuses the calculation, any other hash does nothing; a change on one page asks before another page opens, and "Stay" keeps it; saving on one page and then on another is no conflict. Navigate between pages with the router, because the menu has no entries yet. Leave the tests for the order of the parts and for two forms on one page until T021 (after T002)
- [X] T006 [P] Move the tests for renaming and deleting in `F/projects.test.tsx`, and those that use the name field in `src/frontend/src/app/router/breadcrumbs.test.tsx`, to `/settings/general`. In `breadcrumbs.test.tsx`, add the four addresses to the table of pages, and an unknown address below `/settings`, which ends on "Settings"
- [X] T007 Create `F/pages/GeneralSettingsPage.tsx`, `F/pages/EstimationSettingsPage.tsx`, `F/pages/RisksSettingsPage.tsx` and `F/pages/WarrantySettingsPage.tsx` from the parts of `F/pages/ProjectSettingsPage.tsx`, each in `SettingsPageLayout`. General has no heading "Name" (R-07). Estimation reads the hash `#calculation` once, as `ProjectSettingsPage` does. Only Risks asks for the effort of the project. Export the pages and `settingsPages` from `F/index.ts` (after T004)
- [X] T008 In `src/frontend/src/app/router/routes.tsx`, make `settings` a parent route with an `Outlet`, an index route that shows today's `ProjectSettingsPage`, the four pages with their entry of `settingsPages` as crumb, and `$`, which redirects to `/settings` (R-01). The tests of T005 and T006 and all existing frontend tests pass (after T005, T006, T007)

**Checkpoint**: Each page opens by its address with its breadcrumbs. Members notice nothing.

---

## Phase 3: User Story 1 - Open one settings topic from the menu (Priority: P1) 🎯 MVP

**Goal**: The left menu leads to each settings page, and the notes in Work items and Risks lead to the page with the explanation.

**Independent Test**: On a wide screen, open each of the four pages from the submenu. Check that each holds the content listed in FR-002, that its entry is marked, and
that its address opens the same page after a reload.

### Menu component

- [X] T009 [P] [US1] Add the case of the contract for an entry with an icon to `src/frontend/src/components/layout/SectionLayout/SectionLayout.test.tsx`
- [X] T010 [US1] In `src/frontend/src/components/layout/SectionLayout/SectionLayoutParts.tsx` and `SectionLayout.module.scss`, give `NavSubItem` the optional `icon` (R-04). Create the hook `src/frontend/src/components/layout/SectionLayout/useRoomBelow.ts`, which measures the room below the top edge of `Nav`, and let `Nav` use it from `lg` as its largest height, scroll inside itself without cutting the focus ring and the shadow, and bring the current entry into sight with the logic that `SubList` has (R-11, FR-019). T009 passes (after T009)
- [X] T011 [US1] Add the stories `GroupWithIcons`, `GroupWithIconsMobile` and `TallerThanRoom` to `src/frontend/src/components/layout/SectionLayout/SectionLayout.stories.tsx`. The play function of `TallerThanRoom` checks at the top of the page and after scrolling that the menu ends above the bottom of the window, and at the start that the last entry is in sight and the page did not scroll. Run them with `npm run test:storybook`; the existing stories of the menu pass unchanged (after T010)
- [X] T012 [US1] **Checkpoint C1a**: ask with `AskUserQuestion` for the review of the submenu with icons in `src/frontend/src/components/layout/SectionLayout/SectionLayout.stories.tsx`, with "Approved" and "Changes needed". Give the story links and name what to look at: the icons beside the names, and how the tall menu scrolls. T014 waits for the approval (after T011)

### Menu of a project

- [X] T013 [P] [US1] Add a block for Settings to `F/projectSectionMenu.test.tsx` with the cases of the contract's table "Tests" (after T008)
- [X] T014 [US1] Make "Settings" a group in `F/components/ProjectSectionMenu.tsx`: `useSubmenu`, one entry with icon for each of `settingsPages`, and the labels of the contract for the arrow. T013 and the tests for Documents pass (after T003, T012, T013)

### Links to the explanations

- [X] T015 [P] [US1] Change the expected addresses to those of the contract in `F/estimation/texts.test.tsx`, `F/risks/riskTexts.test.tsx`, `F/components/RiskDetailsPanel.test.tsx`, `F/components/WorkItemColumnHeadings.test.tsx`, `F/components/WorkItemColumnHeadings.stories.tsx`, `F/projectRisks.test.tsx` and `F/projectWorkItems.test.tsx`. For each link of FR-006, one test of a page checks where the focus is after following it (after T008)
- [X] T016 [US1] Point the links in `F/estimation/notes.tsx`, `F/risks/riskTexts.tsx` and `F/components/RiskDetailsPanel.tsx` to the pages, with the state `focusHeading` or the hash `#calculation` (R-06). Change the second sentence of the risks to that of FR-018 in `specs/012-project-risks/risk-texts.md` and `F/risks/riskTexts.tsx` together, because a test compares both. T015 passes (after T015)

**Checkpoint**: Every settings page can be reached from the menu on a wide screen and from the notes. "Settings" itself still opens today's page.
Validate G3, G6 and G11 of the quickstart.

---

## Phase 4: User Story 2 - Find the right settings page on the overview (Priority: P1)

**Goal**: "Settings" opens four cards that lead to the pages, on every width.

**Independent Test**: At phone width, open Settings, go to each page through its card, and return through the breadcrumbs.

- [X] T017 [P] [US2] Write `F/components/SettingsCards.test.tsx` with the cases of the contract's table "Tests" (after T008)
- [X] T018 [US2] Create `F/components/SettingsCards.tsx` and `F/components/SettingsCards.module.scss` as in the contract, from the interactive `Card` and a grid like that of `ProjectList`. The links pass the state `focusHeading` (R-05, R-06). T017 passes (after T017)
- [X] T019 [US2] Create `F/components/SettingsCards.stories.tsx` with the stories of the contract. `PhoneWidth` checks that nothing overflows sideways, and `KeyboardFocus` that Tab stops once for each card. Run them with `npm run test:storybook`, accessibility checks included (after T018)
- [X] T020 [US2] **Checkpoint C1b**: ask with `AskUserQuestion` for the review of `F/components/SettingsCards.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Give the story links and name what to look at: the four texts, and hover, pressed and focus of a card. T022 waits for the approval (after T019)
- [X] T021 [P] [US2] In `F/projectSettings.test.tsx`, replace the tests for the order of the parts and for two forms on one page with: the overview shows its heading and the cards; opening a card puts the focus on the heading of the page; an earlier address such as `/settings#risks` shows the overview; a change on a page asks before the overview opens. Where `F/projects.test.tsx`, `F/projectSettings.test.tsx`, `F/projectSectionMenu.test.tsx` and `src/frontend/src/app/router/breadcrumbs.test.tsx` use "Delete project" or a field to see that Settings has opened, look for the heading of the overview, and open the page where a test needs its form (after T013, T015)
- [X] T022 [US2] Turn `F/pages/ProjectSettingsPage.tsx` into the overview: the heading "Settings" with `useFocusHeading`, and `SettingsCards`. Remove its forms, its guard and its reading of the hash, and the styles it no longer needs from `F/pages/ProjectSettingsPage.module.scss`. Make the heading of `F/components/DeleteProjectArea.tsx` an `h3` (R-07). T021 and all existing frontend tests pass (after T014, T016, T020, T021)

**Checkpoint**: Settings is complete on every width. Validate G1, G2, G4, G5, G9 and G10 of the quickstart.

---

## Phase 5: User Story 3 - Return the warranty to its default (Priority: P2)

**Goal**: "Use default" fills in 20 % and stores it only with "Save".

**Independent Test**: Set the warranty to 30 and save. Choose "Use default", see 20 in the field, reload without saving and see 30. Repeat with "Save" and see 20 after a
reload.

- [X] T023 [P] [US3] In `src/Drozdimate.Server.Tests/Projects/CreateProjectTests.cs`, compare the default warranty with `ProjectLimits.WarrantyDefault`, and the constant with `Warranty.Default`. Add the constant to `src/Drozdimate.Business.Api/Projects/ProjectLimits.cs` (`data-model.md`: `ProjectLimits.WarrantyDefault`; R-09). Build the solution: `src/Drozdimate.Server/OpenApi/Drozdimate.Server.json` does not change
- [X] T024 [P] [US3] Add the cases of the contract to `F/components/WarrantyForm.test.tsx`, and change the expected text to that of FR-018 with its link to the project's Risks. In `F/projectSettings.test.tsx`, add: "Use default" and "Save" store 20 with the current version, and leaving after "Use default" alone asks first (after T008)
- [X] T025 [US3] Add `defaultWarranty` to `F/limits.ts` (`data-model.md`: `ProjectLimits.WarrantyDefault`). In `F/components/WarrantyForm.tsx`, add the property `projectId`, the text of FR-018 word for word, and "Use default" as in `EstimationSettingsForm` and the table "Warranty field" of `data-model.md`. Let the actions wrap in `F/components/ProjectForm.module.scss`. Pass `projectId` in `F/pages/WarrantySettingsPage.tsx`, and in `F/pages/ProjectSettingsPage.tsx` if it still shows the form. T024 passes (after T024)
- [X] T026 [US3] Add the story `DefaultAvailable` to `F/components/WarrantyForm.stories.tsx` as in the contract, and let `Default` check that the action is unavailable. Run them with `npm run test:storybook` (after T025)
- [X] T027 [US3] **Checkpoint C1c**: ask with `AskUserQuestion` for the review of `F/components/WarrantyForm.stories.tsx` at desktop and phone width, with "Approved" and "Changes needed". Give the story links and name what to look at: "Use default" beside "Save", and the new text with its link (after T026)

**Checkpoint**: Validate G7, G8 and G12 of the quickstart.

---

## Phase 6: User Story 4 - Future settings follow the same pattern (Priority: P3)

**Goal**: The constitution asks for a settings page and "Use default" for every later project setting.

**Independent Test**: Read the constitution and find the rule and its item in the check list for plans. Add a trial settings page with one entry and see it in the submenu
and on the overview.

- [X] T028 [US4] **Checkpoint C2**: show the developer the text of `specs/014-settings-pages/contracts/constitution-amendment.md` and ask with `AskUserQuestion` for its approval, with "Approved" and "Changes needed"
- [X] T029 [US4] Make the approved amendment in `.specify/memory/constitution.md` with `/speckit-constitution`: the rule, the item in the check list, version 1.10.0 and the date of approval (after T028)
- [X] T030 [US4] Try the pattern: add a trial entry to `F/settingsPages.ts` and see `npm run build` fail without a route; add a route for it in `src/frontend/src/app/router/routes.tsx` and see the entry in the submenu, the breadcrumbs and the overview. Remove both again and check with `git diff` that nothing is left (after T022)

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T031 Go through G1 to G12 of `specs/014-settings-pages/quickstart.md` in the running app and fix what differs (after T022, T027)
- [X] T032 Do the manual check of `specs/014-settings-pages/quickstart.md` section 4: widths, keyboard, screen reader and axe. List what an agent cannot check, such as a real screen reader, for the developer (after T031)
- [X] T033 [P] Apply the `stop-slop` skill to the comments added in `src/` and to the changed documents in `specs/014-settings-pages/` (after T022, T027)
- [X] T034 Run all gates of `specs/004-project-areas/quickstart.md` section 5 and compare them with T001: no new warnings, all tests pass, and `src/Drozdimate.Server/OpenApi/Drozdimate.Server.json` and `src/frontend/src/lib/api/schema.d.ts` are unchanged (after T029, T030, T032, T033)

---

## Dependencies & Execution Order

```text
T001 ─┬─> T002 ─> T005 ─┐
      ├─> T003 (to T014)│
      ├─> T004 ─> T007 ─┼─> T008 ─┬─> US1: T009 ─> T010 ─> T011 ─> T012 (C1a) ─┐
      └─> T006 ─────────┘         │        T013 ───────────────────────────────┴─> T014 ─┐
                                  │        T015 ─> T016 ─────────────────────────────────┤
                                  ├─> US2: T017 ─> T018 ─> T019 ─> T020 (C1b) ───────────┤
                                  │        T021 (after T013, T015) ──────────────────────┴─> T022 ─> T030
                                  └─> US3: T023
                                           T024 ─> T025 ─> T026 ─> T027 (C1c)
US4: T028 (C2) ─> T029
All ─> Phase 7
```

### User Story Dependencies

- **US1**: needs Phase 2 only. T009 to T012 need nothing but T001.
- **US2**: its cards need Phase 2 only. The overview (T022) also waits for the menu and the links of US1: the old hashes stop working as soon as it replaces today's page.
- **US3**: needs Phase 2 only. It shares `F/projectSettings.test.tsx` with US2, so T021 and T024 do not run at the same time.
- **US4**: the amendment needs nothing. Its trial needs the overview.

### Parallel Opportunities

- T002, T003, T004 and T006: different files.
- T009 to T011 beside Phase 2: the menu component does not know the pages.
- T013, T015 and T017 beside the work on the menu component: tests in different files.
- T023 beside everything: the only change on the server.
- T028 while a component waits for its review.

## Parallel Example: User Story 1

```text
Task: "T009 Test of an entry with an icon in SectionLayout.test.tsx"
Task: "T013 Tests of the settings submenu in projectSectionMenu.test.tsx"
Task: "T015 Addresses of the links in the seven test and story files"
```

## Parallel Example: User Story 2

```text
Task: "T017 Tests of the cards in SettingsCards.test.tsx"
Task: "T021 Tests of the overview in projectSettings.test.tsx"
```

## Parallel Example: User Story 3

```text
Task: "T023 Constant and assertion on the server"
Task: "T024 Tests of the form in WarrantyForm.test.tsx"
```

---

## Implementation Strategy

### MVP

Phase 2 and User Story 1: a member on a wide screen opens each topic from the menu. For members on phones, User Story 2 is needed too. Both have priority P1, so deliver
them together.

### Possible stops

1. **After T008**: the pages work by their address, and nothing else has changed.
2. **After T016**: the menu and the notes lead to the pages; "Settings" still opens the long page.
3. **After T022**: the new Settings is complete, without "Use default" for the warranty.
4. **After T027**: everything members see is done.

---

## Notes

- Agents never commit unless the developer asks. `SectionLayout` and `WarrantyForm` change in place and are in use already, so nothing is committed before their review.
- A checkpoint uses `AskUserQuestion`, asks about one component and waits. If several components are ready, ask one question after the other.
- Tests that need the server run against the Tests database, which stays as it is.
