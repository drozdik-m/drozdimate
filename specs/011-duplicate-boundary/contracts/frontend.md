# Frontend contract: Duplicate a Boundary

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md) | **Research**: [../research.md](../research.md)

No new route, page or breadcrumb.

## Components

Reviewed at checkpoint C1 (Principle V). Reused unchanged: `IconButton`, `Menu`, `InlineEdit`, `Toast`.

| Component | Change | Stories |
| --- | --- | --- |
| `BoundaryRow` | "Duplicate" with the icon `Copy`, between "Details" and "Delete". Wide: a button labelled `Duplicate {name}`. Narrow: a menu entry "Duplicate". `actions.onDuplicate(id)`; `textOpen` opens the text | **New**: duplicated, with the text of the copy open and selected; copy on its way. **Changed**: phone, whose menu has the entry; 500 characters at three widths; tablet with touch; 500 rows, measured again |

- The button is disabled, but keeps the focus, while the boundary is not stored or `isDuplicating`. So is the menu entry.
- `{name}` is the first 60 characters of the text, as for the other actions.
- `textOpen` is a boolean, so the other rows do not render again.

## Logic without rendering

| Module | Change |
| --- | --- |
| `api/boundaryRequests.ts` | `sendDuplicateBoundary(projectId, key, boundaryId)` returns the copy |
| `boundaries/boundaryList.ts` | `duplicateBoundary(boundaries, id, copyId)`: the copy after the original, without a version. An unknown id changes nothing |
| `boundaries/pendingBoundaries.ts` | `DuplicateOperation`; both keys in `keysOf`; failed texts and descriptions applied last ([R-03](../research.md#r-03-the-copy-before-the-server-answers)) |
| `boundaries/boundaryQueue.ts` | `duplicate(key)` returns the key of the copy, `undefined` when there is nothing to copy or a copy is being made |
| `test/boundariesServer.ts` | The action `duplicate`, with the limit |

## Behaviour

| Event | What the member sees |
| --- | --- |
| "Duplicate" | The copy below the original, its text open, focused and selected. Message `Duplicated "…"` |
| Enter or leaving with a new text | The copy with that text, stored after the copy itself |
| Escape, or no change | The copy with the text of the original |
| "Duplicate" again while the first copy is being made | Nothing |
| The copy is refused, nothing typed | The copy disappears. The message `"…" was not duplicated` replaces the first one |
| The copy is refused, text typed | As above, and a row at the end of the group with the text, "The copy could not be made.", "Save as new boundary" and "Discard" |
| The text of the original could not be stored | The original keeps the typed text and its problem. The copy has the stored text |
| Someone moves the copy to another group while its text is open | The text stays open in the new group with what was typed |
| The session has ended | As for every change: the copy and the text wait for the same person |
| The project is gone | Nothing is sent |

## Tests

| File | Cases |
| --- | --- |
| `boundaryList.test.ts` | Place, content, other types, unknown id |
| `boundaryQueue.test.ts` | Copy and typed text in two requests in order; second call while the first runs; lost answer makes one copy; refused with nothing typed, with a waiting text and with an open input; failed text of the original is not copied; text of the original on its way is copied; save as new keeps description and source; the failure replaces the message |
| `BoundaryRow.test.tsx` | Button and menu entry in their place; label; disabled while not stored and while duplicating; `textOpen` focuses and selects |
| `projectBoundaries.test.tsx` | By button and by menu; focus and selection; Escape; double click; limit; typed text kept after a refusal; a copy moved by someone else while open; original deleted by someone else; end of the session |
