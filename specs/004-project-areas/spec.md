# Feature Specification: Project Areas

**Feature Branch**: `004-project-areas`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Each project should be split into areas - ProjectArea entity. Areas are big chunks that differ in speciality. One template we will use will have areas: Analysis, Design, Implementation, Project management, Delivery, Others. Each area will have: Name; Description - few sentences max; TargetWorkloadShare - percentage on how much calculators will recommend to allocate MDs to the area (later releases) - must add up to 100 % total. Single area will have 100 % percent - not really sure how to process this on the UI when percentages need to be updated; Some sort of order index. Areas will be super important later on. Each area will get its own requirements, boundaries, WBS trees, estimations etc. Each project will start with zero areas. The user will be able to add more or delete them or change them in a new project tab. When there are no areas, provide user with templates - just UI hardcoded functionality, we dont want customizable templates now. One template is above, call it "Full Software Development". Another template will be "Only Implementation" and it will have: Implementation, Others. The list of areas needs to be able to support reordering. Each area item will have a handle and support drag&drop. This feature will be used further. I would like to be able to edit all areas directly in the list. No detail page. Just row-per-area while being able to edit it all in single list page. Each row will have the drag&drop handle, inputs, buttons (save/delete etc.)."

## Clarifications

### Session 2026-12-21

- Q: Each row saves on its own, so changing one share briefly moves the total away from 100 %. How
  strict is the 100 % rule? → A: Warn, do not block. Rows save one by one whatever the total; the
  Areas section always shows the total and a clear "not 100 %" warning. Later calculators will refuse
  to run until the total is 100 %.
- Q: Which shares do the templates use? → A: The proposed split, with "Others" at 0 %. Full Software
  Development: Analysis 15, Design 10, Implementation 55, Project management 10, Delivery 10,
  Others 0. Only Implementation: Implementation 100, Others 0. The 10 points freed from "Others" in
  the full template go to Implementation (55 %), so it still totals 100 % (confirmed by the user).
- Q: While a member balances shares, several rows may hold unsaved numbers. What does the total
  show? → A: The stored total, plus a preview of the total including unsaved values ("With unsaved
  changes: 100 %") whenever they differ. The warning follows the stored total.
- Q: A member has unsaved edits in a row whose area another member deletes. What happens to the
  typed values? → A: The row stays with the typed values and becomes an unsaved new row, with the
  note "This area was deleted by someone else". The member can save it as a new area or discard it.

## Terms Used in This Spec

- **Project**: as defined in feature 003. Areas belong to exactly one project.
- **Area**: a large part of a project's work that needs a distinct speciality (analysis, design,
  implementation, ...). Later features attach requirements, boundaries, work-breakdown trees and
  estimates to an area.
- **Target workload share** (shortened to **share**): the percentage of the project's total effort,
  in man-days, that later estimation calculators will recommend for an area. This feature only
  stores and edits it; no calculator uses it yet.
- **Share total**: the sum of the shares of all areas of a project. The intended value is 100 %.
- **Template**: a fixed, built-in set of areas (names, descriptions, shares and order) that the user
  can apply to a project with no areas. Templates are not stored or editable.
- **Areas list**: the "Areas" section of the project detail page. Every area is one row, edited in
  place.
- **Drag handle**: the grip control at the start of a row that the user drags to move the row.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project (feature 003) who want to split the
project into areas before estimating it.

### User Story 1 - Start from a template (Priority: P1)

A member opens a new project and selects the "Areas" section. The project has no areas yet, so the
section explains what areas are and offers two templates: "Full Software Development" and "Only
Implementation", each showing the areas it will create. The member picks one, and its areas appear
in the list, in the template's order and with its shares, totalling 100 %.

**Why this priority**: Most projects follow one of the two common shapes. A template sets up a
usable split in one action, and it is the fastest way to get areas at all.

**Independent Test**: Open a project with no areas, apply "Full Software Development", reload, and
see the six areas in order with a share total of 100 %. Repeat on another project with "Only
Implementation" and see its two areas.

**Acceptance Scenarios**:

1. **Given** a project with no areas, **When** a member opens the Areas section, **Then** they see a
   short explanation of areas, the two templates with the names of the areas each contains, and an
   option to add a single area by hand.
2. **Given** the empty Areas section, **When** the member applies "Full Software Development",
   **Then** the project gets the areas Analysis, Design, Implementation, Project management,
   Delivery and Others, in that order, with the template's descriptions and shares, and the list
   shows them.
3. **Given** the empty Areas section, **When** the member applies "Only Implementation", **Then** the
   project gets the areas Implementation and Others, in that order, with the template's
   descriptions and shares.
4. **Given** a project that has at least one area, **When** a member opens the Areas section,
   **Then** templates are not offered.
5. **Given** a template being applied, **When** the action is in progress, **Then** the template
   choices are disabled and the action happens once even if clicked repeatedly.
6. **Given** a template that fails to apply (server error, lost connection), **When** the failure is
   reported, **Then** the project still has no areas and the member can retry.

---

### User Story 2 - Edit areas in place (Priority: P1)

The Areas section lists every area as a row. Each row holds a drag handle, a name field, a short
description field, a share field in percent, and "Save" and "Delete" actions. The member changes
any field of a row and saves that row. They can also add a new row with "Add area" and delete rows.
The section shows the share total so the member can bring it to 100 %. There is no separate page
per area.

**Why this priority**: Templates rarely fit exactly. Renaming, describing and weighting areas is the
core of the feature, and areas created by hand need the same editing.

**Independent Test**: With areas from a template, rename "Others" to "Support", change two shares
so the total stays 100 %, save each row, reload and see the changes. Add an area, save it, delete
another, and check the total and the order.

**Acceptance Scenarios**:

1. **Given** a project with areas, **When** a member opens the Areas section, **Then** each area is
   shown as one row in its stored order, with editable name, description and share, and the share
   total is shown for the whole list.
2. **Given** a row, **When** the member changes its name, description or share, **Then** the row
   shows an "Unsaved changes" label (text, not color alone) and its "Save" action becomes available;
   other rows are not affected.
3. **Given** a changed row, **When** the member saves it, **Then** the changes are stored, the row is
   no longer marked as changed, the share total updates, a short "Area saved" message appears, and
   focus stays on the row's "Save" action.
4. **Given** a row, **When** the member enters an empty or whitespace-only name, a name or
   description over the limit, a name already used by another area of the project (ignoring letter
   case and character width), or a share outside 0 to 100 or not a whole number, **Then** the row is not saved and the
   field says why.
5. **Given** the list, **When** the member chooses "Add area", **Then** a new empty row appears at
   the end with focus in its name field. It is stored only when the member saves it; until then it
   can be discarded without confirmation. Several unsaved new rows may exist at once.
6. **Given** a project with no saved areas and no other unsaved new row, **When** the member adds an
   area by hand, **Then** its share is pre-filled with 100 %.
7. **Given** a project that already has saved areas or another unsaved new row, **When** the member
   adds a new area, **Then** its share is pre-filled with 0 %, so the total does not change until the
   member redistributes.
8. **Given** a saved row, **When** the member chooses "Delete" and confirms, **Then** the area is
   removed, the remaining areas keep their relative order, and the share total updates. Cancelling
   the confirmation changes nothing. When the row has unsaved changes, the dialog says they will be
   lost too.
9. **Given** the last area of a project is deleted, **When** the list becomes empty, **Then** the
   templates are offered again (User Story 1).
10. **Given** unsaved changes in one or more rows, **When** the member switches to another section,
    leaves the project or closes the browser tab, **Then** they are warned as in feature 003 and can
    stay or leave and discard the changes.
11. **Given** a row save that fails, **When** the failure is reported, **Then** the typed values stay
    in the row and the member can retry.
12. **Given** a share total other than 100 %, **When** the list is shown, **Then** a warning next to
    the total states that the shares add up to the shown value instead of 100 % and by how much
    they differ; rows can still be saved.
13. **Given** a share total of exactly 100 %, **When** the list is shown, **Then** the total is
    marked as complete and no warning is shown.
14. **Given** rows with unsaved share changes, **When** the list is shown, **Then** next to the stored
    total the section shows the total including the unsaved values ("With unsaved changes: 100 %");
    the warning still follows the stored total.
15. **Given** focus in a row's name or share field, **When** the member presses Enter, **Then** that
    row is saved if it has changes and focus stays in the field. In the description field Enter starts a
    new line.
16. **Given** a row the member deletes or discards, **When** it leaves the list, **Then** focus moves
    to the next row's drag handle, to the previous row's when it was the last row, or to the
    section heading when the list is empty.

---

### User Story 3 - Reorder areas by drag and drop (Priority: P2)

Each row starts with a drag handle. The member drags a row by its handle to a new position and
drops it there. The new order is stored at once and kept everywhere areas are shown. Keyboard users
can do the same through the handle without a mouse.

**Why this priority**: Order matters for reading the project and for later features (estimates and
work breakdown follow the area order), but areas are useful before they are reordered.

**Independent Test**: With six areas, drag "Project management" to the top, reload and see it first.
Move "Delivery" one place up using only the keyboard, reload and see the new order.

**Acceptance Scenarios**:

1. **Given** a list with several saved areas, **When** the member drags a row by its handle and
   drops it at another position, **Then** the row moves there, the other rows close the gap, the
   new order is stored without a separate save action, and focus stays on the moved row's handle.
2. **Given** a row being dragged, **When** it moves over the list, **Then** an outlined placeholder the
   size of the row shows where it will land, and the list scrolls when the row is dragged near its
   top or bottom edge.
3. **Given** a drag in progress, **When** the member drops the row outside the list or presses
   Escape, **Then** the order is unchanged.
4. **Given** a keyboard user, **When** they focus a row's handle, **Then** they can pick the row up,
   move it up or down one position at a time, drop it, or cancel, and each step is announced to
   assistive technology: picking up names the area and its position ("Picked up Delivery, position 5
   of 6"), each move gives the new position, the drop gives the final position, and a cancel says
   the area stayed where it was.
5. **Given** a touch screen, **When** the member presses and drags a handle, **Then** the row moves
   as with a mouse, and scrolling the page by swiping outside the handles still works.
6. **Given** a row with unsaved changes, **When** the member moves it or another row, **Then** the
   unsaved values stay in the row and remain unsaved.
7. **Given** a reorder that fails to save, **When** the failure is reported, **Then** the list
   returns to the last stored order and the member can try again.
8. **Given** a new row that has not been saved yet, **When** the list is shown, **Then** its handle
   is disabled until the row is saved.
9. **Given** a move or a delete being stored, **When** the member tries to start another drag,
   **Then** dragging is unavailable until it finishes. Saving a row does not block dragging.
10. **Given** a list of saved areas, **When** an area is moved to the first or the last position,
    **Then** it is stored there. Dropping a row at its own position stores nothing.
11. **Given** the operating system's reduced-motion setting, **When** rows move, **Then** they move
    without animation.

---

### User Story 4 - Areas on small screens (Priority: P3)

On a phone the row's fields cannot sit side by side. Each row becomes a stacked block (handle and
name on top, then description, then share and actions), and the list stays fully usable, including
dragging.

**Why this priority**: Area setup is mostly a desk task, but the constitution requires every key
workflow to work at mobile, tablet and desktop widths.

**Independent Test**: At phone width, apply a template, edit and save a row, reorder two rows by
touch and by keyboard, and check that the page never scrolls sideways.

**Acceptance Scenarios**:

1. **Given** a wide screen, **When** the list is shown, **Then** each area is a single row with its
   fields side by side.
2. **Given** a phone-width screen, **When** the list is shown, **Then** each area's fields stack
   vertically, all fields and actions remain usable, and there is no horizontal page overflow.
3. **Given** a name or description at its maximum length, **When** it is shown at any width, **Then**
   it wraps inside its field without breaking the layout.

---

### Edge Cases

- **Simultaneous edits**: two members (or one member in two tabs) change areas of the same project.
  A change based on an outdated view MUST NOT silently overwrite the other change (FR-027): the
  member is told the area or the areas changed, their unsaved values stay in their rows, and they
  can load the latest values. A row save or delete is refused only when that area changed. A reorder
  is refused when any area of the project changed since the list was loaded (added, deleted, moved
  or edited).
- **Template on a list that is no longer empty**: another member added an area or applied a template
  after the choice was shown, also at the same moment. Applying the template is refused, and the
  member sees the current areas.
- **Built-in templates**: each template satisfies every rule (at most 20 areas, unique names, valid
  values, total 100 %), and automated tests guard this, so applying one cannot fail on a rule.
- **Duplicate names**: two areas of one project cannot share a name, ignoring letter case,
  character width (full-width and normal letters count as the same) and surrounding spaces. Different projects may use the same names.
- **Area limit**: a project can have at most 20 areas. At the limit, "Add area" is unavailable and
  says why.
- **Share of 0 %**: allowed, for an area that exists but should get no recommended effort (both
  templates give "Others" 0 %).
- **Total over 100 %**: allowed to be stored like any other total other than 100 %, with the warning
  stating the excess (for example "Shares total 110 %, 10 % over").
- **Share input**: decimals, negative numbers, values over 100 and non-numeric text are rejected
  with a message at the field.
- **Deleting a project**: deleting a project (feature 003) also deletes all its areas.
- **Non-member access**: a non-member reading or changing a project's areas is treated as "not
  found", as for the project itself (feature 003, FR-005).
- **Area deleted by someone else**: when another member deletes an area whose row has unsaved
  changes here, the row stays with the typed values and becomes an unsaved new row with the note
  "This area was deleted by someone else"; the member can save it as a new area or discard it. A row
  without changes simply leaves the list, and deleting an area that is already gone just removes the
  row.
- **Project gone**: if the whole project was deleted, or the member lost access, any area action
  shows feature 003's "This project no longer exists" message with the way home instead.
- **Double submission**: pressing "Save", "Delete", a template or "Add area" repeatedly while a
  request runs results in one action.
- **Special characters**: names and descriptions accept any Unicode text; text that looks like HTML
  or script is shown as text and never executed.
- **Dragging with one area**: with a single area the handle is shown but there is nowhere to move it;
  nothing happens.
- **Position outside the list**: a move to a position below 1 or above the number of areas is
  refused.
- **Session expired**: a save after the session ended sends the user through sign-in (feature 002);
  unsaved row values may be lost, as in feature 003.

## Requirements *(mandatory)*

### Functional Requirements

**Areas**

- **FR-001**: The system MUST store areas for a project. Each area belongs to exactly one project and
  holds a name, a description, a share and a position in the project's order.
- **FR-002**: A new project MUST have no areas.
- **FR-003**: An area name MUST be 1 to 100 characters after trimming leading and trailing
  whitespace, and MUST be unique within its project, ignoring letter case and character width.
- **FR-004**: An area description MUST be optional (empty allowed), plain text that may span several
  lines, at most 1,000 characters, and stored as entered, line breaks included.
- **FR-005**: An area share MUST be a whole number from 0 to 100 percent.
- **FR-006**: A project MUST have at most 20 areas.
- **FR-007**: Areas of a project MUST have a single, gap-free order. Adding an area places it last;
  deleting an area keeps the relative order of the others.
- **FR-008**: Only members of the project MAY see or change its areas; for anyone else the system
  MUST answer "not found". All members have equal rights over areas, and every area action MUST
  require a signed-in user holding the `user` role (feature 002). Every change MUST carry the
  forgery-protection marker, as other project changes do.
- **FR-009**: Deleting a project MUST delete all its areas.

**Areas section**

- **FR-010**: The project detail page MUST gain an "Areas" section in its section menu, placed
  between "Description" and "Settings", with its own address as defined by feature 003 (FR-018).
- **FR-011**: The Areas section MUST show every area of the project as one row in stored order. Each
  row MUST contain a drag handle, an editable name, an editable description, an editable share in
  percent, a "Save" action and a "Delete" action. There MUST be no separate page per area. The share
  field MUST show the unit "%" and step by one with the arrow keys. Every field and action of a row
  MUST have an accessible label that names the area (for example "Delete Analysis"), and field
  errors MUST be announced.
- **FR-012**: Each row MUST be saved on its own. "Save" MUST be available only when the row has
  changes and no save is running, and MUST store the name, description and share together. Enter in
  the name or share field MUST save the row. A row with changes MUST show an "Unsaved changes"
  label. After a successful save an "Area saved" message MUST appear and focus MUST stay where it
  was: on the row's "Save" action after using it, or in the field after pressing Enter.
- **FR-013**: The section MUST show the share total of the stored areas, and MUST make clear whether
  it equals 100 %, by text and not by color alone. When rows hold unsaved share changes, it MUST also
  show the total including them ("With unsaved changes: 100 %").
- **FR-014**: A share total other than 100 % MUST be allowed to be stored, so rows can be saved one
  at a time. The total MUST read "Shares total T %, D % missing" below 100 %, "Shares total T %, D %
  over" above 100 % (D being the difference), and "Shares total 100 %" with a completion mark at
  100 %. Whether the shares total 100 % MUST be available to later calculators and to clients
  reading the areas, so calculators can refuse to run until they do. A project with no areas has a
  total of 0 % and shows the templates instead of a total.
- **FR-015**: "Add area" MUST append an empty, unsaved row at the end of the list with focus in its
  name field. Its share MUST be pre-filled with 100 % when the project has no saved areas and no
  other unsaved new row, otherwise 0 %. An unsaved new row MUST be removable without confirmation.
  Several unsaved new rows MAY exist at once; they count toward the limit of 20.
- **FR-016**: Deleting a saved area MUST ask for confirmation in a dialog that names the area and, when
  the row has unsaved changes, says they will be lost. After a delete or a discard, focus MUST move
  to the next row's drag handle, to the previous row's when it was the last row, or to the section
  heading when the list is empty.
- **FR-017**: Leaving the section, the project, or the browser tab with unsaved row changes MUST ask
  for confirmation, as for the other sections (feature 003, FR-034).
- **FR-018**: The section MUST show loading and error states for the list, with a retry action on
  error.

**Templates**

- **FR-019**: When a project has no areas, the Areas section MUST offer the templates "Full Software
  Development" and "Only Implementation", listing the area names of each, plus the option to add a
  single area by hand. Templates MUST NOT be offered while the project has any area. The empty state
  MUST explain areas in these words: "Areas split a project into large parts of work that need
  different specialities, such as analysis, design or implementation. Each area gets a share of the
  project's effort. Later, requirements, work breakdowns and estimates are kept per area."
- **FR-020**: Applying a template MUST create all its areas in one step: either all are created or
  none. It MUST be refused if the project has gained an area in the meantime, also when another
  member applies a template at the same moment. Setting up areas from an empty list MUST be
  refused.
- **FR-021**: The templates MUST be built into the application and not editable by users. Their
  content is:

  **Full Software Development**

  | Order | Name | Description | Share |
  |-------|------|-------------|-------|
  | 1 | Analysis | Gathering and refining requirements, analysing the current state and the domain, and agreeing the scope with the client. | 15 % |
  | 2 | Design | Solution architecture, technical design, user interface and user experience design. | 10 % |
  | 3 | Implementation | Building the solution: development, code review and the developers' own testing. | 55 % |
  | 4 | Project management | Planning, coordination, communication with the client, reporting and risk management. | 10 % |
  | 5 | Delivery | Testing, deployment, release, documentation and handover to the client. | 10 % |
  | 6 | Others | Work that fits none of the other areas. | 0 % |

  **Only Implementation**

  | Order | Name | Description | Share |
  |-------|------|-------------|-------|
  | 1 | Implementation | Building the solution: development, code review and the developers' own testing. | 100 % |
  | 2 | Others | Everything else needed to finish the work: coordination, testing, deployment. | 0 % |

  The shares of each template MUST total 100 %. Both templates use the same Implementation
  description. "Others" differs on purpose: in "Only Implementation" it covers all work that is not
  development.

**Reordering**

- **FR-022**: Saved rows MUST be reorderable by dragging their handle with a mouse or by touch. The
  drop position MUST be shown during the drag as an outlined placeholder the size of the row, the
  list MUST scroll when dragging near its edge, and dropping outside the list or pressing Escape MUST
  cancel the move. A move to a position outside the list MUST be refused. The drag handle and each
  row action MUST be at least 44 by 44 points for touch. With reduced motion requested, rows MUST
  move without animation.
- **FR-023**: Reordering MUST be operable with the keyboard alone from the drag handle (pick up, move
  up or down, drop, cancel), and each step MUST be announced to assistive technology with the area
  name and its position out of the total (User Story 3, scenario 4).
- **FR-024**: A completed move MUST be stored immediately, without a save action, and focus MUST stay
  on the moved row's handle. If storing fails, the list MUST return to the last stored order and
  report the failure. While a move or a delete is being stored, starting another drag MUST be
  unavailable; row saves do not block dragging.
- **FR-025**: Moving rows MUST keep the unsaved values of every row. The handle of an unsaved new row
  MUST be disabled.
- **FR-026**: The drag-and-drop list MUST be a reusable component, independent of areas, usable for
  any flat list whose items have an identifier and a readable label. Nested lists (trees) are out of
  scope here and come with the work-breakdown feature.

**Saving, conflicts and feedback**

- **FR-027**: A change based on an outdated view MUST be refused, and nothing typed MAY be lost:
  - a row save or delete MUST be refused when that area changed since the row was loaded; the row
    MUST keep the typed values and offer "Load latest", which replaces the row's values after a
    confirmation, as in feature 003;
  - a reorder MUST be refused when any area of the project changed since the list was loaded
    (added, deleted, moved or edited); the list then returns to the latest stored order and rows
    with unsaved changes keep them;
  - a template application MUST be refused when the project has any area (FR-020);
  - adding an area is checked against the current areas (name not taken, limit not reached), not
    against an earlier view.
- **FR-028**: Every save, delete, reorder and template application MUST show progress, block
  duplicate submissions, confirm success, and on failure keep the user's input and offer a retry.
- **FR-029**: Names and descriptions MUST be displayed as text; nothing the user types MAY be
  executed as markup or script.

**Test coverage**

- **FR-030**: The area rules MUST have unit tests: valid creation, empty, too long and duplicate
  names rejected, trimming, description limit, share bounds, the area limit, gap-free order after
  adding, deleting and moving, moves to the first, last, same and out-of-range positions, set-up
  refused on a non-empty project and for an empty list, and the share total and its "totals 100 %"
  indication (FR-014), including totals under and over 100 %.
- **FR-031**: Every area data endpoint MUST have integration tests for: success and the persisted
  effect; edge cases (maximum lengths, 0 % and 100 % shares, 20 areas, moving to the first and last
  position); failures (validation errors with their error codes, unknown project or area, non-member
  treated as not found, outdated view, template on a non-empty project, missing forgery-protection
  marker on changes); and access (no session answers "not signed in", an account without `user`
  answers "no permission").
- **FR-032**: The frontend MUST have automated tests for: the built-in templates' content and totals
  (FR-021, unique names, 100 %); the empty state with both templates and applying each; editing and saving a row including validation errors; adding, discarding and
  deleting rows including the confirmation; the share total and its 100 % indication; reordering by
  keyboard and the reverted order after a failed save; the unsaved-changes warning; the conflict
  message with "Load latest"; the unsaved-total preview; focus after save, delete and discard; and
  a row whose area was deleted by someone else becoming an unsaved new row.
- **FR-033**: The reusable drag-and-drop list and any other new reusable component MUST have workshop
  stories covering their states (idle, dragging, keyboard move, disabled handle, single item, empty),
  per the constitution.
- **FR-034**: The feature is not done while any of its tests, or any earlier test, fails.

### Key Entities

- **Project** (existing, feature 003): gains an ordered collection of zero to 20 areas and a version
  marker for its areas, separate from the one for its name and description, which detects outdated
  reorders.
- **Project area**: a part of a project's work. Holds: identifier, name (1 to 100 characters,
  trimmed, unique in the project ignoring letter case and width), description (plain text, 0 to
  1,000 characters, line breaks kept), target workload share (whole percent, 0 to 100), position (1
  to the number of areas, gap-free), and its own version marker, which detects outdated row saves
  and deletes. Belongs to one project and is deleted with it. Later features attach
  requirements, boundaries, work-breakdown trees and estimates to it.
- **Area template** (built in, not stored): a named, ordered list of area definitions (name,
  description, share) totalling 100 %. Two exist: "Full Software Development" and "Only
  Implementation".

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member turns a project with no areas into a project with a complete set of areas
  totalling 100 % in at most two actions (open the Areas section, choose a template), and the areas
  appear without a page reload.
- **SC-002**: A member renames an area, changes its description and share, and saves it without
  leaving the list, in under 30 seconds.
- **SC-003**: A member moves an area to any position with one drag, or with the keyboard alone, and
  the new order survives a reload in 100 % of tested cases.
- **SC-004**: The share total shown always equals the sum of the stored shares, the unsaved preview
  equals the sum including typed values, and whether the stored total is 100 % (and by how much it
  differs) is clear without relying on color.
- **SC-005**: Unsaved row changes are never lost silently: every tested way of leaving the section
  asks first, reordering keeps them, an area deleted by someone else keeps them as an unsaved new
  row, and a change based on an outdated view never overwrites another member's change.
- **SC-006**: The Areas section is fully usable at phone (about 360 points wide), tablet and desktop
  widths, including reordering by touch, with no horizontal page overflow.
- **SC-007**: In 100 % of tested cases a non-member cannot see or change a project's areas.
- **SC-008**: Every functional requirement is covered by at least one automated test, and the whole
  test suite passes.

## Assumptions

- **Section name and place**: the new project tab is called "Areas" and sits between "Description"
  and "Settings"; Description stays the default section.
- **Per-row save**: each row saves its own name, description and share together. There is no
  "save all" action; reordering, adding by template and deleting take effect on their own.
- **Reorder saves at once**: dropping a row stores the new order immediately, because the user asked
  for drag and drop, not for an edit mode.
- **Delete confirmation**: deleting an area asks once (the constitution's standard confirmation). The
  two-step confirmation of feature 003 stays reserved for deleting a project. Areas hold no other
  content yet; when later features attach content, they may strengthen the confirmation.
- **Templates only on an empty list**: templates are offered only when the project has no areas, as
  requested. Merging a template into existing areas is out of scope.
- **Template descriptions**: the descriptions in FR-021 are proposed wording and may be edited by the
  user per project after applying the template.
- **Share precision**: shares are whole percentages; with at most 20 areas this is fine-grained
  enough for recommendations.
- **Limits**: 100 characters for names (matching project names), 1,000 for descriptions ("a few
  sentences") and 20 areas per project are chosen defaults that are easy to change later.
- **Unique names**: area names are unique within a project, because later features refer to areas
  by name in estimates and reports and two areas with one name would be ambiguous.
- **No calculators yet**: the share is stored and edited only; estimation calculators that use it
  come in later features and will require the total to be 100 % (FR-014).
- **Database publishing**: the new area table is added to the database project and published by the
  developer, per the constitution.
- **Visuals** reuse the design system from feature 001 and the project detail layout from
  feature 003.
- **Dependency on feature 003**: the unsaved-changes warning, the conflict message with "Load
  latest" and the "This project no longer exists" message come from feature 003. A change to them
  there changes the Areas section too.
- **Touch targets**: 44 by 44 points follows WCAG's enhanced target size; WCAG 2.2 AA requires only
  24 by 24, so the stricter size covers both.
- **Announcements and messages** are in English, like the rest of the interface.
