# Quickstart: Project Risks

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) | **Frontend**: [contracts/frontend.md](./contracts/frontend.md)

## 1. Prerequisites

- Everything from feature 010's quickstart; no new packages.
- All projects in **Local** and **Tests** deleted, then both published by the developer. A project stored before has no list of risks and cannot open the section
  ([R-02](./research.md#r-02-risks-have-a-container-of-their-own)).

## 2. Run

```powershell
cd src
aspire run
```

Sign in at <http://localhost:5173/> as `user` / `user` and create the project `Risk demo`. For K15 to K19, sign in as `admin` / `admin` and run "Seed Test Project" on the
Administration page.

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| K1 | Open "Risks" in the new project | Between Work items and Settings; explanation and add action; breadcrumbs "Projects > Risk demo > Risks" | US1-1, FR-005 |
| K2 | Add ten risks with Enter after each, then Escape; paste a bulleted list of four | 14 risks in order, without bullets | US1-2, US1-7, SC-001 |
| K3 | Edit a text, delete three neighbors and undo them in mixed order, duplicate one, drag one and move one with the keyboard; reload | Everything as left | US1-3 to 6, SC-006 |
| K4 | Open details of a risk and pick Possible, Major, while nothing is estimated | High; "–" as effort; the section says why | US4-3 |
| K5 | Add a work item, estimate it with 1000 / 1000 / 1000, come back | "about 100 MH" on Major; 40.0 MH on the row and as reserve | US2-2, US2-3, US4-4 |
| K6 | Go through the matrix with the arrow keys, pick with Space, remove the rating | Moving stores nothing; each cell is announced in full | US2-4, US2-5 |
| K7 | Pick Possible, Major again; enter 120, then 0, then "12,345", then clear it | 48.0; 0.0; refused and the text stays; 40.0 | US3, FR-012 |
| K8 | Enter an own impact on a risk without a rating | Stored; the details ask for a cell; the reserve counts it as not rated | US3-4 |
| K9 | In a new project with one work item of 1000 / 1000 / 1000, build risks 1 to 6 of FR-015 | Reserve 107.5 MH, 1 of 6 not rated; Work items still shows 1000.0 MH | US4-1, US4-6, SC-004, SC-005 |
| K10 | Choose "Reduce" with a note, then remove the response | Shown on the row; no number changes; the note stays | US5 |
| K11 | Link a risk to a work item on level 3 inside a collapsed branch and to an assumption; follow both links | Found by typing; the branch opens and the item has the focus | US6-1 to 3 |
| K12 | Delete that work item, look at the risk, undo; the same with its parent and with the assumption | Link gone, then back | US6-5, FR-021 |
| K13 | Delete the work item, delete the risk, undo the risk, undo the work item. Then delete both again, but undo the work item first | The link is back although both have new ids; the second time it is gone, as accepted | FR-021, R-06 |
| K14 | Delete the area of a linked item | The dialog says "1 risk will lose its link to a work item." The risk stays | FR-022 |
| K15 | Seeded project: open Risks | The texts and the [expected numbers](./seed-risks.md#expected-numbers); text that looks like markup is text | FR-024 |
| K16 | Two tabs: rate in A while B edits the text; link in A to an item B has just deleted; edit in A while B deletes the work item the risk is linked to | Refused with the latest version; refused and the list is refreshed; stored | Edge cases, FR-021 |
| K17 | Stop the server; edit a text, a note and an own impact, pick a cell; start it, "Retry" | Typed values stay as "Not saved", then are stored; the cell went back with a message | SC-007 |
| K18 | Follow "How risks are rated" from the details and from the note of the reserve | Settings opens at "Risks": both scales, the same matrix, the calculation, and MH of this project | FR-029 |
| K19 | Delete the seeded project | Gone, with its risks, also the linked ones | FR-007 |

## 4. Manual check

1. **Widths** 360, 768, 960 and 1280: the whole matrix is visible and can be tapped, percentages included, explanations open from the (i) icons, texts
   of 500 characters are readable, nothing scrolls sideways, the menu with six sections included (SC-010).
2. **500 risks**: opening within 2 seconds; typing and dragging within 0.1 second (SC-009). Every tenth text has 500 characters; every second risk has all values.
3. **Deleting a work item** in a project with 1,000 items and 500 risks takes no noticeably longer than without risks ([R-07](./research.md#r-07-load-per-change)).
4. **Boundaries** still behave as before the extraction: B2 to B6, B8, B9, B12, B18 and B19 of [feature 010](../010-project-boundaries/quickstart.md#3-validation-scenarios).
5. **First use** (SC-003): someone who has not seen the matrix rates five risks in under 2 minutes without help.
6. **Colors**: levels can be told apart without color, in the matrix, on rows and in Settings.
7. **Screen reader**: headings and cells of the matrix, choosing a work item, messages.
8. **Touch**, **reduced motion** and **axe** on the page.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates).
