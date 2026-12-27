# Feature Specification: Project Boundaries

**Feature Branch**: `010-project-boundaries`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "Project boundaries (ProjectBoundary). Work items say what we will do. Boundaries say what we must respect, what
we assume and what we won't do. Members keep them as three quick lists: Constraints, Assumptions and Exclusions. User flow: read the
documents → note constraints and exclusions → break down and estimate, adding assumptions as you guess → go through the assumptions with the
client → move each to its new group. Boundaries can be added fast, edited in place, deleted with undo, pasted as several lines, reordered and
moved between groups. Each can have a description and a source document, and all are part of the copied project context. Out of scope: risks,
effect on estimates, links to work items or areas, statuses, owners, due dates, categories, and export."

## Clarifications

### Session 2026-12-27

- Q: What happens to bullets and numbers at the beginning of pasted lines? → A: They are removed when several lines are pasted (FR-020). To
  protect dates such as "1. 10. 2026", numbers are removed only when they count up from line to line.
- Q: A rejected assumption can say the opposite of what was agreed once it is an exclusion. Should the move help to reword it? → A: No. The menu
  only moves, so that many assumptions can be resolved quickly. Rewording is up to the member.
- Q: Are the texts of the seeded boundaries approved (FR-009)? → A: Yes, as written in [seed-boundaries.md](./seed-boundaries.md).

## Terms Used in This Spec

- **Project**, **member**: as defined in feature 003. **Work item**, **visit**: as defined in feature 005. **Document**, **outdated**,
  **context**: as defined in feature 009.
- **Boundary**: one statement about the limits of a project, of exactly one type.
- **Constraint**: given, or requested by the client. "Must run in the client's Azure."
- **Assumption**: believed but not confirmed; the estimate relies on it. "The client supplies all translations."
- **Exclusion**: something we will not do. "Migration of old accounts."
- **Group**: all boundaries of one type, shown under a heading.
- **Source**: an optional link to a project document that the boundary comes from.
- **Details**: the description and the source of a boundary.

## User Flow

1. Read the documents.
2. Note constraints and exclusions.
3. Break down and estimate the work, adding assumptions while guessing.
4. Go through the assumptions with the client.
5. Move each assumption to its new group: a confirmed one becomes a constraint, a rejected one often an exclusion. Reword it where its text no
   longer fits.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who estimate its work and agree its limits with the client.

### User Story 1 - List boundaries quickly (Priority: P1)

A member reads the client's brief and writes down what must be respected and what will not be done, one line after another.

**Why this priority**: The lists are the feature. Without them there is nothing to resolve, describe or copy.

**Independent Test**: In an empty project add three constraints with the keyboard, paste four lines as exclusions, correct one text, delete
another and undo it, reload, and see seven boundaries in the order they were entered.

**Acceptance Scenarios**:

1. **Given** the "Boundaries" section, **When** a member opens it, **Then** it shows the groups Constraints, Assumptions and Exclusions in this
   order, each with its count, a one-sentence explanation and an action to add a boundary, also when the group is empty.
2. **Given** a group, **When** the member chooses its add action, **Then** an empty input with focus appears after its last boundary. **When**
   they type a text and press Enter, **Then** it is stored and the next empty input is ready, without waiting for the store to finish.
3. **Given** a boundary, **When** the member clicks its text, **Then** they edit it in place. Enter or leaving the input stores it; Escape
   restores the previous text.
4. **Given** a boundary, **When** the member deletes it, **Then** it disappears without a confirmation and can be undone during the whole
   visit, as for work items. Undo restores its type, text, description, source and place.
5. **Given** an empty new input, **When** the member pastes several lines, **Then** each non-empty line becomes a boundary of that group, in the
   order of the lines and without its bullet or number (FR-020), and the next empty input is ready after them.
6. **Given** a group, **When** the member collapses it, **Then** its heading and count stay visible, and it is still collapsed after a reload.

---

### User Story 2 - Resolve an assumption (Priority: P1)

A member goes through the assumptions with the client. The client confirms the first one, so the member moves it to Constraints and
continues with the next.

**Why this priority**: An assumption is only useful if it gets resolved. Retyping it in another group would lose its details.

**Independent Test**: Move one of three assumptions with details to Constraints from its menu and another to Exclusions by dragging, reorder
two exclusions, reload, and see every text and detail unchanged in its new place.

**Acceptance Scenarios**:

1. **Given** a boundary, **When** the member drags it to another group, **Then** it lands where it was dropped, its type changes and everything
   else stays.
2. **Given** a boundary, **When** the member chooses another group in its menu, **Then** it becomes the last boundary of that group, its type
   changes and everything else stays.
3. **Given** a move from the menu, **When** the boundary leaves its group, **Then** the list stays where it is, focus moves to the next row of
   the same group, else to the previous one, else to the group's add action, and a message names the new group. The member can continue with
   the next assumption at once.
4. **Given** a group, **When** the member reorders its boundaries by mouse, touch or keyboard, **Then** the order is stored.
5. **Given** a move that fails or is refused, **When** this is reported, **Then** the groups show the stored state again.

---

### User Story 3 - Add detail and source (Priority: P2)

A colleague asks why the project must run in the client's Azure. The boundary has a short explanation and a link to the requirements it comes
from.

**Why this priority**: Most boundaries are clear from their text. For the others, the background avoids repeated questions.

**Independent Test**: Add a description and a source to a constraint, reload, read the description through the (i) icon, open the document from the
row, mark the document as outdated and see the mark on the row.

**Acceptance Scenarios**:

1. **Given** a boundary, **When** the member opens its details, **Then** a description and a source document can be entered below the row, not
   in a dialog.
2. **Given** a boundary with a description, **When** its row is shown, **Then** an (i) icon shows the description on hover, focus and tap, as
   for work items.
3. **Given** a boundary with a source, **When** its row is shown, **Then** it links to the document by its name and shows if the document is
   outdated.
4. **Given** open details, **When** the member chooses a source, **Then** all documents of the project are offered in their order, outdated ones
   marked as such, and the current source can be removed. A choice is stored at once.
5. **Given** a project without documents, **When** the details are opened, **Then** the source says that there are none yet.
6. **Given** a document that is the source of boundaries, **When** a member deletes it, **Then** the confirmation says how many boundaries will
   lose their source. **When** they confirm, **Then** the boundaries stay, without a source.

---

### User Story 4 - Use boundaries as AI context (Priority: P2)

A member copies the project context into an AI assistant. The assistant now knows what is excluded and does not suggest it.

**Why this priority**: Without the boundaries, an AI cannot tell a forgotten requirement from a deliberately excluded one. People do not need
this story to use the lists.

**Independent Test**: In a project with documents and boundaries of every type, copy the context and compare it with FR-013.

**Acceptance Scenarios**:

1. **Given** a project with boundaries, **When** a member copies the project context, **Then** it includes the boundaries, grouped by type and
   in their order, and the message also says how many boundaries were copied.
2. **Given** a project with boundaries but without current documents, **When** the overview of the documents is shown, **Then** the context can
   be copied and contains the boundaries.
3. **Given** a project without boundaries, **When** the context is copied, **Then** it is the same as in feature 009.

---

### Edge Cases

- **Pasting a single line**: one non-empty line, also with empty lines around it, is put into the input like typed text. It is stored by Enter.
- **Pasting several lines elsewhere**: in an input that already contains text, and while an existing text is edited, line breaks become spaces.
- **Pasted line above 500 characters**: it stays at the end of the group as not saved and says how much is too long. Once shortened, it is stored
  there. The other lines are stored at once.
- **Pasted lines that cannot be stored**: all of them stay as not saved. A repeat never stores a line twice.
- **Pasting more lines than the limit allows**: nothing is added, and a message names the limit and how many boundaries can still be added. Lines
  that are too long count too.
- **Text above the limit**: the input accepts it and says how much is too long. Nothing is stored or cut off.
- **Existing text cleared to empty**: nothing is stored, the previous text returns and a message says that a text is required.
- **Same texts**: allowed, also within one group.
- **Very long words and addresses**: they break inside the row. The page never scrolls sideways.
- **Undo after the source was deleted**: the boundary returns without a source, and a message says so.
- **Undo after neighbors were moved or deleted**: the boundary goes after the nearest of its former predecessors that is still in the group, else
  to the first place.
- **Undo at the limit of 500**: refused with the reason. It stays available during the visit.
- **Drop on a collapsed group**, also by keyboard: the boundary becomes the last one of the group, and the group expands. A move from the menu
  leaves it collapsed; its count changes.
- **Move from the menu fails after its message appeared**: the message disappears, and another one says that the boundary was not moved.
- **Chosen source deleted by someone else in the meantime**: the choice is refused with the reason, and the list of documents is refreshed.
- **Boundary moved by someone else while its text is edited**: the edit does not fail. The text is stored and the boundary stays in its new group.
- **Boundary deleted by someone else while it is edited**: the typed text stays and can be saved as a new boundary at the end of the same group or
  discarded, as for work items. The new one takes the last known values for the parts that were not edited, except a source that is gone.
- **More boundaries got the document as their source after the delete dialog opened**: the document is deleted anyway, because no boundary
  is lost.
- **Text or description that imitates the format of the context**: it cannot be mistaken for a heading, another boundary or a document. The
  beginning of a line alone tells whether it is a heading, a text, a source or part of a description.
- **Documents cannot be loaded**: the boundaries stay usable. Only choosing a source is unavailable, with another try. The rows still link to
  their source, without its name.
- **Boundaries cannot be loaded**: the section says so and offers another try. The confirmation for deleting a document does the same and cannot
  be confirmed until the number is known, as for areas. Copying the context stays available when there are documents; without documents it is
  offered once the boundaries are known.
- **Boundary not stored yet**: only its text can be edited, as for work items.
- **As for work items** (feature 005, edge cases): fast entry on a slow connection, lost answer, ended session, repeated clicks, lists refreshed
  while working, many members changing at the same moment, special characters, leaving with unsaved text, lost access and deleted project.

## Requirements *(mandatory)*

### Functional Requirements

**Boundaries**

- **FR-001**: A boundary MUST have a type, a text of 1 to 500 characters on one line, and a position within its type. The text is counted after
  trimming. Positions within a type have no gaps.
- **FR-002**: It MAY have a plain-text description of up to 5,000 characters, with line breaks kept, and one source document of the same project.
- **FR-003**: Boundaries MUST form flat lists without nesting. A project MUST have at most 500, counting all types together. An add or undo
  beyond the limit MUST change nothing and MUST name the limit.
- **FR-004**: Long texts MUST wrap and never be cut off, because the text is the content.
- **FR-005**: Groups MUST be collapsible and keep their count visible. They MUST be expanded until the member collapses them. The state MUST be
  remembered per project on the member's device.
- **FR-006**: Deleting a document MUST keep its boundaries and remove their source. The confirmation MUST say how many are affected; with none,
  it says nothing about boundaries. Removing the source this way MUST NOT refuse another member's edit of the boundary.
- **FR-007**: Access, conflicts, failed saves, ended sessions, undo, and keyboard and touch use MUST follow the rules for work items: feature
  005, FR-008, FR-011, FR-012 (labels and reachability), FR-015 to FR-019, FR-023 to FR-029 and FR-036 to FR-039. The row height of FR-011
  applies to a text of one line. Opening or closing the input of a text MUST NOT change the height of the row; while typing, the row MAY grow and
  shrink with the text. The "Undo" control of this section lists deleted boundaries only. Where this spec differs, this spec applies.
- **FR-008**: The section MUST appear in the project menu between "Documents" and "Areas", with its own address and breadcrumbs "Projects >
  *project name* > Boundaries".
- **FR-009**: The "Test Project" seed MUST contain boundaries of every type, with and without details. They MUST fit the project's documents,
  read as real and include:

  | # | Situation |
  |---|-----------|
  | 1 | At least 4 boundaries of each type |
  | 2 | A boundary without details, one with only a description, one with only a source, one with both |
  | 3 | A source that is current and one that is outdated |
  | 4 | One document that is the source of several boundaries |
  | 5 | A text of exactly 500 characters and one of at most 20 |
  | 6 | A description of several paragraphs that scrolls in its popover |
  | 7 | Accented letters, an emoji and text that looks like markup |

  The texts are those of [seed-boundaries.md](./seed-boundaries.md), approved by the developer. The texts of the seed's card
  and dialog MUST mention boundaries.
- **FR-010**: Deleting a project MUST delete its boundaries.

**Groups and moving**

- **FR-011**: Each group MUST show its explanation:
  - Constraints: "What we must respect, because it is given or the client asks for it."
  - Assumptions: "What we believe but nobody has confirmed. The estimate relies on it."
  - Exclusions: "What we will not do."
- **FR-012**: A boundary MUST be movable to any position of any group, also an empty one, by mouse, touch and keyboard, and to the end of
  another group from its menu. A move MUST change only its type and position. It MUST NOT refuse another member's edit of the text or
  details, and that edit MUST NOT undo the move. After a move from the menu, focus and message MUST follow User Story 2, scenario 3. The
  next move replaces the message of the previous one, so messages never pile up over the list.

**Pasting**

- **FR-020**: When several lines are pasted as new boundaries, surrounding spaces and one list mark at the beginning of each line MUST be
  removed. A list mark is a bullet (`-`, `*`, `+`, `•`, `·`, `◦`, `▪`, `‣` or `–`), or a number of up to 3 digits with a dot or a closing
  bracket. A space or tab MUST follow it. The letter `o` followed by a tab is a bullet too, because Word writes the second level of a list
  this way. Numbers MUST be removed only when every non-empty line has one and each is one higher than the one before. A line that has
  nothing but a bullet is empty. Everywhere else the text stays as pasted.

**Context for AI**

- **FR-013**: The context (feature 009, FR-026) MUST contain the boundaries between the list of document names and the documents. They MUST be
  grouped by type, each group with its name and explanation of FR-011, and each boundary with its text, description and the name of its source.
  Descriptions keep their line breaks. An outdated source MUST be named as outdated, because the document itself is not in the
  context. Empty groups and empty values are left out. The introductory note MUST cover boundaries too.
- **FR-014**: "Copy context for AI" MUST be offered when the project has a document or a boundary. It MUST be unavailable, with the reason, only when
  all documents are outdated and there is no boundary. The message after copying MUST also say how many boundaries were copied. As for documents,
  only what is stored is copied (feature 009, FR-027).
- **FR-015**: The explanation on the empty overview of documents (feature 009, FR-009) MUST NOT suggest documents for constraints and
  assumptions any more. It MUST link to "Boundaries" for them. A brief, requirements, a glossary and open questions stay as typical documents.

**Test coverage**

- **FR-016**: The rules of FR-001 to FR-003, FR-006, FR-011 to FR-013 and FR-020 MUST have unit tests, including every limit, the order after each
  operation, and undo without the former source.
- **FR-017**: Every action on boundaries MUST have integration tests for success, edge cases, failures and access, as in feature 005 (FR-033),
  including a source from another project. So MUST the changed actions: deleting a document that is a source, copying the context, and deleting a
  project (FR-010).
- **FR-018**: The frontend MUST have automated tests for rapid adding, pasting several lines, editing in place, delete with undo, moving by
  menu and keyboard, collapsing, details, source, focus after each operation, failed stores keeping the text, conflicts, and an ended session. They
  MUST also cover the confirmation for deleting a document, copying the context, and the empty overview of documents.
- **FR-019**: New reusable components MUST have workshop stories covering their states, including a text of 500 characters at phone width. The
  developer MUST approve them before pages use them.

### Key Entities

- **Project** (existing, feature 003): gains three ordered lists of boundaries.
- **Boundary**: type, text, optional description, optional source, position within its type, and a version marker that detects outdated
  edits. Belongs to one project and is deleted with it.
- **Document** (existing, feature 009): can be the source of any number of boundaries.
- **Context** (existing, feature 009): also contains the boundaries.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member adds ten boundaries using only the keyboard after the first click.
- **SC-002**: Resolving an assumption takes at most two actions, also on a phone. A member resolves ten assumptions in a row from the menu
  without scrolling back to the group.
- **SC-003**: With 500 boundaries, the section stays as responsive as work items at their limit: usable within 2 seconds of opening, and typing,
  collapsing and dragging respond within 0.1 second. Measured on the setup of feature 005 (SC-004), with the boundaries spread evenly over three
  expanded groups. Every tenth text has 500 characters, and every second boundary has a source and a description of 500
  characters.
- **SC-004**: In 100 % of tested cases, undoing a delete restores the identical boundary, except for a source that no longer exists.
- **SC-005**: In every tested failure (lost connection, refused change, boundary deleted by someone else, ended session), the typed text is still
  on the screen.
- **SC-006**: In 100 % of tested cases a non-member cannot see or change boundaries.
- **SC-007**: Every operation can be completed with the keyboard alone and at phone width (about 360 points), with every text fully readable
  and no horizontal page overflow.
- **SC-008**: In 100 % of tested cases the copied context contains every boundary under its type.

## Assumptions

- **Focus stays in the group after a move from the menu**: work items move focus to the moved item. Here the member usually goes through a whole
  group, and following the moved boundary would lose their place. The message replaces the view of the new place. A move by dragging or
  keyboard follows the rules for work items.
- **No undo for moves**: as for work items. A wrong move is repaired by moving the boundary back.
- **No undo for pasting**: each pasted line is an ordinary boundary and is deleted like one.
- **A moved boundary keeps its text**: the text of a rejected assumption can be wrong as an exclusion, also in the context for AI. The member rewords
  it before or after the move (Clarifications).
- **An assumption that was resolved leaves no trace**: the boundary does not remember its former type, because statuses are out of scope.
- **The source is a whole document**: not a chapter or a quote. The description can name the place.
- **Boundaries with an outdated source stay valid**: the mark only tells the member to check them, and they stay in the context.
- **One place to copy the context**: the action stays on the overview of the documents.
- **Database**: new tables are added to the database project and published by the developer, per the constitution. No production data exists, so
  nothing is migrated. Projects in the local and test databases must be deleted before publishing; opening the section of an older project is not
  supported. Any other database with projects needs the same step from the developer.
- **Kept answers**: the answers kept for repeats (feature 005, Assumptions) can contain texts of deleted boundaries for about a day, under the
  same access rules.
- **Changes to features 003 and 007**: the section menu gains a fifth section, which on narrow screens scrolls within the row (FR-020 there), and the
  breadcrumbs gain its page.
- **Changes to feature 005**: none in behaviour. Work items and boundaries share their components and the way changes are stored.
- **Changes to feature 006**: the seed gains boundaries (FR-024 there).
- **Changes to feature 009**: the context and its action (FR-026 to FR-028, FR-008 and User Story 3, scenario 4), the confirmation of a delete
  (FR-016) and the explanation without documents (FR-009). The document "Assumptions and open questions" of the seed stays unchanged.
- **Dependencies**: projects and the section menu (feature 003), the rules and components of work items (005), the test project (006),
  breadcrumbs (007), documents and the context (009).
- **Out of scope**: risks, effect on estimates, links to work items or areas, statuses, owners, due dates, categories, and export. Also
  duplicating a boundary, which work items offer but these lists do not need.
