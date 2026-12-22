# Feature Specification: Work Items and Work Breakdown Structure

**Feature Branch**: `005-work-items-wbs`

**Created**: 2026-12-22

**Status**: Draft

**Input**: User description: "Implement work items (ProjectWorkItem) and WBS (work breakdown structure). Each project has areas, each area has work items: things that need to get done, later estimated. A work item has a parent area, a name and an optional description. There will be plenty of work items, so the UI must be slim: new project tab "Work items"; items grouped by area under collapsible headings; slim rows with the name visible; reorderable inside the area; delete at once with an offer to revert instead of a confirmation; a longer description edited in a hidden place opened on demand (not a dialog), with a small (i) icon showing it in a popover when present; rows built from same-width columns so later estimation numbers line up; one-click duplicate without confirmation; fast adding; the name is a label that turns into a seamless text input on click. All operations must be effortless, but misclicks happen and the user must not lose hard work. No data migrations, no production data exists. Tree: work items can be added under other work items. They split into branches and leaves; later only leaves are estimated and branches are sums of their children. Items can be reordered and moved into other branches; each item knows its parent; the tree is a list where each depth adds a left margin (tree lines or arrows welcome) and has its own color mark fitting neo-brutalism; branches are subtly distinguished from leaves, for example by a background tint."

## Clarifications

### Session 2026-12-22

- Q: How long can a deleted work item be restored? → A: The whole visit. A message offers "Undo"
  right away, and an "Undo" control in the section keeps the visit's deletes restorable until the
  page is reloaded or the project is left.
- Q: Can an item move to another area? → A: Yes, with its subtree, to any area of the same project.
- Q: What happens when an area with work items is deleted? → A: The existing confirmation states how
  many items will be deleted too. Confirming deletes them with the area, without undo.
- Q: The server stores a change, but its answer is lost. How is a second copy prevented on retry? → A:
  Every change carries an idempotency key. Repeating a change with the same key has no further effect
  and returns the first answer. The mechanism is reusable by later features.
- Q: The session ends while a member works in the section. What happens? → A: The page stays, says so
  and offers sign-in in a new tab. Typed text and the undo list are kept.
- Q: What does Escape do in a new item's input that contains text? → A: It discards the text, as Escape
  does while renaming.

## Terms Used in This Spec

- **Project**, **member**: as defined in feature 003. **Area**: as defined in feature 004.
- **Work item** (shortened to **item**): a piece of work that needs to get done. It belongs to one
  area and has a name and an optional description.
- **Tree**: the items of one area. An item sits either at the top level of its area or under one
  parent item. Items with the same parent are **siblings** and have an order.
- **Branch**: an item that has at least one child. **Leaf**: an item with no children. This follows
  from the tree; nobody sets it. Later, leaves are estimated and branches show sums.
- **Subtree**: an item with everything below it.
- **Level**: the depth of an item. Top-level items are level 1.
- **Work items section**: the new "Work items" section of the project detail page.
- **Visit**: the time from opening a project until the member reloads the page or leaves the project.
  Switching between sections of the same project does not end it.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who break its work down before
estimating it. They enter tens to hundreds of items, often in one sitting.

### User Story 1 - List work quickly (Priority: P1)

A member opens "Work items" and sees every area of the project as a heading. They choose "Add work
item" under an area, type a name and press Enter; the item is stored and the next empty input is
ready. They fix a typo by clicking the name and typing.

**Why this priority**: Entering and renaming items is the core of the feature. With it alone, a
member already has a usable list of work per area.

**Independent Test**: In a project with areas, add ten items to one area using only the keyboard
after the first click, rename one, reload, and see all ten in the order they were entered.

**Acceptance Scenarios**:

1. **Given** a project with areas, **When** a member opens the section, **Then** every area appears
   as a heading in the project's area order, with its number of items on all levels, its items below
   and an "Add work item" action. An area without items says so.
2. **Given** a project without areas, **When** a member opens the section, **Then** it explains that
   work items belong to areas and links to the Areas section.
3. **Given** an area, **When** the member chooses "Add work item", **Then** an empty name input
   appears after the area's last top-level item, with focus. A collapsed area expands first.
4. **Given** the empty input, **When** the member types a name and presses Enter, **Then** the item
   is stored and a new empty input opens right after it with focus, without waiting for the store
   to finish.
5. **Given** an empty new input, **When** the member presses Enter or Escape or moves focus away,
   **Then** the input disappears and nothing is stored.
6. **Given** a new input with text, **When** focus moves away, **Then** the item is stored. **When** the
   member presses Escape, **Then** the text is discarded and the input disappears.
7. **Given** an item, **When** the member clicks its name, or focuses it and presses Enter, **Then**
   the name becomes a text input in the same place, with the same text size and no movement of the
   row or its neighbors.
8. **Given** a name being edited, **When** the member presses Enter or moves focus away, **Then**
   the new name is stored. **When** they press Escape, **Then** the previous name returns.
9. **Given** an existing name cleared to empty, **When** the member confirms it, **Then** nothing is
   stored, the previous name returns and a message says a name is required.
10. **Given** a name that fails to store, **When** the failure is reported, **Then** the typed text
    stays in the row, marked as not saved, with a retry.
11. **Given** an area heading, **When** the member collapses it, **Then** its items are hidden, the
    heading and the number of items stay visible, and the area is still collapsed after a reload.

---

### User Story 2 - Break work down into a tree (Priority: P1)

A member adds items under an existing item. The parent becomes a branch, and its children appear
below it, indented by their level.

**Why this priority**: Without nesting this is a flat list, not a work breakdown structure. Later
estimation depends on branches and leaves.

**Independent Test**: Add an item, add two children under it and one child under the first of
them. Reload and see three levels, each indented further, and branches tinted.

**Acceptance Scenarios**:

1. **Given** an item, **When** the member chooses "Add child" on its row, **Then** an empty name
   input opens after its last child, one level deeper, and works as in User Story 1; Enter continues
   with the next sibling. A collapsed branch expands first.
2. **Given** a leaf, **When** its first child is stored, **Then** it is shown as a branch.
3. **Given** a branch, **When** its last child is deleted or moved away, **Then** it is shown as a
   leaf again and keeps its name and description.
4. **Given** items on several levels, **When** the list is shown, **Then** each level is indented
   further than its parent, and connecting lines show which parent a child belongs to.
5. **Given** branches and leaves, **When** the list is shown, **Then** branches have a different
   background tint and an expand/collapse control, which leaves do not have.
6. **Given** a branch, **When** the member collapses it, **Then** its subtree is hidden and the row
   shows how many items are hidden, counting all levels below it.
7. **Given** an item at the deepest allowed level, **When** its row is shown, **Then** "Add child"
   is unavailable and says why.

---

### User Story 3 - Delete without fear (Priority: P1)

A member deletes an item with one click. It disappears at once, and a message offers "Undo". Undo
brings back the item, everything under it, and its place in the tree.

**Why this priority**: Rows are slim and buttons sit close together, so misclicks will happen. One
click can remove a whole branch, so the way back must ship together with the delete.

**Independent Test**: Delete a branch with several levels and descriptions, choose "Undo", reload,
and see the identical subtree in its original place.

**Acceptance Scenarios**:

1. **Given** a leaf, **When** the member deletes it, **Then** it disappears without a confirmation
   and a message names it and offers "Undo".
2. **Given** a branch, **When** the member deletes it, **Then** its whole subtree disappears and the
   message also says how many items were deleted ("Deleted "Login" and 7 items under it").
3. **Given** a deleted item, **When** the member chooses "Undo", **Then** the whole subtree returns
   with its names, descriptions, structure and order, under its original parent and at its original
   position among the siblings that still exist.
4. **Given** several deletes in a row, **When** the member undoes one of them, **Then** only that one
   is restored, and the others can still be undone.
5. **Given** a deleted item whose original parent item no longer exists or can no longer hold it,
   **When** the member chooses "Undo", **Then** it returns at the end of its area's top level and a
   message says so.
6. **Given** a row deleted by keyboard, **When** it disappears, **Then** focus moves to the next row,
   else the previous row, else the area's "Add work item" action, and "Undo" is reachable by
   keyboard.
7. **Given** a delete whose message has disappeared, **When** the member opens the section's "Undo"
   control during the same visit, **Then** the delete is listed with the item's name and can be
   restored.
8. **Given** a delete or an undo that fails, **When** the failure is reported, **Then** the list
   shows the stored state and the member can try again.

---

### User Story 4 - Rearrange the tree (Priority: P2)

A member drags an item by its handle to another place: between its siblings, under another item, or
out to a higher level, or into another area. Its subtree travels with it. The same is possible with the keyboard alone.

**Why this priority**: A breakdown is rarely right the first time, but it can be entered correctly
without moving anything.

**Independent Test**: Move an item up among its siblings, then into another branch, then back to
the top level, then into another area, once by mouse and once by keyboard. Reload after each move and see it persisted.

**Acceptance Scenarios**:

1. **Given** an item, **When** the member drags it by its handle, **Then** a placeholder shows both
   the position and the level where it would land; dragging sideways changes the level among those
   possible at that position (FR-021).
2. **Given** a dragged branch, **When** it is dropped, **Then** its whole subtree moves with it and
   keeps its structure.
3. **Given** a drag, **When** the member drops outside the list or presses Escape, **Then** nothing
   changes.
4. **Given** a dragged item, **When** the pointer is over its own subtree, or over a place where the
   subtree would exceed the deepest level, **Then** that place is not offered.
5. **Given** a drag resting on a collapsed branch, **When** 0.6 seconds pass, **Then** the branch
   expands.
6. **Given** a keyboard user on a handle, **When** they pick the item up, **Then** they can move it
   up and down, one level in and out, drop it or cancel, and each step announces the item's
   position, level, parent and area.
7. **Given** a completed move, **When** it is stored, **Then** no message appears; the item in its new
   place is the confirmation.
8. **Given** an item dragged into another area, **When** it is dropped, **Then** it and its subtree
   belong to that area, and the item counts of both headings update.
9. **Given** a move that fails, **When** the failure is reported, **Then** the tree returns to the
   stored state.

---

### User Story 5 - Describe an item (Priority: P2)

A member opens the description of an item. A text field unfolds directly below the row. Afterwards
the row shows a small (i) icon, and pointing at it shows the text.

**Why this priority**: Most items need only a name, but unclear ones need an explanation to be
estimated well.

**Independent Test**: Open an item's description, type two paragraphs, close it, reload, and read
the text through the (i) icon without opening the editor.

**Acceptance Scenarios**:

1. **Given** an item, **When** the member chooses "Description" on its row, **Then** a multi-line
   field unfolds below the row, inside the list and not in a dialog, with focus.
2. **Given** an open description, **When** the member moves focus away or closes it, **Then** the
   text is stored. Escape closes the field and also stores the text.
3. **Given** an item with a description, **When** its row is shown, **Then** it has an (i) icon;
   without a description there is no icon and its space stays reserved.
4. **Given** the (i) icon, **When** the member points at it, focuses it or taps it, **Then** a
   popover shows the description with its line breaks; long text scrolls inside the popover.
5. **Given** a description that fails to store or is over the limit, **When** this is reported,
   **Then** the field stays open with the typed text and a retry.

---

### User Story 6 - Duplicate an item (Priority: P3)

A member duplicates an item with one click, then adjusts the copy's name.

**Why this priority**: A time saver for repetitive work; everything it does can be done by hand.

**Independent Test**: Duplicate a branch with two levels and descriptions and see an independent
copy directly below the original.

**Acceptance Scenarios**:

1. **Given** an item, **When** the member chooses "Duplicate", **Then** a copy with the same name and
   description appears directly after the original's subtree as its next sibling, without a
   confirmation, with its name open for editing and selected.
2. **Given** a branch, **When** it is duplicated, **Then** its whole subtree is copied.
3. **Given** a copy, **When** it is changed or deleted, **Then** the original is not affected.
4. **Given** a duplicate that would exceed the item limit, **When** the member requests it, **Then**
   nothing is copied and the message says why.

---

### Edge Cases

- **Very long names**: a name that does not fit is cut off with an ellipsis so the row keeps its
  height; the full name is available on hover, on focus and while editing.
- **Same names**: items may share a name, also as siblings.
- **Line breaks pasted into a name**: they become spaces.
- **Fast entry on a slow connection**: items added in quick succession are stored in the order they
  were entered. One that fails stays in the list with its text, marked as not saved, with "Retry" and
  "Discard". The others are not affected.
- **Item not stored yet**: until a new item or a copy is stored, its name can be edited, and the change is
  stored right after the item. All other actions, including "Add child", are unavailable, so no item can end
  up under a parent that was never stored.
- **Name over the limit**: the input accepts the text and says how much is too long. Nothing is stored or
  cut off; the text stays until the member shortens or discards it.
- **Answer lost**: when a change was sent and no answer came, or only a server error, nobody knows whether it
  was stored. It is repeated with the same idempotency key (FR-038). It takes effect once, and a delete can still be undone.
- **Session ended**: see FR-039.
- **Repeated clicks**: clicking "Delete" repeatedly deletes one item, not the row that slides into
  its place. Clicking "Duplicate" repeatedly while the first copy is being made creates one copy.
- **Item deleted by another member while its name or description is being edited**: the typed text
  stays visible with the note "This item was deleted by someone else" and can be saved as a new item at
  the end of the area's top level, or discarded. The new item takes the typed text and, for the part not
  being edited, the last name or description the member saw. If the area is gone too, the text stays for
  copying until it is discarded.
- **Item changed by another member**: a name or description change based on an outdated view is
  refused, the typed text stays, and the member can load the latest version.
- **List refreshed while working**: other members' changes never close an open input, replace typed text or
  interrupt a drag. During a drag they appear after it ends.
- **Many members changing the tree at the same moment**: the system repeats the change by itself. If it
  still cannot be stored, nothing is changed, a message asks to try again, and typed text stays with a
  retry.
- **Tree changed by another member**: a move whose item or target no longer exists, or that would
  create a cycle, is refused and the current tree is shown.
- **Undo at the item limit**: when restoring would exceed the limit, it is refused with the reason
  and stays available for the rest of the visit (FR-026).
- **Area deleted**: deleting an area that has items is covered by FR-030; undo of an item whose
  area is gone is refused with the reason, and its entry in the "Undo" control stays listed as unavailable.
- **Project deleted or access lost**: feature 003's "This project no longer exists" message.
- **Non-member access**: answered as "not found".
- **Special characters**: any Unicode text is accepted, shown as text and never executed.
- **Leaving the section**: running stores get up to 2 seconds to finish. If text is then still not stored,
  the member is warned as in feature 003. Closing the browser tab warns at once.

## Requirements *(mandatory)*

### Functional Requirements

**Work items and the tree**

- **FR-001**: The system MUST store work items. Each belongs to exactly one area and holds a name, a
  description, an optional parent item and a position among its siblings.
- **FR-002**: A name MUST be 1 to 200 characters after trimming, on a single line. Names need not be
  unique.
- **FR-003**: A description MUST be optional plain text of at most 5,000 characters, with line breaks
  kept.
- **FR-004**: A parent MUST be an item of the same area. An item MUST NOT be its own ancestor.
- **FR-005**: The tree MUST allow at most 8 levels. A project MUST have at most 1,000 items. An add,
  duplicate or undo beyond a limit MUST change nothing and MUST name the limit in its message.
- **FR-006**: Siblings MUST have a single, gap-free order.
- **FR-007**: Whether an item is a branch or a leaf MUST follow from whether it has children, and
  MUST be available to clients reading the items and to later estimation features.
- **FR-008**: Only members of the project MAY see or change its items, under the same access and
  forgery-protection rules as areas (feature 004, FR-008).

**Section and rows**

- **FR-009**: The project detail page MUST gain a "Work items" section between "Areas" and
  "Settings", with its own address.
- **FR-010**: The section MUST group items by area, in area order. Each area MUST have a collapsible
  heading with its name and number of items, and an "Add work item" action. Branches MUST be
  collapsible too. Areas and branches MUST be expanded until the member collapses them. The collapsed
  state MUST be remembered per project on the member's device. Counts include items on all levels.
- **FR-011**: With a mouse or trackpad, a row MUST take at most 36 points of height at the
  default text size. On touch input, row controls MUST be at least 44 by 44 points.
- **FR-012**: A row MUST hold a drag handle, the expand/collapse control (branches), the name, the
  (i) icon (when described), and the actions "Add child", "Description", "Duplicate" and "Delete".
  Actions MAY be visually quiet until the row is hovered or focused, but MUST stay reachable by
  keyboard and touch, and MUST have accessible labels that name the item.
- **FR-013**: Rows MUST use one column grid shared by all levels and all areas. Indentation MUST
  shorten only the name column, so columns to the right of the name line up on every row. The row
  MUST accept additional equal-width number columns later without a change to its structure. No empty
  number columns are shown in this feature; how they behave on small screens is decided with estimation.
  At 360 points, the name MUST keep at least 80 points of width on level 8.
- **FR-014**: Each level MUST be indented, with lines connecting children to parents. A color mark per level
  was built and removed at the component review (2026-12-22); it may return later.
  Branches MUST have a subtle background tint on which text keeps a contrast of at least 4.5:1. Without
  color, the indentation and lines show the level and the expand/collapse control shows a branch.
  Assistive technology MUST get both as text.
- **FR-015**: The section MUST show loading and error states, with a retry on error.

**Adding and editing**

- **FR-016**: Adding MUST work as in User Story 1 (scenarios 3 to 6) and User Story 2 (scenario 1).
  Consecutive items MUST be addable with the keyboard alone, without waiting for the previous one to
  be stored.
- **FR-017**: A name MUST be shown as a label that turns into a text input in place on click or
  Enter, without moving the layout. Enter or loss of focus stores it; Escape restores the previous
  name. In a new item's input, Escape discards the text. The in-place input MUST be a reusable
  component, so later estimation numbers can use it.
- **FR-018**: The description MUST be edited in a field that unfolds below the row on demand, never in
  a dialog. Closing it by any means, including Escape, MUST store the text; when that is not possible
  (over the limit, failed), the field MUST stay open. This differs from names on purpose: a description
  can hold paragraphs of work, a name is retyped in seconds.
- **FR-019**: An item with a description MUST show an (i) icon that opens the text in a popover on
  hover, focus and tap.
- **FR-020**: "Duplicate" MUST copy the item with its subtree and descriptions as the next sibling, in
  one step (all or nothing) and without a confirmation.

**Moving**

- **FR-021**: An item MUST be movable with its subtree to any position among its siblings, under any
  other item, or to the top level, within the rules of FR-004 and FR-005. At a drop position, the possible
  levels run from the level of the row below (level 1 when none follows in the area) to one deeper than the
  row above. The first position in an area allows level 1 only.
- **FR-022**: An item MUST also be movable with its subtree into any other area of the same project, to
  any position FR-004 and FR-005 allow, including an area without items. Dropping on the heading of a
  collapsed area MUST place it at the end of that area's top level. The whole subtree then belongs to
  the new area. By keyboard, a collapsed branch or area counts as one step; moving an item into it places
  the item at its end. A collapsed branch or area that received an item MUST expand after the drop.
- **FR-023**: Moving MUST work by mouse, touch and keyboard, as in User Story 4. A touch MUST drag only when
  it starts on the handle; anywhere else it scrolls. The list MUST scroll
  when dragging near its edge, and MUST respect the reduced-motion setting.
- **FR-024**: A move MUST be stored at once. A successful move MUST NOT show a message. Unlike in
  the Areas section, further changes MUST be possible while earlier ones are being stored; they are
  stored in the order they were made.

**Protecting the member's work**

- **FR-025**: Deleting an item MUST remove it with its subtree at once, without a confirmation, and
  MUST offer "Undo", which restores the subtree as in User Story 3.
- **FR-026**: Every delete MUST stay undoable until the member reloads or leaves the project. "Undo"
  MUST be offered in a message right after the delete and, once the message is gone, by an "Undo"
  control in the section that lists the member's deletes of this visit, newest first, each
  restorable on its own. After that the delete is final. Deletes by other members are not listed. Undo
  messages MUST stay for 10 seconds, and longer while pointed at or focused. "Undo" MUST be possible
  while the delete is still being stored. Restored items are new items with new identifiers; restoring
  follows the same limits and access rules as adding.
- **FR-027**: Typed text MUST never be lost silently: a failed or refused store keeps the text in
  place and offers a retry, and leaving the page with text not stored asks first.
- **FR-028**: A name or description change based on an outdated view of that item MUST be refused, as
  for areas (feature 004, FR-027). Changes to different items MUST NOT conflict with each other, and
  a member's own rapid changes MUST NOT conflict among themselves.
- **FR-029**: A move MUST be refused when its item, target parent or target neighbor is gone or it
  would break FR-004 or FR-005; the current tree is then shown.
- **FR-030**: Deleting an area MUST delete its items. When the area has items, the confirmation dialog
  of feature 004 MUST state how many will be deleted with it and that this cannot be undone. If the
  number has grown since the dialog opened, the delete MUST be refused and the new number shown.
- **FR-031**: Deleting a project MUST delete its items.
- **FR-038**: Every change of an item MUST carry an idempotency key, created once per action of the member
  and reused when that action is repeated. A repeat with the same key and content MUST have no further
  effect and MUST return the first answer. The same key with different content MUST be refused. Keys
  MUST belong to one person and work for at least 24 hours. The mechanism MUST NOT depend on work items.
- **FR-039**: When the session has ended while text is not stored, a change is on its way or deletes can be
  undone, the page MUST stay, say that the session has ended, and offer sign-in in a new tab. After
  the same person has signed in, waiting changes MUST be stored without retyping. If a different person
  signed in, nothing MUST be sent or loaded in their name, the page and its text MUST stay, and the page MUST
  say so. This holds in every section of the project while there is something to lose. With nothing to lose, sign-in starts as in
  feature 002.

**Focus and announcements**

- **FR-036**: Focus MUST move as follows. After a delete: User Story 3, scenario 6. After an undo: the
  restored row, expanding collapsed branches and areas above it. After a move: the handle of the
  moved item. After a duplicate: the name of the copy, selected. After discarding a new item: as after a
  delete. After closing a description: the row's "Description" action, unless the member moved focus
  elsewhere.
- **FR-037**: Assistive technology MUST announce deletes, undos, duplicates, failures and refusals, and the
  end of the session, besides the steps of a move. Successful saves of a name or description are not
  announced, because they would interrupt fast entry.

**Test coverage**

- **FR-032**: The rules of FR-001 to FR-007, FR-020 to FR-022, FR-025 and FR-028 to FR-031 MUST have unit tests, including
  limits, cycles, order after every operation, and restoring in each fallback case.
- **FR-033**: Every item data endpoint MUST have integration tests for success, edge cases, failures
  and access, as in feature 004 (FR-031), including a repeat with the same idempotency key and the same key
  with different content.
- **FR-034**: The frontend MUST have automated tests for rapid adding, in-place editing, the
  description field and popover, duplicate, delete with undo, moving by keyboard, collapsing, focus
  after each operation, failed stores keeping the text, a lost answer, and the end of the session.
- **FR-035**: New reusable components MUST have workshop stories covering their states. The row's
  stories MUST include one with sample number columns across several levels, proving FR-013.

### Key Entities

- **Project area** (existing, feature 004): gains the tree of its work items.
- **Work item**: identifier, name, description, area, optional parent item, position among its
  siblings, and a version marker that detects outdated edits. Branch or leaf is derived. Later
  features attach estimates to leaves and sums to branches.
- **Deleted subtree**: what is needed to restore a deleted item: its subtree, original parent and
  position.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member enters 20 prepared item names into one area in under 2 minutes, without using
  the mouse after the first click.
- **SC-002**: Renaming an item takes one click, typing and Enter. Deleting, duplicating and undoing
  take one click each on wide screens. Where a phone gathers row actions in a menu, deleting and
  duplicating take two taps.
- **SC-003**: On a 1920 by 1080 point screen, with a maximized browser at 100 % zoom and one long expanded
  area scrolled into view, at least 20 rows are visible at once.
- **SC-004**: With 1,000 items in a project, the section is usable within 2 seconds of opening, and
  typing, collapsing and dragging respond within 0.1 second. Measured on the developer's desktop with
  a production build and a local server, with the items spread over 6 areas and 4 levels, all expanded.
- **SC-005**: In 100 % of tested cases, undoing a delete restores the subtree with identical names,
  descriptions, structure and order.
- **SC-006**: In every tested failure (lost connection, refused change, item deleted by someone
  else), the text the member typed is still on the screen.
- **SC-007**: Sample number columns line up exactly across all levels and areas.
- **SC-008**: Every operation can be completed with the keyboard alone and at phone width (about 360
  points), with no horizontal page overflow.
- **SC-009**: In 100 % of tested cases a non-member cannot see or change a project's items.
- **SC-010**: In 100 % of tested cases, repeating a change whose answer was lost leaves exactly one result.

## Assumptions

- **No estimation yet**: numbers, sums and calculations come in a later feature. This feature only
  prepares the row for them. What happens to the estimate of a leaf that becomes a branch is decided
  there.
- **Delete without a dialog**: the constitution asks for a confirmation on destructive or
  irreversible actions. Deleting an item is reversible through undo, so undo replaces the dialog, as
  the user asked.
- **No undo for moves**: a move loses no content, and reordering makes many moves in a row, so a message
  after each one gets in the way. A wrong drop is repaired by moving the item back.
- **Collapsible branches**: only collapsible areas were requested; branches get the same control
  because large trees are hard to scan without it.
- **Automatic saving**: names and descriptions save on Enter or loss of focus, unlike the Areas
  section with its "Save" button, because the user asked for effortless editing.
- **Limits**: 200 characters per name, 5,000 per description, 8 levels and 1,000 items per project are
  chosen defaults that are easy to change.
- **Small screens**: on a phone, indentation per level is smaller and row actions may be gathered in a
  menu, so the name keeps most of the width.
- **No data migrations**: no production data exists. New tables are added to the database project and
  published by the developer, per the constitution. Local projects created before this feature must be
  deleted; opening their Work items section is not supported.
- **Kept answers**: to answer repeats, the system keeps the answers of recent changes for about a day. They
  can contain names and descriptions of items or projects deleted in the meantime. No one but the person
  who made the change can get them, and only while they are a member of the project.
- **Changes to feature 004**: this spec replaces parts of it. Its delete confirmation (FR-016) also states
  the number of items; its delete is also refused when that number has grown (FR-027); an ended session
  keeps the page while deleted items can be undone (its edge case "session expired").
- **Dependencies**: areas and the flat drag-and-drop list (feature 004), which excluded nested lists;
  the unsaved-changes and conflict handling (feature 003); the design system (feature 001).
- **Out of scope**: search and filtering, selecting several items at once, import and export, item
  numbering ("1.2.3"), assignees and statuses.
