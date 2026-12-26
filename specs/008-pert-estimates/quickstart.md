# Quickstart: PERT Estimates

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) |
**Frontend**: [contracts/frontend.md](./contracts/frontend.md)

## 1. Prerequisites

- Everything from feature 006's quickstart; no new packages.
- Local projects deleted, then the database published to **Local** and **Tests** by the developer. With projects in the
  database, the publish fails ([R-18](./research.md#r-18-publishing-to-databases-with-projects)).

## 2. Run

```powershell
cd src
aspire run
```

Sign in at <http://localhost:5173/> as `user` / `user` and create the project `PERT demo` with one area and ten work
items. For E9 to E12, sign in as `admin` / `admin` and run "Seed Test Project" on the Administration page.

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| E1 | Open "Work items" | A table heading with four columns and (i) icons; empty boxes, no 0; the total says that nothing is estimated | US1-1, 10, 11 |
| E2 | Click O of the first item, type `1`, Tab, `2`, Tab, `6`, Enter; repeat for all ten; reload | E shows 2.5 as soon as P is typed, the total follows after Enter: 25.0 MH, 19 to 31 MH at 80 %. No row moved | US1-2 to 4, US4-2, SC-001 |
| E3 | Type `0,5`; then `1,000`; then `-1` | The comma is accepted; the two others are refused with a message | Edge cases |
| E4 | Fill only O and press Enter; then O 5, M 3, P 8; then O 8, M 6, P 5 | Nothing stored, numbers stay, E shows "–", a message each time, focus on the number it is about | US1-6, 7 |
| E5 | Escape in an open row; empty all three and press Enter | Old numbers back; estimate removed, the total says "1 of 10 not estimated" | US1-5, 8, US2-4 |
| E6 | Add two children to an estimated item and estimate them; point at E of the parent; delete both children | Grey sums; the note shows the kept estimate; it counts again | US2-1, 7, US3-1 to 3 |
| E7 | Delete an estimated branch, "Undo"; duplicate it; move it into another area | All numbers are there; totals follow within a second | US3-4 to 6, SC-003, SC-005 |
| E8 | Stop the server, enter an estimate, start it, "Retry". Then two tabs: change the same estimate in both; rename the item in one and estimate it in the other | Numbers stay marked "Not saved", then stored; "Load latest" in the second tab; rename and estimate do not conflict | US1-9, FR-006, SC-006 |
| E9 | Seeded project: compare the totals of all areas and the project | As in [seed-estimates.md](./seed-estimates.md#expected-totals): 2529.0 MH, 2179 to 2879 MH, 14 of 100 not estimated. "Others" has no items and shows no total | FR-018, FR-024, FR-028 |
| E10 | Scroll through "Backend development", also with Tab; collapse all branches, then all areas | The table heading stays at the top and never covers the focused row; sums and totals stay visible | US1-10, US2-2, 8, FR-035 |
| E11 | (i) of the project total → "Estimation settings"; back; (i) → "How it is calculated" | Settings opens at that place, the second time with the formula open and focused | US4-4, 5 |
| E12 | Settings: correlation `0.4`, "Save", return to Work items | The project range is 2046 to 3012 MH; every expected effort is as before; a message confirms the save | US5-3, SC-007 |
| E13 | Correlation `2`; empty; "Use defaults"; switch section without saving | Messages; defaults shown but not stored; a warning | US5-4 to 6 |
| E14 | Two tabs: save settings in both. Then rename the project in one and save settings in the other | The second save is refused with "Load latest"; the last one is stored | US5-7, FR-021 |
| E15 | Follow every source link, copies and originals | Each opens the named document in a new tab, the copy of the guide at the named page | FR-033, SC-011 |
| E16 | 360 points wide: read totals, open level 8 through the menu and by tapping E, change the estimate | Name and E in each row, labelled inputs below, no sideways scroll; "Cancel" brings the old numbers back, "Done" stores | US6, SC-009 |
| E17 | Type numbers and click a section link before they can be stored; type numbers and end the session as in 005 (W20) | The dialog asks; the page stays and nothing is lost | FR-011 |

## 4. Manual check

1. **Widths** 360, 768, 960, 1024 and 1280: from 768 on the inputs are in the row; the section menu stands above the
   content below 1024, in all four sections. With a 200-character name on level 8: names at least 80 points, columns
   aligned across levels and areas.
2. **1,000 items, 800 of them estimated leaves**: opening within 2 seconds, typing within 0.1 second (SC-004).
3. **Keyboard only** through E1 to E14. **Screen reader**: column names, "Sum", messages, notes, settings with
   descriptions.
4. **Touch**: the decimal keyboard opens; notes on tap.
5. **Contrast** of branch sums on the branch color: at least 4.5:1. **Reduced motion**: the formula opens without
   animation.
6. **One change of an existing number**: one click, typing, Enter (SC-012).

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates).
