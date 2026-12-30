# Quickstart: Project Summary

**Feature**: [spec.md](./spec.md) | **Frontend**: [contracts/frontend.md](./contracts/frontend.md) | **Domain**: [contracts/domain.md](./contracts/domain.md)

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
| H1 | Choose "Summary" in the menu, reload | The page with both final numbers in view in a window of 1280 by 768 points; breadcrumbs end with "Summary"; opening the project again leads to Documents | US1-1, FR-001, SC-001 |
| H2 | Compare every number with FR-028, in MH and in MD | Equal. The bars have one scale, and the mark stands at the target | FR-008, FR-028, SC-002 |
| H3 | Switch to MD, open the Summary of another project, reload | Still MD, everywhere on the page, notes and matrix included | US1-4, FR-005 |
| H4 | Set the warranty to 0, 30 and 100 % and return each time | Only the warranty row and the numbers with warranty change | US1, FR-007, FR-010 |
| H5 | Change an estimate and choose "Summary" at once, with a slow network | The new numbers, equal to those in Work items | FR-004 |
| H6 | Change a target so that the total is 90 % | No area is judged, the bars have no status color, the table says why, a to-do leads to Areas | US2, FR-009 |
| H7 | Follow each to-do; move all assumptions to Constraints or delete them | Its place opens with the focus on its heading; the two on this page move the focus there; the to-do about assumptions is gone | US3-1, SC-006 |
| H8 | Follow an area, a listed work item inside a collapsed branch, a risk and a boundary | The entry is in view and has the focus | US2-5, US4-5, FR-020 |
| H9 | "Show all" in "What could blow up", then fold it again | Nine, then five; the focus stays on the button | US4-3 |
| H10 | Open every (i) by mouse, keyboard and touch | The texts of [summary-texts.md](./summary-texts.md) with the numbers of the project | US7, FR-029 to FR-031 |
| H11 | Repeat one number of each part by hand, with only the page and its notes | The same result | SC-011 |
| H12 | Open a cell of the matrix by mouse, keyboard and touch, follow a risk | The list of its risks; the risk opens | US5-2, FR-018 |
| H13 | Unfold the assumptions and constraints; open the description of an exclusion | Shown | US6, FR-019 |
| H14 | A new project: without areas, with areas only, with one item without an estimate, with one of 0 / 0 / 0 | The sentences of [data-model.md](./data-model.md#what-a-part-says-when-there-is-nothing-to-show); 0.0 in the last case, without shares | US1-5, edge cases |
| H15 | Block the read of areas, work items, risks, boundaries or documents in the browser, open the page, allow it, try again | Only the parts that need it fail; the to-dos never say that nothing is left | FR-023 |
| H16 | Open the address as someone who is not a member | "Page not found" | FR-003, SC-009 |
| H17 | Change confidence, correlation and spread divisor; follow the links to the settings from the notes | The ranges and the notes change, the expected effort does not; the right settings page opens | FR-021, SC-007 |
| H18 | Read the table of the Test Project, estimate all missing items | The remark that shares can still shift is there, then gone; the areas are judged both times. The final numbers say that estimates are missing, then no longer | FR-009, FR-010, SC-003 |
| H19 | A project with narrow estimates such as 8 / 10 / 12 only, and risks that are all Low without an own impact | "Nothing stands out." twice | US4-4, SC-005 |
| H20 | Use everything on the page, then look at Areas, Work items, Risks and Boundaries | No value and no number changed; the browser sent no request that writes | FR-002 |

## 4. Manual check

1. **Widths** 320, 360, 768 and 1280: nothing scrolls sideways, every number of the table is there, the menu with seven sections fits (SC-010).
2. **Keyboard** only: H3, H7, H9, H10, H12 and H13.
3. **Large project** (1,000 work items, 500 risks, 500 boundaries, production build): usable within 2 seconds, the switch responds within 0.1 second (SC-008).
4. **Colors**: status and levels can be told apart without color.
5. **Screen reader**: the table with its headings, a block on a phone, a cell of the matrix, the switch.
6. **axe** on the page at 360 and 1280.
7. **First use** (SC-004): someone who has not seen the page names the area furthest from its target within 10 seconds.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates). The OpenAPI file and `schema.d.ts` MUST NOT change.
