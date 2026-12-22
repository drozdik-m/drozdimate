# Quickstart: Project Areas

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) |
**Frontend**: [contracts/frontend.md](./contracts/frontend.md) | **Data**: [data-model.md](./data-model.md)

How to run the feature and prove it works end to end. Implementation steps are in `tasks.md`.

## 1. Prerequisites

- Everything from feature 003's quickstart.
- The database published to both **Local** and **Tests** (`db/DrozdimateDb`, `Local.publish.xml`
  and `Tests.publish.xml`) with the new `projects.ProjectArea` table and the
  `projects.Project.AreasConcurrencyToken` column. The developer publishes; the agent never does.
- `npm install` in `src/frontend` after `@dnd-kit/react` and `@dnd-kit/helpers` are added.

## 2. Run

```powershell
cd src
aspire run          # or: dotnet run --project Drozdimate.AppHost
```

Sign in at <http://localhost:5173/> as `user` / `user`, and create a project `Areas demo`.

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| A1 | Open `Areas demo` | Menu order: Description, Areas, Settings; Description selected | FR-010 |
| A2 | Open "Areas" | Address `/projects/<id>/areas`; explanation, two templates with their area names, "Add an area yourself" | US1-1, FR-019 |
| A3 | Apply "Full Software Development" | Six rows: Analysis 15, Design 10, Implementation 55, Project management 10, Delivery 10, Others 0; "Shares total 100 %"; templates gone | US1-2, US1-4, FR-021 |
| A4 | Reload | Same rows and order | US1-2 |
| A5 | In "Others", change the name to `Support` and the share to `5`; Save | "Area saved" toast; Save disabled again; total "Shares total 105 %, 5 % over" | US2-2, US2-3, US2-12, FR-014 |
| A6 | In "Design", type `analysis` as the name; Save | Field error: name already used; nothing saved | US2-4, FR-003 |
| A7 | Type `12.5`, then `101`, then clear the share field | A field error each time; Save refused | US2-4, FR-005 |
| A8 | Drag "Project management" by its handle to the top | It moves at once; reload keeps the order | US3-1, FR-024 |
| A9 | Focus the handle of "Delivery"; Space, Arrow Up twice, Space | It moves up two places; the screen reader (or the live region in DevTools) announces pick-up, moves and drop | US3-4, FR-023 |
| A10 | Pick up with the keyboard, then Escape; drag with the mouse and drop outside the list | Order unchanged both times | US3-3, FR-022 |
| A11 | Edit the description of "Analysis" (do not save); move "Design" | The unsaved text stays in "Analysis" and still saves afterwards | US3-6, FR-025 |
| A12 | "Add area" | A new last row with focus in its name, share 0, handle disabled; "Discard" removes it with no question | US2-5, US2-7, FR-015 |
| A13 | "Add area", name `QA`, Save | Saved, last position, handle enabled | US2-5 |
| A14 | "Delete" on `QA` → Cancel; again → Delete | Cancel keeps it; confirm removes it and the positions close up | US2-8, FR-016 |
| A15 | Delete every area | Templates offered again | US2-9 |
| A16 | "Add an area yourself", name `Everything`, Save | Share pre-filled 100; total 100 % | US2-6 |
| A17 | Change a row, click "Settings", then try closing the tab | The unsaved-changes dialog, then the browser prompt | US2-10, FR-017 |
| A18 | Open the Areas tab in two browser tabs. Save "Everything" in tab A, then save the same row in tab B | Tab B: "Someone changed this area…", values kept, "Load latest" offered | Edge "simultaneous edits", FR-027 |
| A19 | In two tabs: add an area in tab A, then move a row in tab B | Tab B: the order reverts, a message appears, the list reloads with tab A's area | FR-024, FR-027 |
| A20 | Add areas until there are 20 | "Add area" disabled, with the reason | Edge "area limit", FR-006 |
| A21 | Narrow the window to about 360 wide | Rows stack beside the handle column (name, share, description, then the footer with Save and Delete); dragging by touch emulation works; no sideways scroll | US4, SC-006 |
| A22 | Delete the project (Settings) | Project gone; `GET /api/projects/<id>/areas` answers 404 | FR-009 |
| A23 | As `admin`, open `user`'s `/projects/<id>/areas` | "Page not found" | FR-008, SC-007 |
| A24 | With a template applied, type `20` into Analysis and `5` into Delivery without saving | Stored total unchanged; "With unsaved changes: 100 %" appears next to it | US2-14, FR-013 |
| A25 | In two tabs: change "Design" in tab A without saving; delete "Design" in tab B; save in tab A | Tab A's row stays with the typed values as an unsaved new row, noted "This area was deleted by someone else"; saving it adds a new area | Edge "area deleted by someone else" |
| A26 | Change a row, press Enter in its name field; then delete a row and discard a draft | Enter saves the row and focus stays in the name field; after delete or discard, focus moves to the next row's handle | US2-15, US2-16, FR-012, FR-016 |

## 4. Manual check

Run before calling the feature done. Record the date and the result in the PR description.

1. **Widths**: the Areas section at about 360, 768 and 1280 wide, with a 100-character name without
   spaces and a 1,000-character description. Nothing overflows sideways. (SC-006)
2. **Keyboard only**: apply a template, edit and save a row, add and discard a draft, delete with
   the dialog, reorder through the handle. Focus is always visible, and focus returns to a sensible
   place after a delete and after a move. (SC-003, constitution Accessibility)
3. **Screen reader** (NVDA or Narrator): the handle reads "Move Analysis" with its instructions;
   pick-up, moves, drop and cancel are announced with positions; the share total is announced when
   it changes.
4. **Touch** (a phone or DevTools device mode): dragging by the handle reorders; swiping elsewhere
   scrolls the page.
5. **Reduced motion**: with the OS setting on, rows move without animation.
6. **Contrast**: axe DevTools on the empty state, the list, a row with errors, and the delete
   dialog. No failures.

## 5. Automated gates

```powershell
cd src
dotnet build Drozdimate.slnx          # no new warnings
dotnet test --solution Drozdimate.slnx

cd frontend
npm run generate:api                  # regenerates schema.d.ts from the committed OpenAPI file
npm run lint
npm run build
npm run test                          # unit + storybook (browser, a11y) projects
```
