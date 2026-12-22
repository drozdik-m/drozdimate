# Quickstart: Work Items and Work Breakdown Structure

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) |
**Frontend**: [contracts/frontend.md](./contracts/frontend.md)

## 1. Prerequisites

- Everything from feature 004's quickstart; no new packages.
- The database published to **Local** and **Tests** by the developer, with `projects.WorkBreakdown`,
  `projects.ProjectWorkItem` and `idempotency.IdempotentRequest`.
- Local projects created before this feature deleted: they have no work breakdown.

## 2. Run

```powershell
cd src
aspire run
```

Sign in at <http://localhost:5173/> as `user` / `user`, create the project `WBS demo`.

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| W1 | Open "Work items" before adding areas | Explanation with a link to Areas | US1-2 |
| W2 | Apply "Full Software Development", return | Six headings in area order, each with 0 items | US1-1 |
| W3 | "Add work item" under Implementation; type five names, Enter after each, then Escape; reload | Five items in that order | US1-3 to 5, FR-016 |
| W4 | Click a name, change it, Enter; again with Escape; again cleared to empty | Stored; restored; restored with a message. The row never moves | US1-7 to 9 |
| W5 | "Add child" on the first item, two names; then a child of the first child | Three levels, each indented further; parents tinted with an expand control | US2 |
| W6 | Collapse a branch and an area; reload | Still collapsed, counts visible | US1-11, US2-6 |
| W7 | Delete the branch; "Undo" in the message; reload | Identical subtree in its place | US3-1 to 3, SC-005 |
| W8 | Delete three siblings; wait until the messages are gone; restore them from the Undo control in mixed order | Original order | US3-4, FR-026 |
| W9 | Delete a child, then its parent; undo the parent, then the child | The child is back under the parent | US3-3 |
| W10 | Delete an item, open Areas, return | Still restorable. After a reload it is not | FR-026 |
| W11 | Drag a branch among siblings, into another item, to the top level, into another area | Subtree travels; counts update; no message appears | US4 |
| W12 | The same with the keyboard: Space, arrows in four directions, Space; once with Escape | As with the mouse; steps announced | US4-6 |
| W13 | Open a description, type two paragraphs, Escape; point at (i) | Stored; popover with line breaks | US5 |
| W14 | Duplicate a branch | Full copy below, its name selected | US6 |
| W15 | Stop the server, add an item, rename another, start the server, "Retry" | Both texts stay marked "Not saved", then are stored | FR-027, SC-006 |
| W16 | Two tabs: rename an item in A, then the same item in B; delete an item in A while editing it in B | B keeps its text and offers "Load latest", respectively "Save as new item" | FR-028 |
| W17 | Delete an area with items. Again with a second tab adding an item while the dialog is open | The dialog states the count; the second attempt is refused with the new count | FR-030 |
| W18 | Rename a project in one tab while adding items in another | No conflict | R-05 |
| W19 | Delete the project | Gone, including its items | FR-031 |
| W20 | Delete an item, start typing a new one, delete the session cookie in the developer tools, press Enter; "Sign in" in the banner, return to the tab | The page stays; the item is stored without retyping; the delete can still be undone | FR-039 |
| W21 | As W20, but sign in as another person | Nothing is sent; the banner says who has to sign in | FR-039 |
| W22 | Send the same add twice with one `Idempotency-Key` (API client) | One item, two equal answers | FR-038, SC-010 |
| W23 | On a slowed connection, delete an item and open Areas at once | The delete completes; it can be undone from the message and after returning | FR-026 |

## 4. Manual check

1. **Widths** 360, 768 and 1280 with a 200-character name on level 8: no sideways scroll; name usable.
2. **Density**: at least 20 rows on a 1080-point-high screen (SC-003). Entering 20 names under 2 minutes (SC-001).
3. **1,000 items** (Storybook story and a seeded local project): SC-004.
4. **Keyboard only** and **screen reader** through W3 to W14.
5. **Touch**: dragging by the handle, scrolling elsewhere, (i) on tap, 44-point controls.
6. **Reduced motion** and **axe** on the page.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates).
