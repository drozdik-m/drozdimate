# Research: Duplicate a Boundary

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Read from the code of features 005 and 010. No external sources and no new packages were needed.

## R-01 An endpoint of its own

**Decision**: `POST /api/projects/{projectId}/boundaries/{boundaryId}/duplicate` without a body, with an `Idempotency-Key`. It answers 200 with the copy.

- It has the shape of `POST …/work-items/{itemId}/duplicate`.
- The server copies what is stored, so the copy is complete also when another member changed the original a moment ago (spec, edge cases).
- No version is sent. Nothing typed can be overwritten, so there is nothing to conflict with (FR-004).
- `ChangeBoundariesAsync` already brings the repeat after a lost race, the first answer for a repeated key, and `BoundaryListBusy`.

**Alternatives considered**:

- *Add, describe and set the source, as "Save as new boundary" does*: three requests. A failure in between leaves half a copy, against FR-003.
- *More values in `AddProjectBoundariesRequest`*: it adds after the last boundary, and would copy the values the browser knows, which may be old.
- *The restore endpoint*: it takes the right content and place, but it means an undo and also copies what the browser knows.

## R-02 The source of the copy

**Decision**: the handler does not load the documents, and `Project.DuplicateBoundary` does not check the source.

The source of a stored boundary always exists: choosing one is checked, and deleting a document removes it from all boundaries. A document deleted at the
same moment renews the version of the list (`ForgetSource`), and so does a duplicate. One of the two saves loses, starts over with the
current state, and the copy has no source. A test runs this race.

The state of the document does not matter, so the copy of a boundary with an outdated source has the same one.

## R-03 The copy before the server answers

**Decision**: the queue gets the change `duplicate` with the key of the copy. The view inserts the copy after the original. Failed changes of a text or
a description are applied to the view last.

- **Why last**: a failed change of the original stays on screen, but the server does not have it. Applied in order, the copy would first show the typed text
  and then jump to the stored one, while its input is open. A text on its way still counts, because it is stored before the copy (spec, edge cases). When it is
  refused later, the copy changes to the stored text too.
- **Why this is safe**: these changes only replace the content of one boundary. A newer change of the same field replaces the failed one or sends it again
  first, so none can come after it.
- The order of sending does not change; only the calculation in `applyOperations` does.
- The copy has no version until it is stored. A text typed for it waits for the copy and then uses its stored version, as for a new boundary.
- The change concerns both keys, the original and the copy, so later changes of either wait for it.
- The original is marked as `isDuplicating`, which blocks repeated clicks. The copy is `isNew` and `isSaving`, so only its text can be edited.
- After the answer, the stored list first drops a boundary with the id of the copy and then inserts the copy after the original. A list fetched in between
  cannot show it twice.

**Work items**: a copy of an item whose new name failed shows that name until the server answers. This feature does not change it.

## R-04 Opening the text of the copy

**Decision**: as for work items. The queue asks to reveal the copy with the target `text`, the page keeps the key whose text is open, and the row gets
`textOpen`. `InlineEdit` with `editing` focuses the input and selects the text.

Two things differ from work items, because a boundary can change its group while its text is open, which makes its row anew:

- The page adds the copy to `openTexts` when it opens the text. Otherwise `resumeText` would not know that the text was open.
- A row that is made anew with a resumed text starts as open.

The menu of the narrow row already leaves the focus to its actions (`actionsMoveFocus`).

**Alternative considered**: opening the copy through `resumeText` alone, without a new property. It takes the focus only when nothing else has it, and
does not select the text.

## R-05 A copy that fails

**Decision**: `failPlaced` handles `duplicate`:

1. A text of the copy that waits becomes a failed change with the reason "The copy could not be made."
2. An open input of the copy with a changed text becomes the same.
3. The message `"…" was not duplicated` gives the reason: limit, busy, no longer exists, or no clear answer.

The row then shows the text with "Save as new boundary" and "Discard", as for a boundary deleted by someone else. Both come from feature 010, and the new
boundary takes the description and the source of the copy. Steps 1 and 2 run before the list is fetched again. Otherwise the row would say that someone
else deleted the boundary.

The message "Duplicated …" appears at once, before the server answers. Both messages use the key of this change, so the failure replaces it. For work
items both stay visible and contradict each other.

An unknown outcome is repeated with the same key, up to the usual number of times. If there is still no answer, the list is fetched again. A copy that was
stored after all then appears as an ordinary boundary.

## R-06 One more action in the row

**Decision**: "Duplicate" with the icon `Copy` between "Details" and "Delete", in both forms of the row.

- `--boundary-actions-width` grows from three to four buttons. The text gets narrower by 1.75rem with a mouse and 2.75rem on touch.
- The tightest case is a list of 48rem on touch. The text keeps about 18rem there. The stories check that nothing overflows, with a text of 500 characters.
- A phone shows one menu, so its rows keep their width.
- 500 rows get 500 more buttons. The story is measured as in [feature 010, R-12](../010-project-boundaries/research.md#r-12-row-layout). The result is
  below.

**Result (T011)**: SC-003 of feature 010 still passes in the story. Production build of Storybook without its highlight add-on, headless Chromium,
1920 by 1080, 500 rows. Each time ends after the frame that follows the action.

| Action | Median | Worst | Limit |
|---|---|---|---|
| Open the story (5) | 794 ms | 962 ms | 2000 ms |
| Duplicate: the copy is there with its text open (8) | 13 ms | 15 ms | 100 ms |
| Open a text for editing (5) | 8 ms | 17 ms | 100 ms |
| Type a character (12) | 5 ms | 12 ms | 100 ms |
| Collapse or expand a group: its heading answers (8) | 20 ms | 59 ms | 100 ms |
| Open the details (4) | 17 ms | 33 ms | 100 ms |
| Move the pointer during a drag (30) | 7 ms | 14 ms | 100 ms |
| Drop (1) | 33 ms | 33 ms | 100 ms |

**Result (T016)**: production build with the local server and database, headless Chromium, 1920 by 1080, 499 stored boundaries with the data of
SC-003, so there is room for one copy. Measured on 2026-12-27.

| Action | Median | Worst | Limit |
|---|---|---|---|
| Open the section by loading the page (5) | 755 ms | 955 ms | 2000 ms |
| Duplicate: the copy is there with its text open (6) | 44 ms | 66 ms | 100 ms |
| Delete (6) | 34 ms | 43 ms | 100 ms |
| Open a text for editing (5) | 10 ms | 13 ms | 100 ms |
| Type a character (12) | 6 ms | 16 ms | 100 ms |
| Collapse or expand a group: its heading answers (8) | 22 ms | 108 ms | 100 ms |

One collapse took 108 ms. The builds before and after this feature were then measured in turn with 500 boundaries and 24 clicks each: median 56 and
57 ms, worst 236 and 91 ms. The slowest click is the first one after loading, in both builds, so the new button is not the cause.

**Alternative considered**: "Duplicate" in the menu "Move to…". It would save the width, but hide the action and break the likeness to work items.
