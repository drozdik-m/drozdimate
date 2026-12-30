# Quickstart: Readable Summary and Numbers

**Feature**: [spec.md](./spec.md) | **Frontend**: [contracts/frontend.md](./contracts/frontend.md) | **Rules**: [data-model.md](./data-model.md)

## 1. Prerequisites

- Docker Desktop runs.
- No database publish and no new packages.

## 2. Run

```powershell
cd src
aspire run
```

Sign in at <http://localhost:5173/> as `admin` / `admin`, and seed the "Test Project".

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| K1 | Open the Summary in a window of 1280 by 768 points | Both final numbers, the whole table "If risks happen" and the warning in view, side by side with the same height. Extra effort has a plus, except 0.0 | US2-1, FR-012, SC-003 |
| K2 | Compare the page with FR-025, in MH and in MD, and with the [parts](./data-model.md#parts-of-the-page) | Equal values; the same order, icons and backgrounds, and no lines between sections | FR-009, FR-010, FR-025, SC-007 |
| K3 | Look at Work items, Risks, Areas and Settings | Every number from 1,000 on has separators, also in dialogs and notes. Input fields and the cells of an estimate have none | US1-1, FR-001, FR-007, SC-001 |
| K4 | Set the browser to Czech and open the Summary | English format | US1-2, FR-003 |
| K5 | Change `numberLocale` to `cs` and look at the same pages; change it back | Czech format everywhere | US1-3, FR-002, SC-002 |
| K6 | Type and paste every row of FR-008 as the known impact of a risk. Type "1,000" and "1,346.25" as an estimate | As in the table. The estimate asks for 1000, and names its limit for the second. Nothing wrong is stored | US6, FR-008, SC-006 |
| K7 | Type "2,5" and "1,000" as the target of an area and as the warranty, with the browser in English and in Czech | Refused with the message that names 0 to 100; the text stays. Before this feature a target of "2,5" became 25 in English, and a warranty of "1,000" became 1 | FR-007, FR-008 |
| K8 | Use the buttons and the arrow keys, also with Shift, in both fields | Steps of 1 and 10 within the limits, as before | R-06 |
| K9 | Follow "to-do" in the warning, then every to-do | The place named by the link, with the focus on its heading. Number 9 opens the assumptions, also when they were folded | US2-3, FR-013, FR-014 |
| K10 | Press "Show average" twice, reload | Shown, hidden, hidden | US3-5, FR-015 |
| K11 | Estimate an item in "Data migration", then remove the estimate | The area gets a row, then returns to the line below the table | US3-4, FR-017 |
| K12 | Press "Show all 9" and fold it again | The focus stays on the button; the bars keep their scale | US4-1, FR-019 |
| K13 | Put five risks into one cell, then a sixth, and open the cell | Five dots; five dots and "+"; the list says "6 risks" and names them | US4-3, US4-4, FR-021 |
| K14 | Fold and unfold the three groups of Boundaries, follow a row, reload | Works by mouse, keyboard and touch; the entry opens; only Exclusions is unfolded after the reload | US5, FR-023 |
| K15 | Open every (i) icon | The texts of [summary-texts.md](../015-project-summary/summary-texts.md) in the new format | FR-024 |
| K16 | A new project: without areas; with areas only; with one estimate of 0 / 0 / 0; without risks | The sentences of the [data model](./data-model.md#parts-of-the-page) | Edge cases |
| K17 | Copy the context in Documents; look at the dates and at a risk text that contains "1,900" | Unchanged by this feature | FR-006 |
| K18 | Block the read of work items, then of risks, in the browser; open the page; allow it; try again | Only the parts that need it fail | FR-011 |
| K19 | Open a project from the list, then from its crumb, then with an unknown section in the address; create a project | The Summary each time, first in the menu | FR-031 |

## 4. Manual check

1. **Widths** 320, 360, 768 and 1280: nothing scrolls sideways or is cut off, also with an effort of 1,000,000 MH (SC-008).
2. **Keyboard** only: K9, K10, K12, K13 and K14.
3. **Screen reader**: a row of each table, a block on a phone, a cell with six risks, two links "Open Boundaries", the number "2,529.0".
4. **axe** on the page at 360 and 1280.
5. **Large project** (1,000 work items, 500 risks, 500 boundaries, production build): the Summary usable within 2 seconds, the switch within 0.1 second, Work items as fast as before (SC-009).
6. **First use** (SC-004, SC-005): someone who has not seen the page finds the expected effort of an area within 5 seconds, and names at least 4 of 5 sections while scrolling.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates). `npm run lint` now also looks for numbers without the shared format. The OpenAPI file and `schema.d.ts` MUST NOT change.

The constitution has the rule about numbers and its check list item, with the approved text (FR-030).
