# Feature Specification: Project Risks

**Feature Branch**: `012-project-risks`

**Created**: 2026-12-28

**Status**: Draft

**Input**: User description: "Risk list. A new item "Risks" in the project menu. Each project can have a list of risks. A risk contains a text
("Because of X, Y may happen, which means Z."), a likelihood during this project, an impact as extra MH if it happens, a response (avoid, reduce,
transfer or accept, plus a note), and optionally a description and a linked work item or boundary. Likelihood and impact are picked in a classic 4×4
matrix: Rare, Unlikely, Possible, Likely; the impact levels are to be proposed. Picking from options is better than guessing hours, but a known MH
impact can be entered below and overrides the number of the matrix in calculations. The list works like work items, or more like boundaries: add,
delete, update, duplicate, reorder."

## Terms Used in This Spec

- **Project**, **member**: as defined in feature 003. **Area**: feature 004. **Work item**, **visit**: feature 005. **Boundary**: feature 010.
- **MH**, **expected effort**: as defined in feature 008. The expected effort of the project never includes risks.
- **Risk**: something that may or may not happen during the project and would cost extra effort if it did.
- **Matrix**: the grid of 4 likelihoods and 4 impacts in which a member picks one cell.
- **Impact**: the extra effort in MH if the risk happens. It is picked in the matrix as Minor, Moderate, Major or Severe, or entered as an own impact.
- **Rating**: the picked cell, so one likelihood and one impact of the matrix. A risk without it is **not rated**.
- **Level**: Low, Medium or High. It follows from the picked cell (FR-010).
- **Own impact**: an impact in MH that a member entered. It replaces the number of the matrix. In code and database it is `ImpactMh`.
- **Expected extra effort**: likelihood × impact in MH.
- **Risk reserve**: the sum of the expected extra effort of all risks in the project.
- **Response**: what the team does about the risk: avoid, reduce, transfer or accept.
- **Details**: everything about a risk except its text.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who estimate its work and want to know what could make the estimate wrong.

### User Story 1 - List risks quickly (Priority: P1)

A member goes through the project and writes down what could go wrong, one line after another.

**Why this priority**: The list is the feature. A small project may need nothing more than five lines.

**Independent Test**: In an empty project add three risks with the keyboard, paste four lines, correct one text, delete another and undo it,
duplicate one, reorder two, reload, and see eight risks in the expected order.

**Acceptance Scenarios**:

1. **Given** a project, **When** a member chooses "Risks" in its menu, **Then** the section shows all risks in their order. **When** there are none,
   **Then** it explains in one sentence what a risk is and offers to add one.
2. **Given** the section, **When** the member chooses "Add risk", **Then** an empty input with focus appears after the last risk and hints at the
   wording "Because of …, … may happen, which means …". **When** they type a text and press Enter, **Then** it is stored and the next empty input is
   ready, without waiting for the store to finish.
3. **Given** a risk, **When** the member clicks its text, **Then** they edit it in place. Enter or leaving the input stores it; Escape restores the
   previous text.
4. **Given** a risk, **When** the member deletes it, **Then** it disappears without a confirmation and can be undone during the whole visit. Undo
   restores its text, all details and its place.
5. **Given** a risk, **When** the member duplicates it, **Then** an independent copy with the same text and details appears directly after it, with
   its text open for editing and selected.
6. **Given** several risks, **When** the member reorders them by mouse, touch or keyboard, **Then** the order is stored.
7. **Given** an empty new input, **When** the member pastes several lines, **Then** each non-empty line becomes a risk, as for boundaries.
8. **Given** a risk, **When** the member opens its details and writes a description, **Then** leaving the input stores it, and the row shows that
   there is one.

---

### User Story 2 - Rate a risk in the matrix (Priority: P1)

A member thinks the payment gateway may change. They cannot say how many hours that would cost, but "possible" and "major" are easy to pick.

**Why this priority**: Picking from a few described options is quicker and more consistent than guessing a number. It is what turns a note into
something that can be compared.

**Independent Test**: In a project with an expected effort of 1000.0 MH, pick Possible and Major for a risk and see the level High, an impact of 100
MH and an expected extra effort of 40.0 MH on the row. Reload and see the same.

**Acceptance Scenarios**:

1. **Given** a risk, **When** the member opens its details, **Then** the matrix appears below the row, not in a dialog. Both axes have a title,
   and each likelihood and impact has its name, its percentage and the explanation of FR-008 or FR-009.
2. **Given** the matrix, **When** the member picks a cell, **Then** likelihood and impact are stored at once with this one action, and the row shows
   the level and the expected extra effort.
3. **Given** a project with an expected effort, **When** the matrix is shown, **Then** each impact also says what it means here, such as
   "about 100 MH".
4. **Given** a rated risk, **When** the member picks another cell, **Then** it replaces the first one. **When** they remove the rating, **Then** the
   risk is not rated again.
5. **Given** the matrix, **When** it is used by keyboard or with assistive technology, **Then** every cell can be reached and picked, and is announced
   with its likelihood, impact and level.
6. **Given** a phone, **When** the details are open, **Then** the whole matrix fits the width and every cell can be tapped. The explanations are behind an
   (i) icon beside the title of each axis.
7. **Given** the matrix, **When** it is shown, **Then** every cell has the color and the name of its level.
8. **Given** the matrix or the reserve, **When** the member wants to know more, **Then** a link leads to the full explanation in the project's Settings.

---

### User Story 3 - Enter a known impact (Priority: P2)

The team already changed a payment gateway once and knows that it took 120 MH. The member enters this number instead of relying on the matrix.

**Why this priority**: A known number beats a level. Most risks do not have one, so the matrix comes first.

**Independent Test**: For the risk of User Story 2 enter 120 MH, see an expected extra effort of 48.0 MH, remove the number and see 40.0 MH again.

**Acceptance Scenarios**:

1. **Given** a rated risk, **When** the member enters an own impact below the matrix, **Then** all calculations use it instead of the number of the
   matrix. The likelihood still comes from the matrix, and the picked cell stays.
2. **Given** a risk with an own impact, **When** its details are shown, **Then** they say that this number is used and which number of the matrix it
   replaces.
3. **Given** a risk with an own impact, **When** the member clears it, **Then** the number of the matrix is used again.
4. **Given** a risk that is not rated, **When** the member enters an own impact, **Then** it is stored, and the details say that a cell must be picked
   to state the likelihood.
5. **Given** a number that is not allowed (FR-012), **When** the member leaves the input, **Then** nothing is stored, the typed text stays and the field
   says what is allowed.

---

### User Story 4 - See the risk reserve (Priority: P2)

Before the offer is sent, a member wants to know how much effort to keep aside for risks.

**Why this priority**: It answers the question an estimator asks about risks. It needs ratings first.

**Independent Test**: Create the risks of the table in FR-015 and compare every number and the reserve.

**Acceptance Scenarios**:

1. **Given** rated risks, **When** the section is shown, **Then** the risk reserve stands above the list, beside the expected effort of the project and
   clearly separate from it.
2. **Given** some risks that are not rated, **When** the reserve is shown, **Then** it says how many do not count, such as "3 of 12 not rated".
3. **Given** a project in which nothing is estimated, **When** a risk is rated without an own impact, **Then** its level is shown, its effort is not, and
   the section says that the impact depends on the estimate.
4. **Given** a rated risk without an own impact, **When** the expected effort of the project changes, **Then** its impact and the reserve follow.
5. **Given** the reserve, **When** the member opens its (i) icon, **Then** a note explains what it means and what it does not cover (FR-017).
6. **Given** risks of any kind, **When** work items, areas and the project total are shown, **Then** their numbers are the same as without risks.

---

### User Story 5 - Plan a response (Priority: P2)

The team decides to reduce a risk by testing the new gateway early, and writes that down.

**Why this priority**: Knowing a risk helps only when somebody decides what to do about it. The list is usable without it.

**Independent Test**: Choose "Reduce" with a note, reload, see "Reduce" on the row and the note in the details, and see that no number changed.

**Acceptance Scenarios**:

1. **Given** open details, **When** the member chooses a response, **Then** it is stored at once and shown on the row. Each choice has the explanation of
   FR-018.
2. **Given** open details, **When** the member writes a note about the response, **Then** it is stored as the description is.
3. **Given** a chosen response, **When** the member removes it, **Then** the risk has none, and the note stays.
4. **Given** a response of any kind, **When** it is chosen, changed or removed, **Then** no number and no level changes.

---

### User Story 6 - Link a risk to its cause or its work (Priority: P3)

The risk about the gateway comes from the assumption "The payment gateway stays the same during the project" and would hit the work item "Payment
gateway". The member links both.

**Why this priority**: Links save searching and repeating text. Every other part works without them.

**Independent Test**: Link a risk to a work item on level 3 and to an assumption, reload, follow both links, delete the work item, see the risk without
the link, undo the delete and see the link again.

**Acceptance Scenarios**:

1. **Given** open details, **When** the member links a work item, **Then** they find it by typing a part of its name, and each result shows where it
   belongs, because names repeat. A choice is stored at once.
2. **Given** open details, **When** the member links a boundary, **Then** all boundaries are offered by type and can be found by typing.
3. **Given** a linked risk, **When** its row is shown, **Then** it names the linked work item and boundary. **When** the member follows a link, **Then**
   the other section opens with the linked entry visible, also when it was inside something collapsed.
4. **Given** a linked work item or boundary, **When** it is renamed, moved or gets another type, **Then** the link stays and shows the current state.
5. **Given** a linked work item or boundary, **When** it is deleted, **Then** the risk stays without the link. **When** the delete is undone, **Then** the
   link returns.
6. **Given** a project without work items or without boundaries, **When** the details are opened, **Then** the link says that there are none yet.

---

### Edge Cases

- **Own impact of 0**: allowed. The risk threatens something other than effort, such as a deadline. It adds nothing to the reserve and keeps its level.
- **Decimal separator and wrong numbers**: "0,5" and "0.5" are the same number, and other text is refused, as for estimates (feature 008).
- **Project estimated only in part**: the number of the matrix uses what is estimated so far and grows with it. The reserve shows the missing estimates
  as the project total does.
- **Large own impact in a low level**: possible, because the level follows the picked cell alone. The row shows both the level and the effort.
- **Project estimated with 0 MH**: every impact of the matrix is 0, and so is the expected extra effort. This is not the same as nothing estimated.
- **Rounding**: the reserve is calculated from exact values, so it can differ by a tenth or more from the sum of the shown numbers.
- **Linked branch**: a risk can be linked to a leaf or a branch. Deleting a branch removes the links to every item in it, and undo brings them back.
- **Risk linked to something else before the delete was undone**: the newer link stays.
- **Risk deleted before the delete of its linked entry was undone**: the entry returns, the risk does not.
- **Undo of a deleted risk whose linked entry is gone**: the risk returns without that link, and a message says so.
- **Deleted risk linked to an entry that was deleted and restored in the meantime**: undo of the risk brings the link back.
- **Risk and linked entry both deleted**: undoing the later delete first restores the link. When the one deleted first is also restored first, both return
  without the link, and the member can choose it again. This limit is accepted.
- **Area with linked work items is deleted**: this cannot be undone (feature 005, FR-030), so the confirmation says how many risks will lose their link.
- **Chosen entry deleted by someone else in the meantime**: the choice is refused with the reason, and the offered entries are refreshed.
- **Work items or boundaries cannot be loaded**: the risks stay usable. Linking is unavailable, with another try. When the expected effort of the project
  is unknown for this reason, the section says so and shows no reserve instead of a wrong one.
- **Risk not stored yet**: only its text can be edited, as for boundaries.
- **As for boundaries** (features 010 and 011, edge cases): pasting, texts above the limit or cleared to empty, same texts, long words, undo after
  neighbors moved or at the limit, repeated clicks on "Duplicate", risks changed or deleted by someone else while they are edited, lost answers, ended
  session, lost access and deleted project.

## Requirements *(mandatory)*

### Functional Requirements

**Risks**

- **FR-001**: A risk MUST have a text of 1 to 500 characters on one line, counted after trimming, and a position. Positions have no gaps. The wording
  "Because of …, … may happen, which means …" is a hint and MUST NOT be enforced.
- **FR-002**: It MAY have a description, a rating, an own impact, a response, a note about the response, one linked work item and one linked boundary.
  Each is independent of the others. Description and note are plain text of up to 5,000 characters each, with line breaks kept.
- **FR-003**: Risks MUST form one flat list without groups or nesting. A project MUST have at most 500. An add, duplicate or undo beyond the limit MUST
  change nothing and MUST name the limit.
- **FR-004**: Members MUST be able to add, paste, edit, duplicate, delete with undo, and reorder risks. Unless this spec says otherwise, all of this,
  and access, conflicts, repeats, failed saves, ended sessions, focus, announcements, and keyboard and touch use MUST follow the rules for
  boundaries: feature 010, FR-004, FR-007 and FR-020, and feature 011. The "Undo" control of this section lists deleted risks only. A move MUST change
  only the position, and MUST NOT refuse another member's edit of the risk.
- **FR-005**: The section MUST appear in the project menu between "Work items" and "Settings", with its own address and breadcrumbs "Projects >
  *project name* > Risks".
- **FR-006**: Each row MUST show the text in full, the level, the expected extra effort, the response, the linked entries and an (i) icon for the
  description, as far as the risk has them. A risk that is not rated MUST say so in text. The level MUST be recognizable without color.
- **FR-007**: Deleting a project MUST delete its risks.

**Matrix**

- **FR-008**: The likelihood MUST be one of these. It always means "during this project".

  | Likelihood | Used in calculations | Explanation |
  |------------|----------------------|-------------|
  | Rare | 5 % | It has happened somewhere, but we do not expect it. |
  | Unlikely | 20 % | One in five projects like this one. |
  | Possible | 40 % | Almost as likely as not. |
  | Likely | 70 % | We would be surprised if it did not happen. |

  The matrix MUST also say that something practically certain is not a risk and belongs in the work items.
- **FR-009**: The impact MUST be one of these, as a share of the expected effort of the project. The matrix MUST also show it in MH when
  the project has an expected effort.

  | Impact | Used in calculations | Explanation |
  |--------|----------------------|-------------|
  | Minor | 1 % | Lost in the noise. Nobody would change the plan. |
  | Moderate | 3 % | Noticeable. Some work has to be moved. |
  | Major | 10 % | The plan or the budget has to be agreed again. |
  | Severe | 25 % | The project itself is in question. |

- **FR-010**: The level MUST follow from the picked cell alone:

  | | Minor | Moderate | Major | Severe |
  |---|---|---|---|---|
  | **Likely** | Low | Medium | High | High |
  | **Possible** | Low | Medium | High | High |
  | **Unlikely** | Low | Low | Medium | High |
  | **Rare** | Low | Low | Low | Medium |

- **FR-011**: The matrix MUST be a reusable input for one cell of a grid. It MUST show the likelihoods from top to bottom and the impacts from left to
  right in the order of FR-010. It MUST work by mouse, touch and keyboard, offer to remove the choice, and fit a width of 360 points. In addition:
  - Each axis MUST have a title that says what it measures. Each heading MUST show the name and the percentage, at every width.
  - The explanations MUST stand in the headings where there is room. Elsewhere an (i) icon beside the title of the axis MUST open them.
  - Each cell MUST have the color of its level: green for Low, yellow for Medium, red for High. It MUST also name the level, and the picked cell MUST be
    marked by more than a color. The level on a row MUST have the same color.
- **FR-029**: The project's Settings MUST contain a "Risks" part that explains the matrix in full: both scales with their percentages, the levels, how a cell
  becomes MH, the own impact and the reserve. It is for reading only. The details of a risk and the note of FR-017 MUST link to it. Its texts are those of
  [risk-texts.md](./risk-texts.md), approved by the developer.

**Own impact and calculation**

- **FR-012**: The own impact MUST be a number from 0 to 10,000 MH with at most two decimals, entered below the matrix. It MUST be optional, and the
  section MUST present the matrix as the usual way.
- **FR-013**: The impact of a risk in MH MUST be its own impact when there is one, else the share of FR-009 × the expected effort of the project. The
  expected extra effort MUST be the percentage of FR-008 × this impact.
- **FR-014**: The risk reserve MUST be the sum of the expected extra effort of all risks that have one. A risk has none when it is not rated, or
  when it has no own impact and nothing in the project is estimated. The section MUST say how many risks do not count and why. Without any risk that
  counts, it MUST say so instead of showing 0.
- **FR-015**: The calculation MUST give these results:

  | # | Expected effort of the project | Rating | Own impact | Impact | Expected extra effort | Level |
  |---|--------------------------------|--------|------------|--------|-----------------------|-------|
  | 1 | 1000.0 MH | Possible, Major | – | 100 MH | 40.0 MH | High |
  | 2 | 1000.0 MH | Possible, Major | 120 MH | 120 MH | 48.0 MH | High |
  | 3 | 1000.0 MH | Rare, Severe | – | 250 MH | 12.5 MH | Medium |
  | 4 | 1000.0 MH | Likely, Minor | – | 10 MH | 7.0 MH | Low |
  | 5 | 1000.0 MH | Unlikely, Moderate | 0 MH | 0 MH | 0.0 MH | Low |
  | 6 | 1000.0 MH | not rated | 120 MH | 120 MH | none | none |
  | 7 | nothing estimated | Possible, Major | – | none | none | High |
  | 8 | nothing estimated | Possible, Major | 120 MH | 120 MH | 48.0 MH | High |

  The reserve of a project with risks 1 to 6 MUST be 107.5 MH, with 1 of 6 not rated.
- **FR-016**: Risks MUST NOT change an estimate, an expected effort or a range anywhere. The reserve MUST be shown separately and MUST NOT be added to
  them. Numbers MUST be shown and rounded as in feature 008 (FR-023), with expected extra effort and reserve treated like expected effort,
  the impact of the matrix like the end of a range, and an own impact as it was entered.
- **FR-017**: An (i) icon beside the reserve MUST open a note, with the text of [risk-texts.md](./risk-texts.md#note-beside-the-reserve), that says in plain
  words:
  - how the reserve is calculated,
  - that it averages over all risks, so a single large risk that happens can cost far more than the whole reserve,
  - that the usual ups and downs of the work belong in the optimistic and pessimistic numbers, and counting them here too would count them twice.

**Response**

- **FR-018**: The response MUST be one of these, or none. The explanations MUST be shown with the choice.

  | Response | Explanation |
  |----------|-------------|
  | Avoid | Change the plan so that it cannot happen. |
  | Reduce | Make it less likely or less harmful. |
  | Transfer | Let someone else carry it, such as a supplier or the client. |
  | Accept | Do nothing now and live with it if it happens. |

- **FR-019**: A response MUST NOT change the rating or any number. The section MUST tell members to lower the rating once a response has worked, and to
  add a response that takes effort as a work item.

**Links**

- **FR-020**: A risk MUST only be linked to a work item and a boundary of the same project. Any number of risks MAY be linked to the same one.
  When choosing one, results MUST be reachable and pickable by keyboard. Assistive technology MUST get the name of each result with the place it belongs
  to, the number of results, and that there are none.
- **FR-021**: Deleting a linked work item or boundary MUST keep the risk and remove the link. Undoing the delete MUST bring the link back unless the
  risk has another link of this kind by then, or was deleted too and the undos ran in the order of the deletes (see Edge Cases). This way of
  removing or returning a link MUST NOT refuse another member's edit of the risk.
- **FR-022**: The confirmation for deleting an area MUST say how many risks will lose their link; with none, it says nothing about risks.
  Until the number is known, the area MUST NOT be deletable, and a number that cannot be loaded MUST offer another try.
- **FR-023**: Duplicating a work item or a boundary MUST NOT copy its links to risks. Duplicating a risk MUST copy its own links.

**Sample data**

- **FR-024**: The "Test Project" seed MUST contain risks that fit the project, read as real and include the situations below. They are those of
  [seed-risks.md](./seed-risks.md), approved by the developer. The texts of the seed's card and dialog MUST mention risks.

  | # | Situation |
  |---|-----------|
  | 1 | At least 8 risks, with every likelihood, every impact, every level and every response |
  | 2 | A risk with only a text, and one with every detail |
  | 3 | A rated risk without an own impact, one with an own impact, one with an own impact of 0, and one with an own impact but no rating |
  | 4 | A risk linked to a work item, one to an assumption, one to both, and two risks linked to the same work item |
  | 5 | A text of exactly 500 characters and one of at most 40 |
  | 6 | A description of several paragraphs that scrolls in its popover |
  | 7 | Accented letters, an emoji and text that looks like markup |

**Test coverage**

- **FR-025**: The rules of FR-001 to FR-003, FR-008 to FR-010, FR-012 to FR-016, FR-020, FR-021 and FR-023 MUST have unit tests, including every cell of
  the matrix, every row of FR-015, every limit, and the order after each operation.
- **FR-026**: Every action on risks MUST have integration tests for success, edge cases, failures and access, as in feature 005 (FR-033), including links
  to entries of another project. So MUST the changed actions: deleting and restoring work items and boundaries, and deleting an area or a project.
- **FR-027**: The frontend MUST have automated tests for the list as for boundaries, and for the matrix by mouse and keyboard, own impact, response, links,
  the reserve with its missing ratings and estimates, failed stores keeping the typed text, the confirmation for deleting an area, and the
  explanation in Settings.
- **FR-028**: New reusable components MUST have workshop stories covering their states, including the matrix at phone width. The developer MUST approve
  them before pages use them.

### Key Entities

- **Project** (existing, feature 003): gains one ordered list of risks.
- **Risk**: text, position, optional description, rating, own impact, response, note about the response, and links, and a version marker that detects
  outdated edits. Belongs to one project and is deleted with it. Level and expected extra effort are calculated.
- **Work item** (existing, feature 005) and **Boundary** (existing, feature 010): each can be linked by any number of risks.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member adds ten risks using only the keyboard after the first click.
- **SC-002**: Rating a risk takes at most two actions from the list: opening its details and picking a cell. The same holds on a phone.
- **SC-003**: A member who sees the matrix for the first time rates five given risks in under 2 minutes, without help and without entering a number.
- **SC-004**: In 100 % of tested cases, the expected extra effort, the level and the reserve match FR-010 and FR-015.
- **SC-005**: In 100 % of tested cases, the numbers of work items, areas and the project total are the same with and without risks.
- **SC-006**: In 100 % of tested cases, undoing a delete restores the identical risk, except for links to entries that no longer exist, and undoing the
  delete of a linked entry restores the links to it, within the limits of FR-021.
- **SC-007**: In every tested failure (lost connection, refused change, risk deleted by someone else, ended session), the typed text is still on the screen.
- **SC-008**: In 100 % of tested cases a non-member cannot see or change risks.
- **SC-009**: With 500 risks, the section stays as responsive as feature 010 requires for 500 boundaries (SC-003 there).
- **SC-010**: Every operation can be completed with the keyboard alone and at phone width (about 360 points), with every text fully readable and no
  horizontal page overflow.

## Assumptions

- **"Assertions" in the request means boundaries**, which include the assumptions. Their list is the model for this one.
- **"Impact: fill yourself"** asks this spec to propose the impacts of the matrix. Names, shares and the percentages of the likelihoods are starting values chosen
  for this app, not taken from a standard. Every level has one number, because a calculation needs one.
- **The matrix measures impact as a share of the project**: the same four levels then work for 100 MH and for 10,000 MH. The price is that the number
  follows the estimate and is unknown until something is estimated.
- **The own impact replaces only the impact**: the likelihood has no other input, so a cell is always needed for a calculation.
- **The level ignores the own impact**: it repeats what the member picked. "Override in calculations" is read as MH numbers only.
- **The reserve is shown only in "Risks"**: a view of the whole project with all numbers is a planned feature of its own.
- **No range for the reserve**: a range of a few risks that either happen or do not would look more exact than it is. The note says so in plain words.
- **One link of each kind**: "work item or boundary" is read as either or both, because a risk often comes from an assumption and hits a work item.
- **The rating describes today**: there is no rating before and after the response.
- **A risk that is over is deleted**: statuses are out of scope.
- **Database**: new tables are added to the database project and published by the developer, per the constitution. No production data exists, so nothing is
  migrated. Projects in the local and test databases must be deleted before publishing; opening the section of an older project is not supported.
- **Changes to features 003 and 007**: the section menu gains a sixth section and the breadcrumbs its page.
- **Changes to features 004, 005 and 010**: the confirmation for deleting an area (FR-022), and deleting and undoing work items and boundaries (FR-021).
  Today a restored entry counts as a new one, so the links need explicit care. Following a link must bring its entry into view (User Story 6).
- **Changes to feature 008**: Settings gains a "Risks" part after "Estimation", without anything to save.
- **Changes to feature 006**: the seed gains risks (FR-024 there).
- **Dependencies**: projects and the section menu (003), areas (004), work items (005), the test project (006), breadcrumbs (007), the expected effort of
  the project (008), boundaries (010) and duplicating them (011).
- **Out of scope**: an overview matrix of all risks, sorting and filtering, creating a risk from an assumption, hints about risky work items, risks shown on
  work items or boundaries, risks in the context for AI, custom scales, effects on the calendar, statuses, owners, due dates, and export.
