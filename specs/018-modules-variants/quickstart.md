# Quickstart: Modules and Variants

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) | **Frontend**: [contracts/frontend.md](./contracts/frontend.md)

## 1. Prerequisites

- Everything from feature 017's quickstart; no new packages.
- All projects in **Local** and **Tests** deleted, then both published by the developer. A project stored before has no place for modules and cannot open the section ([R-02](./research.md#r-02-where-modules-and-variants-live)).

## 2. Run

```powershell
cd src
aspire run
```

Without the Aspire CLI: `dotnet run --project Drozdimate.AppHost --launch-profile https`.

Sign in at <http://localhost:5173/> as `user` / `user` and create the project `Variant demo` with one area, the work items and the risks of [FR-033](./spec.md#functional-requirements), without their modules. Estimate "Profile picture" before it gets its children, so it keeps its estimate. For K16 to K18, sign in as
`admin` / `admin` and run "Seed Test Project" on the Administration page.

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| K1 | Look at Work items, Risks, Boundaries, Summary and Export before adding a module | As before this feature: no chip, no "Assign several", no switch, no "Modules not included" in Export | US1-7, US3-6, FR-021, SC-004 |
| K2 | Open "Variants" | Between Risks and Export; the explanation; only "Add module"; breadcrumbs "Projects > Variant demo > Variants" | US1-1, FR-013 |
| K3 | Add "Sign-in", "Profile picture" and "Single sign-on" with the keyboard; open the details of one, write a description, change its color | Three colors; the next input is ready each time; the hint at the description | US1-2, US1-3, US6-4, FR-003 to FR-005 |
| K4 | In Work items, hover "Login page" and choose "Sign-in"; assign "Logout" by typing "sig"; assign "Single sign-on" | Stored at once, chips in the colors of the modules, numbers still in line | US1-4, FR-020 |
| K5 | Assign "Upload and crop" to "Sign-in", then "Profile picture" (the branch) to "Profile picture"; "Undo"; assign it again | "1 item below now follows…"; the undo brings both back; then both children follow | US1-5, FR-016 |
| K6 | Press the chip of "Image storage" | The note names the branch, and the link leads there | US1-6 |
| K7 | Assign risk 2 to "Profile picture", link risk 3 to "Login page"; remove the link and set it again | Risk 3 follows "Sign-in", then has no module, then follows again | US4-1 to US4-3, FR-017 |
| K8 | In Variants, compare the modules | 20.0, 24.0 and 22.0 MH | FR-006, FR-033 |
| K9 | Add "Basic user" and "Full user management", open the Summary, come back and tick their modules | The Summary still shows "All work"; then the cards have the numbers of FR-033, side by side, the first one "Shown first"; with MD chosen here, the Summary shows MD too | US2-1 to US2-3, US2-5, FR-008, FR-010 to FR-012, FR-023 |
| K10 | Duplicate "Basic user", rename the copy, drag it to the first place, move it back with the keyboard, delete it | "Basic user (2)" directly after the original, its name open; the mark moves with the first place; the dialog says that no work is deleted | US2-4, US2-5, FR-009 |
| K11 | Open the Summary, choose each variant and "All work"; go to Work items, Risks and Export; reload | The numbers of FR-033 everywhere; in Work items and Risks the totals of the project name the variant; the choice stays | US3-1 to US3-5, FR-023 to FR-025, SC-003 |
| K12 | With "Basic user", look at "Profile picture" and edit one of its children | Dimmed with "Not in “Basic user”"; its kept estimate does not count; the edit is stored and the totals stay | US3-4, FR-024, FR-026 |
| K13 | Move "Logout" below "Profile picture" and press "Undo"; move it there again, then back by hand | The message names the new module and the lost one; the undo brings place and module back; by hand, it "now counts in every variant" | FR-016, Edge cases |
| K14 | Delete "Login page", delete "Sign-in", undo the first delete | The dialog counts the entries; the item returns without a module, and a message says so | FR-007, FR-019 |
| K15 | "New module…" from a row, with a taken name, then a free one | The reason in the open choice; then added and assigned in one step | FR-020 |
| K16 | Seeded project: open Variants, then choose each variant on the Summary | The [expected numbers](./seed-modules.md#expected-numbers); "All work" as in features 015 to 017, and to-do 12 | FR-034, FR-035, SC-005 |
| K17 | Export "Basic portal" with the preset Client, as PDF and as Markdown | "Variant: Basic portal" below the name; seven modules after the exclusions, M5 as a name alone; the file name has the variant | US6-1, US6-2, FR-027 to FR-031, SC-007 |
| K18 | Reload the report; delete the variant in another tab and reload again | The same report; then Export with "This variant no longer exists." | FR-031 |
| K19 | Seeded project: "Assign several" in Work items: 10 rows by mouse, 10 by keyboard, one that follows a branch; fold a branch meanwhile; Escape | At most 23 presses for 20 entries; the one that follows stays, with a message; rows work as usual afterwards | US5, FR-022, SC-002 |
| K20 | Two tabs: assign the same item in both; edit a name in A while B assigns the item; delete a module in A while B assigns it | Refused with the latest module; both stored; refused and the modules are refreshed | FR-018, Edge cases |
| K21 | Stop the server, tick a module, assign an item, rename a variant; start it, "Retry" | Nothing typed is lost; the tick and the chip went back with a message | FR-036 |
| K22 | Block `…/variants` in the browser and reload the Summary and Work items | No totals, the reason and "Try again"; rows can still be edited | Edge cases |
| K23 | Open the address of Variants as another user | "Page not found" | FR-014 |
| K24 | Delete the seeded project | Gone, with modules and variants | FR-014 |
| K25 | With "Basic user", open Boundaries and the Summary; choose "Full user management", then "All work" | "Profile picture" and "Single sign-on" under "Not in Basic user", without controls; then only "Single sign-on"; then nothing. "Exclusions" counts them on the Summary only | US4-4, US4-5, FR-041 |

## 4. Manual check

1. **Widths** 320, 360, 768, 960 and 1280: nothing scrolls sideways; a name on level 8 keeps 80 points; cards side by side, wrapped and stacked (FR-011, FR-013 of feature 005).
2. **Large project** (1,000 work items, 500 risks, 500 boundaries, 30 modules, 10 variants, production build): the switch shows its numbers within 1 second; typing, dragging and "Assign several" as before; the cards follow an edit without
   blocking it (SC-009).
3. **Deleting a module** that 2,000 entries of this project have: note the time. Above 2 seconds, raise it before going on ([R-03](./research.md#r-03-how-an-entry-points-to-its-module)).
4. **Colors**: ten chips beside risk levels and area statuses; the same pages in grayscale.
5. **Keyboard** only: K3 to K5, K9, K10 and K19 (SC-010). **Screen reader**: a chip in each state, the choice, "Assign several", a card, an entry outside the variant.
6. **Touch**: module in the menu of the row, second line, "Assign several", dragging a card.
7. **First use** (SC-001, SC-006, SC-008): someone who has not seen the feature assigns 40 work items within 5 minutes, names the difference between two cards within 15 seconds, and reads from a Client report what is not included.
8. **Reduced motion** and **axe** on the section, and on Work items in the mode.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates). The OpenAPI file and `schema.d.ts` change.
