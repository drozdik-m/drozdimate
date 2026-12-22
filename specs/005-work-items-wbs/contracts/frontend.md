# Frontend contract: Work Items

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md) | **Research**: [../research.md](../research.md)

## Route

`/projects/$projectId/work-items` → `ProjectWorkItemsPage`. The loader fetches areas and work items in parallel;
pending text "Loading the work items…". `ProjectLayout` gains "Work items" (lucide `ListTree`) between "Areas" and
"Settings", and wraps its content in `WorkItemsProvider`, keyed by project id.

## Components

Built first, with stories, and reviewed at checkpoint C2 (Principle V).

### `components/ui`

| Component | Stories | Notes |
| --- | --- | --- |
| `SortableTree` (`Root`, `Group`, `Item`, `Handle`) | idle; dragging with level preview; touch, only from the handle; scrolling near the edge; reduced motion; keyboard move over positions and levels; collapsed branch expands; into another group; maximum depth; disabled; empty group | [R-10](../research.md#r-10-sortabletree). No knowledge of work items |
| `InlineEdit` | idle; hover; focus; editing; invalid; not saved; truncated; disabled | [R-13](../research.md#r-13-editing) |
| `Popover` | hover, focus and tap; long scrolling text | Base UI |
| `Tooltip` | hover; focus | Base UI |
| `Menu` | open; disabled item; danger item | Base UI |
| `Toast` (extended) | with action | `ToastMessage` gains `action: { label, onClick }` and `timeout`; undo toasts stay 10 seconds |

### `features/projects/components`

| Component | Stories | Notes |
| --- | --- | --- |
| `WorkItemRow` | leaf; branch; collapsed branch with hidden count; every level; described; saving; not saved; deleted by someone else; maximum depth; long name; narrow; touch; **sample number columns across levels**; **1,000 rows in a `SortableTree`** (measured) | Memoised. Takes a `cells` slot ([R-12](../research.md#r-12-row-layout)) |
| `NewWorkItemRow` | empty; typed; invalid | The input for adding, at any level |
| `WorkItemDescriptionPanel` | empty; filled; over the limit; failed; conflict | `useAppForm` with `TextAreaField` |
| `WorkItemAreaHeading` | expanded; collapsed; no items | Name, count, collapse, "Add work item" |
| `WorkItemUndoMenu` | none (disabled); several deletes; restoring | Lists the visit's deletes, newest first |
| `SessionEndedBanner` | ended; checking; another person signed in | "Sign in" (new tab) and "Continue" ([R-18](../research.md#r-18-end-of-the-session)) |
| `DeleteProjectAreaDialog` (changed) | with items; count loading; count grown | "The 12 work items in it are deleted too." |

`ProjectWorkItemsPage` (no story) wires queries, operations, collapse state and focus. Without areas it shows an
`EmptyState` linking to Areas.

## Logic without rendering

| Module | Content |
| --- | --- |
| `workItems/workItemTree.ts` | Pure operations on the item list and flattening into rows |
| `workItems/deletedWorkItems.ts` | Undo entries: sibling order including items waiting for undo. Rows keep a stable key, so ids need no remapping |
| `workItems/workItemQueue.ts` | Pending operations, sending in order, failures; used by the provider ([R-08](../research.md#r-08-client-queue-and-optimistic-tree)) |
| `workItems/WorkItemsProvider.tsx` | Owns the queue, the unsaved-text state and the undo history of the visit, and activates the session hold. Mounted for the whole project, so running changes and "Undo" survive switching sections |
| `workItems/useCollapsedWorkItems.ts` | Collapsed areas and branches in `localStorage`, per project; works without storage |
| `lib/api/sessionHold.ts` | Holds back the sign-in navigation on 401 while something could be lost; sends nothing until the same person is confirmed ([R-18](../research.md#r-18-end-of-the-session)) |
| `lib/api/idempotency.ts` | Creates keys; repeats a request without an answer or with a 5xx ([R-17](../research.md#r-17-idempotency-keys)) |
| `components/ui/SortableTree/projectDrop.ts` | Level and parent of a drop place |

## API layer

`projectKeys.workItems(id)` under the project's key; `projectWorkItemsQuery(id)`; one mutation function per
endpoint, called only by `WorkItemQueue`, one at a time and in order.
Deleting an area invalidates the work items query. `limits.ts` repeats `WorkItemLimits`.

## Behaviour rules

- **Focus**: as in FR-036.
- **Announcements**: as in FR-037. Toasts announce themselves; "Not saved" uses a live region.
- **Repeated clicks**: a click on "Delete" acts on the item it started on. The pointer must leave the button or 300 ms
  must pass before the row that slid into place accepts a delete. "Duplicate" is disabled for an item until its copy is stored.
- **404 on a text change**: refetch. If the project is still there, the text stays in a row marked "This item was deleted by
  someone else", with "Save as new item" (end of the area's top level; an add, then a description change when there is
  one) and "Discard". If the area is gone too, only "Discard" is offered.
- **404 because the project is gone or access is lost**: feature 003's "This project no longer exists" message.
- **Row not stored yet**: only its name can be edited ([R-08](../research.md#r-08-client-queue-and-optimistic-tree)).
- **409 `WorkItemChanged`**: the text stays, with "Load latest", as in feature 003.
- **No answer or a 5xx**: repeated with the same key, then "Not saved" with frozen content, or reverted ([R-17](../research.md#r-17-idempotency-keys)).
- **Session ended**: [R-18](../research.md#r-18-end-of-the-session).
- **409 on a move**: the tree returns to the stored state, a toast says someone changed it, and the list is refetched.
- **Undo**: one entry can be restored once at a time. A failed one stays in the menu with the reason in a toast.
- **Leaving**: [R-09](../research.md#r-09-leaving-with-changes-on-the-way).

## Test obligations

| File | Covers |
| --- | --- |
| `workItemTree.test.ts`, `deletedWorkItems.test.ts`, `projectDrop.test.ts` | Every operation; undo in any order; nested undo after a new parent id; drop levels and limits |
| `sessionHold.test.ts`, `idempotency.test.ts` | Navigation held and released; nothing sent for another person; same key on repeats; repeat after a 5xx; no repeat after a 4xx |
| `workItemQueue.test.ts` | Lost answers of every operation, text edited after a lost add, pause and continue, another person signed in; order of requests, keys resolved at send time, failure of one among several, versions of consecutive edits |
| `projectWorkItems.test.tsx` (MSW) | The flows of FR-034, unsaved text in every failure of SC-006, both 409 cases, the leave guard, no areas, project gone, a running change while switching sections, an area save during a session hold |
| `InlineEdit`, `Popover`, `Tooltip`, `Menu`, `Toast` tests | Keyboard, focus, labels |
| `SortableTree.stories.tsx` (browser) | Pointer and keyboard moves, announcements, cancel |
| `projectAreas.test.tsx` (extended) | The dialog's count, and a refused delete after the count grew |
| `light.test.ts` (extended) | The new color tokens |
