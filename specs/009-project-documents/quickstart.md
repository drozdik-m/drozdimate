# Quickstart: Project Documents

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) |
**Frontend**: [contracts/frontend.md](./contracts/frontend.md)

## 1. Prerequisites

- Everything from feature 006's quickstart; no new packages.
- All projects in **Local** and **Tests** deleted, then both published by the developer. With projects in the database, the publish fails
  ([R-16](./research.md#r-16-the-description-disappears-without-a-trace)).

## 2. Run

```powershell
cd src
aspire run
```

Sign in at <http://localhost:5173/> as `user` / `user` and create the project `Docs demo`. For D9 to D11, sign in as `admin` / `admin` and
run "Seed Test Project" on the Administration page.

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| D1 | Open the new project | The overview with the explanation and "Add document"; the menu has no arrow; no "Description" anywhere | US1-1, FR-004, FR-009 |
| D2 | Add a document from a text in the clipboard, with an origin that contains an address | Under a minute; it opens for reading; the address opens in a new tab; "Documents" in the menu unfolds with it | US1-2 to 4, SC-001 |
| D3 | "Edit", change all four fields, "Save", "Close"; reload | The form stays after "Save"; all changes are there | US1-5 |
| D4 | Add three more. Change one without saving, then choose another document in the menu; then "Close"; then the browser's reload | A question each time; "stay" keeps the text | US1-6, FR-014 |
| D5 | Save an empty name; a name of another document in capitals; paste 200,001 characters | Message at the field, nothing stored, text stays | US1-8 |
| D6 | Two tabs: edit the same document in both and save. Then mark it as outdated in one and save the texts in the other | The second save is refused with "Load latest version"; the last one is stored and the mark stays | US1-10, FR-015 |
| D7 | Two tabs: edit a document in one, delete it in the other, save | The text stays; "Save as new document" stores it | Edge cases, SC-006 |
| D7a | Two tabs: open a document in both, save a change in one, delete it in the other without reloading | The delete is refused and the latest texts appear; a second delete works | FR-016 |
| D8 | Work in the menu with the keyboard only; fold the submenu with a document open; change to Areas and back | "Documents" is marked while folded; the choice holds | US2, SC-002 |
| D9 | Seeded project: open every document | All situations of [seed-documents.md](./seed-documents.md) are there; text that looks like markup is text | FR-030 |
| D10 | "Copy context for AI", paste into an editor | The text of [http-api.md](./contracts/http-api.md#text-of-the-context); "Requirements v1" is missing; the message counts 8 documents and 1 outdated | US3, US4 |
| D11 | Paste the context into an AI assistant and ask which documents it got and which open question nobody answers yet | It names all 8 documents, none twice | US3-3 |
| D12 | Move the last document to the top by mouse, another one by keyboard; reload; copy again | The same order in overview, menu and context | US5 |
| D13 | Two tabs: add a document in one, move one in the other | The move is refused and the list shows the new document | US5-2 |
| D14 | Stop the server; save; copy; start it; try both again | The text stays; no false success; both work afterwards | US1-9, US3-6 |
| D14a | Change a document without saving, sign out in another tab, "Save"; sign in again as the same person, "Continue", "Save" | The text stays, a notice explains it, the last "Save" stores it | Edge cases, SC-006 |
| D15 | Open `/projects/{id}/description`, `/projects/{id}/documents/{unknown GUID}` | The overview; "This document does not exist" with menu and breadcrumbs intact | Edge cases |
| D16 | 360 points wide: D2, D3, D10, move a document | The menu is one row; no sideways scroll | US2-6, SC-008 |

## 4. Manual check

1. **Widths** 360, 768, 960, 1024 and 1280: the submenu exists from 1024 on.
2. **50 documents**: the submenu scrolls inside itself; Areas, Work items and Settings stay visible.
3. **Size**: the bar with "Save" stays visible in a document of 200,000 characters and never covers the line being typed. It opens within 2 seconds, typing responds within 0.1 second. With 50 of them, Areas opens at most
   0.2 seconds slower than in an empty project (SC-005).
4. **Clipboard** in Chrome, Edge, Firefox and Safari, also right after the server was slow.
5. **Screen reader**: state of the arrow, current document, "outdated", moves, messages.
6. **Contrast** of the outdated mark: at least 4.5:1. **Reduced motion**: the submenu unfolds without animation.

**Results** on 2026-12-27: D1 to D10, D12 to D16 and points 1 to 3 passed in Chromium (Playwright, local server). In D14 the browser was cut off
instead of stopping the server, in D14a the session cookies were removed instead of signing out in another tab, and D16 used an emulated phone.
axe reports nothing on the overview, reading, editing, adding and the empty project, which covers the contrast of point 6. **A person still has to check**: the minute of SC-001, D11, point 4 in Firefox, Safari and Edge,
point 5 with a screen reader, and D16 on a touch device with its screen keyboard.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates).
