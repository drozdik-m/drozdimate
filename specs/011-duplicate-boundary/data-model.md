# Data Model: Duplicate a Boundary

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

No new entity, value object, column or table. The base is the [data model of feature 010](../010-project-boundaries/data-model.md).

## Domain (`Drozdimate.Domain/Projects`)

### `Project`

`ProjectBoundary DuplicateBoundary(Guid boundaryId)` passes on to the boundary list, which has to be loaded. The documents need not be
([R-02](./research.md#r-02-the-source-of-the-copy)).

### `BoundaryList`

`internal ProjectBoundary Duplicate(Guid boundaryId)`, in this order:

1. Find the boundary, else `BusinessNotFoundException`.
2. Check the limit of 500, else code `BoundaryLimitReached`. Nothing has changed yet.
3. Create the copy at the position after the original, and number the boundaries of the type again.
4. Renew the version of the list.

`Restore` creates and inserts a boundary in the same way, so steps 3 and 4 become one private method for both.

### Values of the copy

| Property | Value |
| --- | --- |
| `Id`, `ConcurrencyToken` | New |
| `Type`, `Text`, `Description`, `SourceDocumentId` | Of the original |
| `Position` | That of the original plus 1; those after it move by 1 |

The original keeps every value, its `ConcurrencyToken` included, so an edit of another member is not refused (FR-004).

A unit test compares all properties of `ProjectBoundary` except `Id`, `ConcurrencyToken` and `Position`. A property added later cannot be
forgotten in the copy.

## Browser (`features/projects/boundaries`)

| Type | Change |
| --- | --- |
| `DuplicateOperation` | New: `kind: 'duplicate'`, `key` of the original, `copyKey` |
| `BoundaryStatus` | `isDuplicating?`: a copy of this boundary is being made |
| `BoundaryQueueTypes.target` | `'text'`; `'handle'` is part of the base |

States of a copy: shown at once and only its text editable → stored, an ordinary boundary. If refused: gone, or a row with the typed text that can be
saved as a new boundary or discarded ([R-05](./research.md#r-05-a-copy-that-fails)).
