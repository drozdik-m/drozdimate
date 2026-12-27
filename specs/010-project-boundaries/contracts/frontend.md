# Frontend contract: Project Boundaries

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md) | **Research**: [../research.md](../research.md)

## Routes

| Address | Page | Breadcrumb (icon, text) | Parent |
| --- | --- | --- | --- |
| `/projects/$projectId/boundaries` | `ProjectBoundariesPage` | lucide `Fence`, "Boundaries" | The project |

`projectSections` gains `boundaries`; the menu shows it between "Documents" and "Areas". The loader fetches the boundaries. It does not wait for the
documents, which `ProjectLayout` loads. Pending text: "Loading the boundaries…".

## Components

Built first, with stories, and reviewed at checkpoint C2 (Principle V). Reused unchanged: `Badge`, `Popover`, `Tooltip`, `Menu`, `Toast`,
`EmptyState`, `LoadingState`, `SectionBoundary`, `SessionEndedBanner`, `UnsavedChangesDialog`.

### `components/ui`

| Component | Change | New stories |
| --- | --- | --- |
| `SelectField` | **New**. Label, Base UI `Select`, description, error. An option has a value, a label and an optional mark. Bound as `FormSelectField` in `lib/forms` | closed; open; chosen; with marks; 50 options; long names; disabled; error; phone |
| `InlineEdit`, `InlineInput` | `wrap`; `onPasteLines` on the input ([R-11](../research.md#r-11-texts-that-wrap)); `startText` opens it with a text typed before | 500 characters at phone width, shown and edited; a long address; too long |
| `SortableTree` | No levels with `maxDepth={1}` ([R-10](../research.md#r-10-sortabletree-with-one-level)) | flat groups; into another group; into a collapsed and an empty group; keyboard |
| `useToast` | Gains `close(id)` ([R-13](../research.md#r-13-focus-after-a-move-from-the-menu)) | – |

### `features/projects/components`

| Component | Stories | Notes |
| --- | --- | --- |
| `BoundaryRow` | plain; described; source; outdated source; both; source unknown; saving; not saved; changed by someone else; deleted by someone else; pasted list may not be saved; 500 characters at phone width; touch; **500 rows** (measured) | Memoised. [R-12](../research.md#r-12-row-layout) |
| `NewBoundaryRow` | empty; typed; too long | Wraps; pasting several lines |
| `BoundaryGroupHeading` | expanded; collapsed; empty | Name, count, explanation, "Add constraint" and so on |
| `BoundaryGroups` | Covered by the rows | The list of the three groups with dragging and announcements |
| `BoundaryDetailsPanel` | empty; filled; over the limit; no documents; documents failed; conflict | [R-14](../research.md#r-14-the-details-panel) |
| `DescriptionEditor` | Covered by both panels | From `WorkItemDescriptionPanel` |
| `FailureActions`, `RowSaving` | Covered by the rows | From `WorkItemRow` |
| `GroupHeading` | Covered by both headings | From `WorkItemAreaHeading` |
| `UndoDeleteMenu` | Existing stories | `WorkItemUndoMenu`, renamed |
| `DeleteProjectDocumentDialog` | **Changed**: count loading; none; 1; several; count failed | "3 boundaries will lose their source." With none it says nothing |
| `CopyContextButton` | **Changed**: only boundaries; nothing to copy | `hasCurrentDocument` becomes `nothingToCopy` |

`ProjectBoundariesPage` (no story) wires queries, queue, collapsed groups and focus. `hooks/useNewRowInput.ts`, from `NewWorkItemRow`, is the behaviour of
both inputs for new rows.

## Logic without rendering

| Module | Content |
| --- | --- |
| `changes/changeQueue.ts` | `ChangeQueue` ([R-08](../research.md#r-08-a-shared-queue-in-the-browser)) |
| `changes/useQueueLifecycle.ts` | Session hold, leave guard, project gone; used by both providers |
| `changes/SessionNotice.tsx` | From `workItems/`. Also loads the project's data again after a new sign-in |
| `changes/useCollapsedIds.ts` | Collapsed groups in `localStorage`, per project. Key `drozdimate.collapsed-boundaries.{projectId}` |
| `boundaries/boundaryTypes.ts` | Order, headings, explanations and labels of the types (FR-011) |
| `boundaries/boundaryList.ts` | Pure operations on the list: add, edit, move, remove, restore |
| `boundaries/pastedLines.ts` | Splits pasted text into lines; removes list marks (FR-020); which are too long; whether they fit into the limit |
| `boundaries/pendingBoundaries.ts` | Changes that wait, their effect on the list, and the status of each row |
| `boundaries/boundaryRows.ts`, `boundaries/shortText.ts` | Rows by group; the first 60 characters that name a boundary |
| `boundaries/boundaryQueue.ts` | `BoundaryQueue`: `add` (several rows), `changeText`, `describe`, `setSource`, `move`, `changeType`, `remove`, `restore` |
| `boundaries/boundaryMessages.ts` | Texts of messages and announcements |
| `boundaries/boundarySources.ts` | Joins boundaries with the document list ([R-15](../research.md#r-15-the-name-of-the-source-comes-from-the-document-list)) |
| `boundaries/BoundariesProvider.tsx`, `boundariesContext.ts` | Own the queue of the visit; mounted in `ProjectLayout` |

## API layer

`projectKeys.boundaries(id)` under the project's key; `projectBoundariesQuery(id)`; `boundaryRequests.ts` with one function per change, called only by the
queue. `requests.ts` holds what it shares with `workItemRequests.ts`. `limits.ts` repeats `ProjectBoundaryLimits`; `schemas.ts` gains the text and the description. Deleting a document invalidates the boundaries.

## Behaviour rules

Focus, announcements, repeated clicks, conflicts, lost answers, undo, leaving and the end of a session are as for work items
([feature 005](../../005-work-items-wbs/contracts/frontend.md#behaviour-rules)). In addition:

- **Adding**: Enter stores and opens the next empty input. An empty input closes on Enter, Escape and leaving. Adding to a collapsed group expands it.
- **Pasting**: [R-05](../research.md#r-05-adding-takes-several-texts), [R-11](../research.md#r-11-texts-that-wrap). Above the limit nothing is added: "A project can have at most 500
  boundaries. You can still add 12."
- **Move from the menu**: [R-13](../research.md#r-13-focus-after-a-move-from-the-menu). A drag or keyboard move focuses the handle of the moved boundary and shows no message.
- **Row not stored yet**: only its text can be edited.
- **Open text or details while the row moves**: they stay open with what was typed. Within a group the row keeps its key. In another group React
  creates the row anew, and it continues with the typed text and the version it started from.
- **Pasted list whose answer was lost**: one message below its last row, "These 4 boundaries may not be saved.", with "Retry all 4" and
  "Discard all 4". It stands for the whole list, because the server stores all of it or nothing.
- **Deleted by someone else**: "Save as new boundary" adds the text at the end of the last seen type, with its description and source, each as a change after
  the add.
- **Undo without the source**: "Restored … Its source document no longer exists." A source chosen by the member and refused is not kept as typed text.
- **Source**: links to `/projects/$projectId/documents/$documentId`. The mark is icon and text, not color alone.

## Texts

- Empty overview of documents (FR-015): "Documents hold the background of the project for people and AI. Typical ones are a brief, requirements,
  a glossary and open questions. What the project must respect, assumes or will not do belongs to Boundaries." "Boundaries" is a link.
- Nothing to copy: "All documents are marked as outdated and there are no boundaries."
- Copied: "8 documents, 14 boundaries, 21,480 characters. 1 outdated document was left out." Parts with 0 are left out.
- Seed card and dialog: "… with documents, boundaries, areas and over 100 work items …".

## Test obligations

| File | Covers |
| --- | --- |
| `workItemQueue.test.ts`, `WorkItemsProvider.test.tsx`, `projectWorkItems.test.tsx` | **Unchanged** after the extraction, apart from paths of renamed files |
| `boundaryList.test.ts`, `pastedLines.test.ts`, `boundaryTypes.test.ts`, `boundarySources.test.ts` | Every operation; source known, unknown and not loaded; undo in any order; kinds of line breaks; every list mark, dates and numbers that do not count up; limits; wording of FR-011 |
| `boundaryQueue.test.ts` | Several rows in one add: refused, lost answer, one edited before it is sent; text and description in a row; move during an edit; menu move that fails; source refused; restore without the source |
| `projectBoundaries.test.tsx` (MSW, `test/boundariesServer.ts`) | The flows of FR-018, focus after each operation, both conflicts, documents that cannot be loaded, leave guard, project gone, ended session |
| `projectDocuments.test.tsx` (extended) | Count in the dialog, copying with boundaries only, text of the empty overview |
| `projectSectionMenu.test.tsx`, `breadcrumbs.test.tsx` (extended) | Order of the menu, breadcrumbs |
| `InlineEdit`, `SelectField`, `CopyContextButton`, `DeleteProjectDocumentDialog`, `SeedCard` tests | Their changes |
| `SortableTree.stories.tsx` (browser) | Flat groups by pointer and keyboard; announcements without levels |
