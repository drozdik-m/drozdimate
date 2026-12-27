# Quickstart: Project Boundaries

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) |
**Frontend**: [contracts/frontend.md](./contracts/frontend.md)

## 1. Prerequisites

- Everything from feature 009's quickstart; no new packages.
- All projects in **Local** and **Tests** deleted, then both published by the developer. A project stored before has no list of boundaries and cannot
  open the section ([R-02](./research.md#r-02-boundaries-have-a-container-of-their-own)).

## 2. Run

```powershell
cd src
aspire run
```

Sign in at <http://localhost:5173/> as `user` / `user` and create the project `Boundary demo`. For B14 to B17, sign in as `admin` / `admin` and run "Seed Test
Project" on the Administration page.

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| B1 | Open "Boundaries" in the new project | Between Documents and Areas; three groups with count 0, explanation and add action; breadcrumbs "Projects > Boundary demo > Boundaries" | US1-1, FR-008, FR-011 |
| B2 | Click "Add constraint", type ten texts with Enter after each, then Escape; reload | Ten constraints in that order, without the mouse | US1-2, SC-001 |
| B3 | Paste four lines with an empty one between them into a new exclusion | Four exclusions in order; the next input is ready | US1-5 |
| B4 | Paste one line; paste three lines into a text that is being edited; paste three lines, one of 600 characters | Text in the input; one line with spaces; two stored, the third at the end as not saved with "100 characters too long" | Edge cases |
| B4a | Paste a bulleted list with two levels from Word, then `1. Azure` and `2. Czech only`, then `1. 10. 2026 launch` and `5. 10. 2026 campaign` | No bullets; no numbers; the dates stay complete | FR-020 |
| B5 | Edit a text with Enter, with Escape, and clear one | Stored; restored; restored with a message | US1-3 |
| B6 | Delete three neighbors and undo them in mixed order, one after visiting Areas | The original order | US1-4, SC-004 |
| B7 | Collapse Assumptions, reload | Still collapsed, count visible | US1-6 |
| B8 | Add ten assumptions; move each to Constraints from the menu, with the keyboard only | Focus is on the next row each time, at the end on "Add assumption"; one message at a time names the group; nothing scrolls away | US2-2, US2-3, SC-002 |
| B9 | Drag an exclusion to the middle of Constraints, one onto a collapsed group, and reorder with the keyboard; reload | Stored as dropped; the collapsed group expands; no announcement mentions a level | US2-1, US2-4 |
| B10 | Open details, write two paragraphs, choose a source, close; hover, focus and tap (i); follow the link of the source | Stored; popover with line breaks; the document opens | US3-1 to 4 |
| B11 | Mark that document as outdated, then delete it | The row shows "outdated"; the dialog says "1 boundary will lose its source."; the boundary stays | US3-3, US3-6 |
| B12 | Two tabs: edit a text in A while B moves the boundary; edit it in both; edit it in A while B deletes it; choose a source in A that B has just deleted | Stored in its new group; "Load latest"; "Save as new boundary"; refused and the documents are refreshed | Edge cases, FR-012 |
| B13 | Delete a boundary with a source, delete the document, undo | Back without a source, and a message says so | SC-004 |
| B14 | Seeded project: open Boundaries | All situations of [seed-boundaries.md](./seed-boundaries.md); text that looks like markup is text | FR-009 |
| B15 | "Copy context for AI", paste into an editor | The text of [http-api.md](./contracts/http-api.md#text-of-the-context); 14 boundaries in the message | US4-1, SC-008 |
| B16 | Mark all documents as outdated and copy; delete all boundaries | The context has the boundaries only; then the button is unavailable with the reason | US4-2, FR-014 |
| B17 | Paste the context of B15 into an AI assistant and ask for missing requirements | It does not suggest a native mobile app | US4 |
| B18 | Stop the server, add, edit and move; start it, "Retry" | Typed texts stay marked "Not saved", then are stored; the move is taken back with a message | US2-5, SC-005 |
| B19 | Delete the session cookie while typing, press Enter; sign in again in the new tab | The page stays; the text is stored without retyping | SC-005 |
| B20 | Rename the project in one tab while adding boundaries in another | No conflict | R-02 |
| B21 | Delete the seeded project | Gone, with its boundaries | FR-010 |

## 4. Manual check

1. **Widths** 360, 768, 960 and 1280 with a text of 500 characters and an address without spaces: every text is readable, nothing scrolls sideways,
   the menu with five sections included (SC-007).
2. **500 boundaries**: opening within 2 seconds; typing, collapsing and dragging within 0.1 second; data and setup as in SC-003. Scrolling does
   not jump.
3. **Work items** still behave as before the extraction of the queue: W3, W7, W8, W15, W16, W20 and W23 of
   [feature 005](../005-work-items-wbs/quickstart.md#3-validation-scenarios).
4. **Screen reader**: adding, moving, messages, the state of a source.
5. **Touch**: drag by the handle, scroll elsewhere, (i) on tap, controls of 44 points.
6. **Reduced motion** and **axe** on the page.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates).
