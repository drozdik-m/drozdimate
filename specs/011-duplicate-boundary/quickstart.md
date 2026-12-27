# Quickstart: Duplicate a Boundary

**Feature**: [spec.md](./spec.md) | **API**: [contracts/http-api.md](./contracts/http-api.md) |
**Frontend**: [contracts/frontend.md](./contracts/frontend.md)

## 1. Prerequisites

Everything from [feature 010](../010-project-boundaries/quickstart.md). No new packages, nothing to publish, and existing projects stay usable.

## 2. Run

```powershell
cd src
aspire run
```

Sign in at <http://localhost:5173/> as `admin` / `admin`, run "Seed Test Project" on the Administration page and open its Boundaries.

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| D1 | Duplicate a constraint in the middle that has a description and a source; type a new text, Enter; reload | The copy directly below, text open and selected; then the new text with the same description and source; the original unchanged | US1-1 to 3, SC-002, SC-003 |
| D2 | Duplicate and press Escape; duplicate and click elsewhere | The copies stay with the text of the original | US1-2 |
| D3 | Change the source of a copy, move it to another group, delete it and undo | The original never changes | US1-3 |
| D4 | Duplicate a boundary with an outdated source | The copy shows the source with "Outdated" | US1-4 |
| D5 | Duplicate by double click | One copy, or two when the server answered between the clicks | Edge cases |
| D6 | At 360 points, open the menu of a row and tap "Duplicate" | Two taps; the text of the copy is open; nothing scrolls sideways | US1-6, SC-001, SC-005 |
| D7 | Paste lines until the project has 500 boundaries, then duplicate one | The message names the limit; still 500 | US1-5 |
| D8 | Stop the server, duplicate, type a text, Enter; wait for the message; start the server; "Save as new boundary" | "The copy could not be made."; the text stays; then a boundary with the description and the source at the end of the group | Edge cases, SC-004 |
| D9 | Two tabs: delete a boundary in A, duplicate it in B before B is refreshed | "It no longer exists."; B shows the stored state | Edge cases |
| D10 | Type a text of more than 500 characters into a boundary, then duplicate that boundary | The typed text stays open with its problem; the copy has the stored text | Edge cases |
| D11 | Delete the session cookie, duplicate, type a text, Enter; sign in again in the new tab | The page stays; one copy with the typed text is stored | SC-004 |

For D8, run the server without Aspire's proxy, for example with `dotnet run`. While Aspire has the server stopped, its proxy accepts requests and never
answers them, so the page keeps waiting.

## 4. Manual check

1. **Widths** 360, 768, 960 and 1280 with a text of 500 characters: readable, no sideways scrolling. Four buttons where the list is at least 48rem wide, which
   the page reaches at 960; one menu below.
2. **500 boundaries**: measured as in [feature 010, R-12](../010-project-boundaries/research.md#r-12-row-layout), in the story and on the page.
   Duplicating answers within 0.1 second. Add the numbers to [R-06](./research.md#r-06-one-more-action-in-the-row).
3. **Screen reader**: the label names the boundary; the copy and a refusal are announced.
4. **Keyboard**: "Duplicate" by Enter in the wide row and in the menu; the focus is in the text of the copy.
5. **axe** on the page.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates).
