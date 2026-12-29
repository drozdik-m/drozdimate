# Quickstart: Settings Pages

**Feature**: [spec.md](./spec.md) | **Frontend**: [contracts/frontend.md](./contracts/frontend.md)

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
| G1 | At 1280 points, choose "Settings" | Overview with four cards; the submenu unfolds with General, Estimation, Risks, Warranty | US1-1, US2-1 |
| G2 | Open each page from the submenu, reload each | Its name as the heading; content of FR-002 only; the entry is marked; the breadcrumbs end with "Settings > *page*" | US1-2, US1-4, SC-002 |
| G3 | Fold the submenu on Warranty, go to Areas, unfold it there | "Settings" is marked while folded; the page stays; Documents folds on its own | US1-3 |
| G4 | At 360 points, open each page through its card, return through the breadcrumbs and through the menu | One row without a second level; "Settings" is marked on the pages | US2-2 to US2-4, FR-008 |
| G5 | Type a new name on General, then choose Warranty; stay; choose the "Settings" crumb; leave | Asked both times; "Stay" keeps the text | US1-5, SC-005 |
| G6 | Work items: follow "Estimation settings" and "How it is calculated". Risks: follow "How risks are rated" from the reserve and from the details of a risk | The right page opens with the focus on the explanation; the calculation is open for its link | US1-6, SC-004 |
| G7 | Save a warranty of 30. "Use default", reload; "Use default", "Save", reload | 30 after the first reload, 20 after the second | US3-1, SC-003 |
| G8 | On Warranty, clear the field, press Tab, "Use default"; repeat with 101 | 20, and the error is gone; the action is unavailable | US3-2, US3-3 |
| G9 | Open `/settings/other` and `/settings#risks` below a project | The overview | Edge cases |
| G10 | Rename the project, then delete it, both on General | As before this feature | FR-003, FR-004 |
| G11 | In a project with 5 documents or more and a window 768 points high, unfold both submenus; scroll the page down and up; open Warranty by its address; repeat with a project name on two lines | The menu ends above the bottom of the window at every moment and scrolls inside itself; "Warranty" is in sight; the focus ring is not cut; the short Warranty page does not start to scroll | FR-019 |
| G12 | Read the texts on Warranty and Risks, follow their links to the project's Risks | The texts of FR-018; the section opens | FR-018 |

## 4. Manual check

1. **Widths** 320, 360, 768 and 1280: the overview and all pages; nothing scrolls sideways (SC-006).
2. **Keyboard** only: G1, G2, G4 and G7 (SC-007). After a card, the focus is on the heading.
3. **Screen reader**: a card is read with its name and text; the submenu entries are read as a list inside "Settings".
4. **axe** on the overview and the four pages.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates). The OpenAPI file and `schema.d.ts` MUST NOT change.
