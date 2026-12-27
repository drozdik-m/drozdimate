# Feature Specification: Duplicate a Boundary

**Feature Branch**: `011-duplicate-boundary`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "I also want duplicate button for boundaries just like work item."

## Terms Used in This Spec

- **Project**, **member**: as defined in feature 003. **Work item**, **visit**: as defined in feature 005.
- **Boundary**, **group**, **source**, **details**: as defined in feature 010.
- **Original**: the boundary that is duplicated. **Copy**: the new boundary made from it.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who write down its boundaries, many of which are worded alike or share a source.

### User Story 1 - Duplicate a boundary (Priority: P1)

A member has the constraint "Must run in the client's Azure" with a description and a source. The next constraint comes from the same document and
reads almost the same. The member duplicates the first one with one click and types over the text of the copy.

**Why this priority**: It is the whole feature.

**Independent Test**: Duplicate the second of three constraints that has a description and a source, type a new text, press Enter, reload, and see
four constraints. The copy is the third one, with the new text and the same description and source. The original is unchanged.

**Acceptance Scenarios**:

1. **Given** a boundary, **When** the member chooses "Duplicate", **Then** a copy with the same type, text, description and source appears
   directly after it, without a confirmation, with its text open for editing and selected.
2. **Given** the open text of a new copy, **When** the member types a text and presses Enter or leaves the input, **Then** the copy is stored
   with that text. **When** they press Escape or change nothing, **Then** the copy stays with the text of the original.
3. **Given** a copy, **When** its text, details or place is changed or it is deleted, **Then** the original is not affected. The same holds the
   other way round.
4. **Given** a boundary whose source is outdated, **When** it is duplicated, **Then** the copy has the same source, marked as outdated.
5. **Given** a project with 500 boundaries, **When** the member chooses "Duplicate", **Then** nothing is copied and a message names the limit.
6. **Given** a phone, **When** the member opens the menu of a row, **Then** "Duplicate" is offered there.

---

### Edge Cases

- **Repeated clicks**: choosing "Duplicate" again while the first copy is being made creates one copy. Afterwards, each click creates another one.
- **Copy not stored yet**: only its text can be edited, as for every new boundary. The change is stored right after the copy.
- **Boundary not stored yet or deleted by someone else**: it cannot be duplicated.
- **Text of the original typed but not stored**: leaving its input stores it first, so the copy gets the new text. When the text cannot be stored,
  for example because it is too long, the copy gets the last stored one, and the typed text stays with the original. The same holds for its
  description.
- **Original changed by someone else in the meantime**: the copy gets the values that are stored when it is made.
- **Original deleted by someone else in the meantime**: nothing is copied, a message says that the boundary was not duplicated and why, and the
  group shows the stored state.
- **Copy fails while its text is being edited**: the typed text stays and can be saved as a new boundary at the end of the group or discarded, as
  for a boundary deleted by someone else (feature 010, edge cases).
- **Answer lost**: a repeat never makes a second copy.
- **Long texts and descriptions**: copied completely, up to their limits. The selected text of the copy is fully visible.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Members MUST be able to duplicate a boundary with one action, without a confirmation.
- **FR-002**: The copy MUST be a new, independent boundary with the type, text, description and source of the original. It MUST be placed directly
  after the original, and the positions within the type stay without gaps.
- **FR-003**: Duplicating MUST make the complete copy or change nothing. A copy beyond the limit of 500 boundaries (feature 010, FR-003) MUST be
  refused, and the message MUST name the limit.
- **FR-004**: Duplicating MUST NOT change the original and MUST NOT refuse another member's edit of it.
- **FR-005**: Every row MUST offer "Duplicate" between "Details" and "Delete": as a button where the row shows its actions as buttons, and as a
  menu entry where it shows them in a menu. Its icon and wording MUST be those of work items, and its label MUST name the boundary.
- **FR-006**: After duplicating, focus MUST be in the text of the copy, with all of it selected. A message MUST say what was duplicated, and
  assistive technology MUST announce it, as for work items.
- **FR-007**: Access, conflicts, repeats, failed saves, ended sessions, and keyboard and touch use MUST follow the rules for boundaries (feature
  010, FR-007).
- **FR-008**: The rules of FR-002 to FR-004 MUST have unit tests, including the first, a middle and the last place of a group, a boundary without
  details, and the limit.
- **FR-009**: Duplicating MUST have integration tests for success, edge cases, failures and access, as the other actions on boundaries have
  (feature 010, FR-017).
- **FR-010**: The frontend MUST have automated tests for duplicating by button and menu, focus and selection, repeated clicks, a refused copy, and a
  failed copy keeping the typed text.
- **FR-011**: The workshop stories of the row MUST show the new action at desktop and phone width. The developer MUST approve them before the page
  uses the changed row.

### Key Entities

- **Boundary** (existing, feature 010): can be created as a copy of another one. It does not remember which one.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Duplicating a boundary takes one click with a mouse and two taps on a phone.
- **SC-002**: A member adds a boundary that differs from an existing one only in its text, with the same description and source, by one click,
  typing and Enter.
- **SC-003**: In 100 % of tested cases, the copy has the same type, text, description and source as the original and stands directly after it.
- **SC-004**: In every tested failure (lost connection, refused copy, original deleted by someone else, ended session), no second copy is made and
  the typed text is still on the screen.
- **SC-005**: With 500 boundaries, the section stays as responsive as feature 010 requires (SC-003 there), and at phone width (about 360 points) the
  rows still fit without horizontal page overflow.

## Assumptions

- **"Just like work item"** means feature 005, User Story 6, FR-020, FR-036 and FR-037. Boundaries have no subtree, so one boundary is copied. The
  source is copied too, because it is a part of the boundary that work items do not have.
- **The copy stays in the group of the original**: to have it elsewhere, the member moves it.
- **No undo for duplicating**: as for work items. An unwanted copy is deleted, and that can be undone.
- **No mark in the text**: the copy has the same text, without an addition such as "(copy)". Same texts are allowed within a group (feature 010).
- **Changes to feature 010**: its Assumptions list duplicating as out of scope. This feature replaces that decision; everything else there stays
  valid.
- **Seed and context for AI**: unchanged. A copy is in the copied context like any other boundary.
- **Database**: no change is expected, because a copy holds only what a boundary holds already.
- **Dependencies**: boundaries (feature 010) and the behaviour of duplicating work items (feature 005).
- **Out of scope**: duplicating several boundaries at once, duplicating into another group or project, and duplicating documents or areas.
