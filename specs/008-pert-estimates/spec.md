# Feature Specification: PERT Estimates

**Feature Branch**: `008-pert-estimates`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "I am thinking about how to estimate the project. I am thinking about some future multiple techniques that could interact each other or the user could choose. I would start with PERT formula and add optimistic, most likely and pessimistic times to each work item as first estimation technique. Later I would add t-shirt sizing and story points. Can you write spec for PERT please? Additionally I would like numbers like 0.2 be project settings inputs."

## Clarifications

### Session 2026-12-23

- Q: Where do the numbers of the calculation, such as the correlation of 0.2, come from? → A: They are inputs in
  the project's Settings, with defaults.
- Q: How do members learn what these numbers mean? → A: Each setting has a description in plain words and links to
  relevant sources. The paper "Robust Default Correlation for Cost Risk Analysis" by Christian Smart, supplied by the
  user, is the source for the correlation.
- Q: In which order are the three numbers entered? → A: Optimistic, pessimistic, most likely. The member first thinks
  about the range and only then picks the most likely value within it. *Changed on 2026-12-26, see below.*
- Q: What do branches show? → A: The sums of what is below them, in grey and less visible than the numbers of leaves,
  not editable. They serve as an overview of deep trees.
- Q: Where are the numbers entered? → A: Quickly, in the row of the item, in evenly spaced columns next to its name. The
  name is shortened to make room. Each area begins with a table heading that says what the columns are for.
- Q: Do members see the formula? → A: Yes, in a collapsed part of the settings that shows how the calculation works
  without overwhelming them with math. The collapsible part is a reusable component.
- Q: How do members learn what a calculated number is, right where they see it? → A: An (i) icon beside it opens a small
  note, with links to the explanation in Settings where that helps.
- Q: The project's side menu leaves too little room for the three inputs on tablets in portrait and in half-screen
  windows. Do they get the phone layout? → A: No. On screens narrower than 1024 points the menu moves above the content,
  so the inputs stay in the row.
- Q: Does the table heading of an area stay visible while a long area is scrolled? → A: Yes. The inputs in the row have no
  visible labels, so the columns are easy to confuse.
- Q: When does the expected effort of a row change while its numbers are edited? → A: While typing, as soon as all three
  are valid. Totals follow when the member confirms.
- Q: In which unit is effort? → A: In man-hours, with at most 1,000 per number.
- Q: How does a member finish on a phone, whose keyboard may have no Enter and has no Escape? → A: With "Done" and
  "Cancel" below the inputs.

### Session 2026-12-26

- Q: In which order are the three numbers entered and shown? → A: Optimistic, most likely, pessimistic. It is the order people
  know from the PERT formula.
- Q: What happens when a source moves or disappears? → A: The app serves its own copy wherever the rights allow it, and links
  the original beside it. The same goes for every file the app links later, and for fonts. The book of McConnell is only
  linked, because it is on sale.
- Q: Where does the spread divisor enter the calculation? → A: The setting shows its formula with an example, and "How it is
  calculated" has a step of its own for it. Both say that the 6 in the formula of the expected effort is another one.

## Terms Used in This Spec

- **Project**, **member**, **Settings**: as defined in feature 003. **Area**: as defined in feature 004.
- **Work item** (shortened to **item**), **branch**, **leaf**, **level**, **Work items section**: as defined in
  feature 005.
- **Man-hour** (shortened to **MH**): the work one person does in one hour. All effort is in man-hours.
- **Estimate**: the three numbers a member enters for a leaf, always shown and entered in this order:
  - **Optimistic** (**O**): the effort if everything goes well.
  - **Most likely** (**M**): the effort the member considers the most probable.
  - **Pessimistic** (**P**): the effort if most things go wrong, short of a disaster.
- **Expected effort** (**E**): the one number calculated from an estimate, and the sum of such numbers.
- **Uncertainty**: how far the actual effort may lie from the expected effort, as a standard deviation in
  man-hours.
- **Range**: the lowest and highest effort of an area or the project at the chosen confidence, such as "19 to 31 MH
  at 80 %".
- **Estimation settings**: the three numbers of FR-019 that control ranges. Each project has its own.
- **Estimated leaf**: a leaf with a stored estimate. A leaf without one is **not estimated**, which is not the same
  as an estimate of 0.
- **Kept estimate**: the estimate of an item that was a leaf and is now a branch. It is stored but not counted.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who have broken its work down (feature 005) and now
estimate it. They enter tens to hundreds of estimates, often in one sitting, and then read the totals.

### User Story 1 - Estimate items quickly (Priority: P1)

A member opens "Work items", clicks the optimistic number of a leaf and types three numbers. The expected effort
appears beside them. Enter leads to the next leaf, so the member works through the list without the mouse.

**Why this priority**: Every other part of the feature needs these numbers. With this story alone, each item
already has an expected effort.

**Independent Test**: In a project with ten leaves, estimate all of them using only the keyboard after the first
click, reload, and see the same numbers and the expected effort of each.

**Acceptance Scenarios**:

1. **Given** a leaf without an estimate, **When** its row is shown, **Then** the O, M, P and E columns show that
   nothing is entered, and none of them shows 0.
2. **Given** a leaf, **When** the member clicks O, P or M, or focuses it and presses Enter, **Then** all three
   become inputs in the same place, and neither the row nor its neighbors move. The chosen one has focus; on a leaf
   without an estimate it is always O, the first one. A number already there is selected, so typing
   replaces it.
3. **Given** the open inputs, **When** the member enters O 1, M 2 and P 6 and presses Enter, **Then** the estimate is
   stored, E shows 2.5, and the inputs of the next visible leaf open with focus on O, without waiting for the
   store to finish. After the last visible leaf the inputs close. **When** nothing was changed or entered, Enter leads
   on in the same way and stores nothing.
4. **Given** the open inputs, **When** the member moves from O to M to P, **Then** nothing is stored yet, and E shows the
   result as soon as all three numbers are valid. Until then it shows that there is none.
   **When** focus leaves the three inputs, **Then** the estimate is stored.
5. **Given** the open inputs, **When** the member presses Escape, **Then** the stored numbers and their E return and the
   inputs close.
6. **Given** only one or two filled inputs, **When** the member presses Enter or focus leaves them, **Then** nothing
   is stored, the typed numbers stay in the row marked as not saved, and a message asks for the missing ones. After
   Enter, focus moves to the first missing number instead of the next leaf.
7. **Given** O 5, M 3 and P 8, **When** the member confirms them, **Then** nothing is stored, the numbers stay, and a
   message says that the most likely effort must be between 5 and 8. **Given** O 8 and P 5, the message says that the
   pessimistic effort cannot be below the optimistic one. After Enter, focus moves to the number the message is about.
8. **Given** a leaf with an estimate, **When** the member empties all three inputs and confirms, **Then** the
   estimate is removed and the leaf is not estimated.
9. **Given** an estimate that fails to store, **When** the failure is reported, **Then** the typed numbers stay in
   the row, marked as not saved, with a retry.
10. **Given** an expanded area with items, **When** it is shown, **Then** a table heading between the area's heading and
    its first item names the columns: "Work item", "Optimistic", "Most likely", "Pessimistic" and "Expected", and says
    that the numbers are man-hours. **When** the member scrolls through the area, **Then** the table heading stays visible
    at the top of the screen until the area ends.
11. **Given** a table heading, **When** the member points at, focuses or taps the (i) icon of a number column, **Then** a
    small note says what the column means and what it shows on a branch. The note of "Expected" also shows the formula.
12. **Given** an item with a long name, **When** its row is shown, **Then** the name is cut off with an ellipsis and the
    number columns keep their place and width. The full name is available as in feature 005.

---

### User Story 2 - See what the work adds up to (Priority: P1)

A member sees the sums of every branch, the expected effort of every area and the whole project, and how many
leaves still have no estimate.

**Why this priority**: The sum is the reason to estimate single items. A sum that hides missing estimates would look
finished while being too low.

**Independent Test**: Estimate some leaves on several levels in two areas, add the expected efforts by hand, and
compare them with the branches, areas and project. Count the leaves without an estimate and compare that too.

**Acceptance Scenarios**:

1. **Given** a branch with estimated leaves below it, **When** its row is shown, **Then** each of O, M, P and E is the
   sum of that number over all estimated leaves in its subtree. A branch above leaves of 1 / 2 / 6 and 2 / 3 / 5 shows
   3, 5, 11 and an E of 5.7.
2. **Given** an area, **When** its heading is shown, **Then** it shows the area's expected effort, also while the
   area is collapsed.
3. **Given** the section, **When** it is shown, **Then** the project's expected effort is shown above the areas.
4. **Given** 40 leaves in the project of which 12 are not estimated, **When** the project total is shown, **Then** it
   says "12 of 40 not estimated". Areas and branches say the same about their own leaves.
5. **Given** a branch, area or project without any estimated leaf, **When** its total is shown, **Then** it says that
   nothing is estimated and does not show 0. An area or a project without items shows no total at all.
6. **Given** a change that affects a total, **When** the member confirms it, **Then** the totals of the branches above
   it, the area and the project follow without a reload and without waiting for the store. **When** the store fails,
   **Then** the totals count the stored estimate again.
7. **Given** a branch between leaves, **When** the list is shown, **Then** the sums of the branch are grey and stand
   out less than the numbers of the leaves. **When** the member clicks one, **Then** no input opens.
8. **Given** a tree with several levels, **When** the member collapses its branches, **Then** their sums stay visible and
   give an overview of the tree.

---

### User Story 3 - Rearrange without losing estimates (Priority: P1)

A member splits an estimated item into smaller ones, moves, duplicates or deletes items, and undoes a mistake. No
estimate disappears on the way.

**Why this priority**: Items are restructured while they are estimated. An undo that brings back the names but not
the numbers would destroy work, so this ships together with the first estimates.

**Independent Test**: Estimate a leaf, add a child to it, delete the child, and see the original estimate. Then
delete, undo, duplicate and move an estimated branch and compare all numbers.

**Acceptance Scenarios**:

1. **Given** a leaf with an estimate, **When** its first child is stored, **Then** its own estimate becomes a kept
   estimate, is no longer counted, and E shows the sum of its children.
2. **Given** a branch with a kept estimate, **When** the member points at, focuses or taps its E, **Then** it says
   what the kept estimate is and that it counts again once the item has no children.
3. **Given** a branch with a kept estimate, **When** its last child is deleted or moved away, **Then** the item is a
   leaf again and shows and counts that estimate.
4. **Given** a deleted item, **When** the member chooses "Undo", **Then** its subtree returns with all estimates,
   including kept ones.
5. **Given** an item, **When** it is duplicated, **Then** the copy and everything under it have the same estimates,
   including kept ones, and changing the copy does not change the original.
6. **Given** an item, **When** it is moved under another parent or into another area, **Then** its subtree keeps its
   estimates and the totals of the old and the new place are updated.

---

### User Story 4 - Know how certain a total is (Priority: P2)

A member reads the project total as a range: "750.0 MH expected, 606 to 894 MH at 80 %". They can tell others how
certain the number is instead of promising a single one.

**Why this priority**: A single number invites a false promise. The totals of User Story 2 are usable without
ranges, so this comes second.

**Independent Test**: Enter the examples of FR-018, one after the other, and compare the ranges with the table.

**Acceptance Scenarios**:

1. **Given** an area with estimated leaves, **When** its heading is shown, **Then** it shows the range next to the
   expected effort. The project total does the same and also names the confidence.
2. **Given** ten leaves estimated 1 / 2 / 6 (O / M / P) and default settings, **When** the total is shown, **Then** it
   reads 25.0 MH with a range of 19 to 31 MH. It is not 10 to 60, the sums of all optimistic and all pessimistic
   efforts.
3. **Given** a total with leaves that are not estimated, **When** its range is shown, **Then** the number of leaves not
   estimated stands beside it, and its note says that the range covers the estimated leaves only.
4. **Given** the total of an area or the project, **When** the member points at, focuses or taps its (i) icon, **Then** a
   small note says in plain words what the range means, that items without an estimate are not included, and which
   settings are in use. The note of the project also says that the ranges of areas do not add up to its range.
5. **Given** that note, **When** the member follows "Estimation settings" or "How it is calculated", **Then** Settings
   opens at that place. "How it is calculated" is then already open.

---

### User Story 5 - Tune the calculation in Settings (Priority: P2)

A member opens the project's Settings and changes the correlation from 0.2 to 0.4, because one small team does all
the work. All ranges of the project follow.

**Why this priority**: The defaults give usable ranges. Teams that know how reliable their estimates are need to
adjust them.

**Independent Test**: Change each setting on its own, save, and see the ranges change as FR-018 describes while every
expected effort stays the same. Another project is not affected.

**Acceptance Scenarios**:

1. **Given** a new project, **When** a member opens Settings, **Then** an "Estimation" part between the name and
   "Delete project" shows the correlation 0.2, the spread divisor 6 and the range confidence 80 %.
2. **Given** each setting, **When** it is shown, **Then** a text in plain words says what the number means, how to
   choose it and whether a higher value makes ranges wider or narrower, with an example and its sources.
3. **Given** a changed setting, **When** the member saves, **Then** a message confirms it as for the name (feature 003),
   all ranges of this project use it, the entered estimates and every expected effort stay as they were, and other
   projects do not change.
4. **Given** a value outside the allowed limits or an empty field, **When** the member saves, **Then** nothing is
   stored and the field says what is allowed.
5. **Given** changed settings, **When** the member chooses "Use defaults", **Then** the fields show the defaults,
   which are stored only after "Save".
6. **Given** unsaved changes, **When** the member switches section or leaves the project, **Then** they are warned as
   in feature 003.
7. **Given** settings another member changed since the page was opened, **When** the member saves, **Then** the save
   is refused, the typed values stay, and the member can load the current ones.
8. **Given** unsaved changes, **When** the member follows a source, **Then** it opens in a new tab and the typed values
   stay.
9. **Given** the "Estimation" part, **When** it is shown, **Then** "How it is calculated" is a single collapsed line.
   **When** the member opens it by mouse, touch or keyboard, **Then** the formula and an example worked out step by step
   appear below it, and typed values in the settings stay.

---

### User Story 6 - Estimate on a phone (Priority: P3)

A member checks or corrects an estimate on a phone.

**Why this priority**: Estimating is desktop work. A phone is for reading totals and small corrections.

**Independent Test**: At a width of 360 points, read the totals, open an estimate on level 8, change it, and check
that the page never scrolls sideways.

**Acceptance Scenarios**:

1. **Given** a phone width, **When** the list is shown, **Then** every row shows its name and E, the O, M and P columns
   are hidden, and the table heading of each area names the two columns shown.
2. **Given** a leaf on a phone, **When** the member taps its E or chooses "Estimate" among the row's actions,
   **Then** labelled O, M and P inputs unfold below the row, as the description does, and follow the rules of User
   Story 1.
3. **Given** a phone, **When** the inputs open, **Then** the keyboard for decimal numbers is offered.
4. **Given** the open inputs on a phone, **When** the member taps "Done", **Then** the estimate is stored and the inputs
   close, as when focus leaves them. **When** the member taps "Cancel", **Then** nothing is stored and the stored numbers
   return, as with Escape.

---

### Edge Cases

- **Zero**: 0 is a valid effort. An estimate of 0, 0 and 0 means "no work needed" and counts as estimated.
- **Three equal numbers**: valid. The leaf has no uncertainty and does not widen the range.
- **Decimal separator**: "0,5" and "0.5" are the same number, in estimates and in the settings. Numbers are always shown
  with a point and without a thousands separator. Typed thousands separators, signs, units and other text are refused
  with a message.
- **More decimals than allowed, or above the limit**: refused with a message. The number is never rounded or cut
  silently.
- **Range below zero**: with few items and wide spreads the calculated low end can be negative; 0 is shown instead.
- **Range without a width**: when all estimated leaves have three equal numbers, both ends are the same. The range is
  shown all the same, such as "12 to 12 MH".
- **Very large sums**: 1,000 leaves of 1,000 MH add up to 1,000,000 MH. Such sums fit their column without being cut off
  (FR-023).
- **Rounding**: totals are calculated from exact values and rounded only for display. A shown total can therefore
  differ by a tenth or more from the sum of the shown numbers.
- **Collapsed branches**: Enter skips leaves hidden in collapsed branches and areas. They still count in the totals.
- **New item or copy not stored yet**: it cannot be estimated until it is stored, as with the other actions of
  feature 005. The estimates of a copy count in the totals at once.
- **Duplicating or deleting an item whose typed numbers are not stored**: copies and undo use the last stored estimate.
- **Leaf becomes a branch while its estimate is being typed**: the store is refused, because only leaves are
  estimated. The typed numbers stay, with the reason, until the member discards them.
- **Item deleted by another member while its estimate is being typed**: the typed numbers stay visible with the note
  of feature 005. When the member saves the item as a new one, they are used if they form a valid estimate.
- **Estimate changed by another member**: a change based on an outdated estimate is refused, the typed numbers stay,
  and the member can load the latest ones. Someone changing the item's name, description or place in the meantime is
  not a conflict.
- **Estimates or settings changed by other members**: totals and ranges show them with the next refresh, as other changes
  of feature 005.
- **List refreshed while typing**: open inputs stay open with their text, as in feature 005.
- **Answer lost, session ended, access lost, project deleted**: as in feature 005.
- **Area share total not 100 %**: has no effect here. No calculation of this feature uses the shares.

## Requirements *(mandatory)*

### Functional Requirements

**Estimates**

- **FR-001**: A member MUST be able to give a leaf an estimate, replace it and remove it. An estimate consists of O,
  M and P in man-hours and MUST be stored and removed as a whole, never in parts.
- **FR-002**: Each number MUST be from 0 to 1,000 with at most two decimals, and O ≤ M ≤ P MUST hold. A refusal MUST
  name the rule that was broken.
- **FR-003**: Only leaves MAY be estimated. The numbers of a branch MUST NOT be editable, MUST NOT look editable, and
  MUST be skipped when Enter leads to the next leaf. An attempt to estimate a branch MUST be refused.
- **FR-004**: When an estimated leaf becomes a branch, its estimate MUST be kept but MUST NOT count in any number or
  in the number of estimated leaves. When the item becomes a leaf again, the estimate MUST count again unchanged.
  Until then it MUST NOT be changed or removed.
- **FR-005**: Duplicate, delete with undo, and move (feature 005) MUST preserve all estimates of the subtree,
  including kept ones.
- **FR-006**: An estimate change based on an outdated estimate MUST be refused. It MUST NOT conflict with changes to
  the item's name, description or place, nor with estimates of other items, nor with the member's own earlier
  changes.
- **FR-007**: Only members of the project MAY see and change estimates and estimation settings, under the same access
  and forgery-protection rules as work items (feature 005, FR-008).
- **FR-008**: Every estimate change MUST carry an idempotency key as in feature 005 (FR-038).

**Entering estimates**

- **FR-009**: Every row MUST show the columns O, M, P and E, in this order, in the same line as the name, between the
  name and the actions, in the column grid of feature 005 (FR-013). The four columns MUST have the same width and
  spacing in every row, on every level and in every area. When space is short, the name MUST be shortened, not the
  columns. The name MUST keep at least 80 points on level 8. To make room, the row actions MAY gather in their menu
  and the indentation MAY shrink, as on a phone. This holds from a list width of 640 points at the
  default text size, and larger text needs a wider list in proportion; FR-012 covers narrower lists. Row height MUST
  stay within feature 005 (FR-011).
- **FR-040**: On screens narrower than 1024 points, the section menu of a project MUST stand above the content in every
  section, as it does on phones. The list is then wide enough for FR-009 on a tablet in portrait (768 points) and in a
  browser window that fills half of a 1920-point screen.
- **FR-035**: Every expanded area with items MUST begin with a table heading as in User Story 1 (scenarios 10 and 11),
  whose names stand exactly above their columns. A collapsed area and an area without items MUST NOT show it. Assistive
  technology MUST get it as the heading of the columns. While an area is scrolled, its table heading MUST stay visible
  at the top of the screen until the area ends. It MUST NOT cover the row that has keyboard focus.
- **FR-010**: O, M and P of a leaf MUST be editable in its row as one group, as in User Story 1 (scenarios 2 to 8). They
  MUST look like inputs before they are clicked, also when empty, and one click MUST be enough to type. The order O, M,
  P MUST be the same for columns, keyboard, assistive technology and the inputs on a phone. Consecutive leaves MUST be
  estimable with the keyboard alone, without waiting for the previous one to be stored. The E of a leaf MUST always
  belong to the numbers visible in its row, also while they are typed or could not be stored. When they are incomplete or
  break a rule, E MUST show no number.
- **FR-011**: Typed numbers MUST never be lost silently. The rules of feature 005 for failed stores, leaving the page
  and an ended session (FR-027, FR-039) MUST apply to them.
- **FR-012**: In a list narrower than 640 points, rows MUST show E, and O, M and P MUST be edited below the row as in
  User Story 6. The name MUST keep at least 80 points of width on level 8 at 360 points (feature 005, FR-013); a row
  MAY take a second line for this.

**Calculation**

- **FR-013**: The expected effort of an estimated leaf MUST be E = (O + 4 × M + P) / 6. Its uncertainty MUST be
  (P − O) / spread divisor.
- **FR-014**: The expected effort of a branch, an area and the project MUST be the sum of the expected effort of all
  estimated leaves in it. A branch MUST also show the sums of O, of P and of M of the same leaves. Totals MUST include
  confirmed changes that are still being stored. They MUST NOT include typed numbers that are not confirmed, break a rule
  or failed to store; the stored estimate of that leaf keeps counting.
- **FR-015**: Every total MUST say how many of its leaves are not estimated when there are any, in text and not by
  color alone. On a branch row, a mark whose text appears on hover, focus and tap is enough. A total without any
  estimated leaf MUST say that nothing is estimated instead of showing 0; a branch shows "–" in its four columns and says
  it with the same mark. A kept estimate MUST have a sign of its own that differs from this mark, because it needs no
  action. An area and a project without items MUST NOT show a total.
- **FR-016**: The uncertainty of an area and of the project MUST be calculated from all their estimated leaves:
  uncertainty² = (1 − c) × (sum of the squared uncertainties of the leaves) + c × (sum of the uncertainties of the
  leaves)², where c is the correlation. How the leaves are nested MUST NOT change the result.
- **FR-017**: The range MUST run from E − k × uncertainty, but at least 0, to E + k × uncertainty, where k follows
  from the range confidence: 0.674 for 50 %, 1.282 for 80 %, 1.645 for 90 % and 1.960 for 95 %. Areas and the project
  MUST show it. Branches and leaves do not show a range. The sum of all optimistic and the sum of all pessimistic
  efforts MUST NOT be shown as the range of an area or the project. The explanation of the O and P columns MUST say
  that on a branch they mean "everything goes well" and "most things go wrong" for all items at once, which is unlikely.
- **FR-018**: The calculation MUST give these results:

  | # | Estimated leaves (O / M / P) | Correlation | Divisor | Confidence | E | Uncertainty | Range |
  |---|------------------------------|-------------|---------|------------|---|-------------|-------|
  | 1 | One 1 / 2 / 6 | 0.2 | 6 | 80 % | 2.5 | 0.83 | 1.4 to 3.6 |
  | 2 | Ten 1 / 2 / 6 | 0.2 | 6 | 80 % | 25.0 | 4.41 | 19 to 31 |
  | 3 | Ten 1 / 2 / 6 | 0 | 6 | 80 % | 25.0 | 2.64 | 22 to 28 |
  | 4 | Ten 1 / 2 / 6 | 1 | 6 | 80 % | 25.0 | 8.33 | 14 to 36 |
  | 5 | Ten 1 / 2 / 6 | 0.2 | 2.6 | 80 % | 25.0 | 10.18 | 12 to 38 |
  | 6 | Ten 1 / 2 / 6 | 0.2 | 6 | 95 % | 25.0 | 4.41 | 16 to 34 |
  | 7 | 300 times 1 / 2 / 6 | 0.2 | 6 | 80 % | 750.0 | 112.55 | 606 to 894 |
  | 8 | 1 / 2 / 6, 0.5 / 1 / 1.5, 3 / 3 / 3, 0 / 0 / 0 | 0.2 | 6 | 80 % | 6.5 | 0.88 | 5.4 to 7.6 |
  | 9 | One 0 / 0 / 6 | 0.2 | 6 | 80 % | 1.0 | 1.00 | 0.0 to 2.3 |

**Estimation settings**

- **FR-019**: Each project MUST have these settings. A new project MUST start with the defaults.

  | Setting | Meaning | Default | Allowed | A higher value makes ranges |
  |---------|---------|---------|---------|-----------------------------|
  | Correlation between items | How much items tend to overrun together, for example because the same team does them. 0: each on its own; 1: all at once | 0.2 | 0 to 1, at most two decimals | wider |
  | Spread divisor | How reliably the actual effort lands between O and P | 6 | 1 to 6, at most one decimal | narrower |
  | Range confidence | How likely the actual effort is to land in the shown range, if the estimates are right | 80 % | 50, 80, 90 or 95 % | wider |

- **FR-020**: Each setting MUST show a description of what the number means, guidance on choosing a value, an example
  of its effect and its sources, with exactly the texts of [settings-texts.md](./settings-texts.md). They MUST be
  visible without a further action, unlike the formula of FR-036, and MUST be understandable without knowledge of
  statistics. Assistive technology MUST get the description together with its field.
- **FR-036**: The "Estimation" part MUST contain a section "How it is calculated" with the text of
  [settings-texts.md](./settings-texts.md), which is collapsed whenever Settings opens, unless a link led to it. It
  MUST start with the formula of one item and an example, and give the rule for combining uncertainties last. It MUST say
  where each of the three settings enters the calculation, and that the 6 of the expected effort is not the spread divisor.
  Formulas MUST use the words shown on the page instead of symbols such as O or σ, and MUST wrap on a phone.
- **FR-037**: The collapsible section MUST be a reusable component with a title and any content. Its title MUST work as a
  button for mouse, touch and keyboard, show whether the section is open without relying on color, and tell assistive
  technology the same. It MUST respect the reduced-motion setting. The developer approves it in the workshop before it is
  used.
- **FR-033**: Sources MUST be links that open in a new tab and show author, title and year, so a source can still be
  found when its address stops working. Where a source disagrees with a default, the text MUST say so. The application
  MUST serve its own copy of a document wherever the rights allow it: the title then opens the copy, at the page the text
  names, and a second link "Original" opens the publisher's address. A document that is sold or whose notice forbids copies
  MUST only be linked. The origin and the rights of each copy MUST be recorded beside it. The same applies to every file the
  application links or loads, fonts included.
- **FR-021**: The settings MUST be edited in an "Estimation" part of the project's Settings, with its own "Save" and
  "Use defaults" actions, as in User Story 5. Saving them MUST NOT conflict with a change of the project's name,
  description, areas or work items, and MUST be confirmed with a message as for the name.
- **FR-022**: A change of the settings MUST affect all ranges of the project from then on, and MUST NOT change any
  stored estimate or expected effort.

**Showing numbers**

- **FR-023**: O, M and P, their sums and the settings MUST be shown without trailing zeros and with at most two decimals.
  E MUST be shown with one decimal. The ends of a range MUST be whole man-hours when the expected effort is shown as
  10.0 MH or more, and have one decimal below that. Sums and expected efforts of 10,000 MH or more MUST be shown in whole
  man-hours, so they fit their column. Halves round up. Calculations MUST NOT use rounded numbers.
- **FR-024**: The area heading MUST show expected effort, range and missing estimates while expanded and collapsed,
  such as "490.0 MH", "406 to 574 MH" and "2 of 22 not estimated".
  The project total MUST be shown above the areas with the same facts and the confidence. The E of area headings MUST
  line up with the E column where all four columns are shown.
- **FR-038**: An (i) icon MUST stand beside every place that shows or names a calculated result: each number column of the
  table heading, the total of each area and the total of the project. It MUST open a small note with the text of
  [settings-texts.md](./settings-texts.md) on hover, focus and tap. Rows MUST NOT have such an icon, so they stay slim and
  their (i) icon keeps meaning "description" (feature 005, FR-019). On touch input, the icons MUST be at least 44 by 44
  points. Where O, M and P are hidden (FR-012), their three notes are not offered.
- **FR-039**: Notes on "Expected" and on totals MUST link to the explanation in Settings, as in User Story 4 (scenario 5).
  The links MUST be reachable by mouse, touch and keyboard while the note is open. Following one MUST move focus to the
  explanation, and MUST ask first when typed text is not stored (feature 005, FR-027).
- **FR-034**: The sums of a branch MUST be grey, with a lower contrast than the numbers of leaves, in the same columns.
  They MUST keep a contrast of at least 4.5:1 on the background tint of branches. Being a sum MUST also be clear without
  color: assistive technology MUST get it as text. The sums MUST be shown whether the branch is expanded or collapsed.
- **FR-025**: Assistive technology MUST get the full name of each column with its number, and MUST announce failures
  and refusals. Successful stores and changed totals are not announced, because they would interrupt fast entry.

**Later techniques and sample data**

- **FR-026**: Totals of expected effort and ranges MUST depend only on the expected effort and the uncertainty of each
  leaf, never directly on O, P or M, so a later technique only has to provide those two numbers. The sums of O, M and P
  on branches belong to this technique alone.
- **FR-027**: Expected effort, uncertainty, range and number of missing estimates of areas and the project MUST be
  available to later features, such as reports, and MUST be the same wherever they are shown.
- **FR-028**: The "Test Project" seed MUST be extended (feature 006, FR-024) with these situations: an area with all
  leaves estimated, one with some and one with none; a branch with missing estimates below it; a branch with a kept
  estimate; an estimate of 0 / 0 / 0; one with three equal numbers; one with two decimals; one whose P is at least
  five times its M; and an estimated leaf on level 8. Its settings MUST be the defaults.

**Test coverage**

- **FR-029**: The rules of FR-001 to FR-006, FR-013 to FR-019 and FR-022 MUST have unit tests, including every row of
  the table in FR-018, the limits, and the same leaves nested in different ways.
- **FR-030**: Every endpoint this feature adds or changes MUST have integration tests for success, edge cases,
  failures and access, as in feature 005 (FR-033).
- **FR-031**: The frontend MUST have automated tests for entering estimates with the keyboard, incomplete and wrongly
  ordered numbers, removing an estimate, failed stores keeping the numbers, totals with missing estimates, branch sums
  that cannot be edited, the kept estimate, undo and duplicate with estimates, the phone inputs, and the settings with
  their texts, source links and collapsed formula, and the notes with their links.
- **FR-032**: New reusable components MUST have workshop stories covering their states.

### Key Entities

- **Work item** (existing, feature 005): gains an optional estimate.
- **Estimate**: optimistic, most likely and pessimistic effort in man-hours, and a version marker that detects outdated
  changes. Belongs to one work item. Expected effort and uncertainty are calculated from it.
- **Estimation settings**: correlation, spread divisor and range confidence of one project, with a version marker.
- **Total**: expected effort, uncertainty, range, number of leaves and number of leaves without an estimate, for an
  area or the project. A branch has the sums of O, M, P and E and the same two counts. Calculated, never entered.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member enters 20 prepared estimates in under 3 minutes, without using the mouse after the first click.
- **SC-002**: In 100 % of tested cases, totals and ranges match the table in FR-018.
- **SC-003**: Totals show a confirmed change within 1 second, without a reload, under the conditions of SC-004.
- **SC-004**: With 1,000 items in a project, 800 of them estimated leaves, the section still meets feature 005
  (SC-004): usable within 2 seconds, and typing responds within 0.1 second, measured as described there. At
  least 20 rows are still visible at once (feature 005, SC-003), with the table heading in view.
- **SC-005**: In 100 % of tested cases, undo, duplicate, move, and a leaf becoming a branch and a leaf again preserve
  every estimate.
- **SC-006**: In every tested failure (lost connection, refused change, item deleted by someone else), the numbers the
  member typed are still on the screen.
- **SC-007**: In 100 % of tested cases, a change of the estimation settings leaves every expected effort the same.
- **SC-008**: In every tested project with leaves that are not estimated, the project total says how many.
- **SC-009**: Every operation can be completed with the keyboard alone and at phone width (about 360 points), with no
  horizontal page overflow. O, M, P and E and their headings line up across all levels and
  areas where they are shown.
- **SC-010**: In 100 % of tested cases a non-member cannot see or change estimates or estimation settings.
- **SC-012**: Changing one number of an existing estimate takes one click, typing and Enter where the inputs are in the
  row.
- **SC-011**: Each of the three settings shows a description, guidance, an example and at least one source. Before
  release, a person has opened every source link, copies and originals, and it led to the named document.

## Assumptions

- **Taken from the recommendation**: storing the three numbers together, never counting a missing estimate as 0,
  keeping the estimate of a leaf that becomes a branch, showing ranges on areas and the project, and the calculation
  with a correlation were proposed on 2026-12-23. The user then asked for this spec.
- **Which numbers are settings**: the correlation, the divisor and the confidence. The weights 1, 4 and 1 of the PERT
  formula are fixed, because they define the technique and changing them would change every expected effort.
- **Why a correlation**: treating items as independent makes large totals look far too certain. The 300 items of
  FR-018 would get 731 to 769 MH instead of 606 to 894.
- **Why 0.2**: it is a common rule of thumb and the value the user named. It is the lowest of the published
  recommendations: the US Joint Agency handbook uses 0.3, and Smart's paper recommends 0.63 when nothing else is known.
  The text of the setting says so. All of them come from space and defence projects, not software.
- **Why a divisor of 6**: it is the textbook PERT value. People's ranges are usually too narrow, so experienced teams
  will lower it. The setting exists for them.
- **Which sources are copied**: decided by the user on 2026-12-26. The guide of the US government may be reproduced
  freely. The papers of Smart and Jørgensen carry no notice and no licence; their publishers offer them for free. The paper
  of 1959 is sold by its publisher, as is the book, so both are only linked. The user's document is the same file as the
  public one at the linked address.
- **Approximation**: ranges assume that totals are spread evenly around the expected effort. For a few items with very
  uneven numbers the range is rough; for example, its low end can lie below the sum of the optimistic efforts.
- **Order O, M, P**: the PERT formula is usually written in this order, from the lowest to the highest number. The first
  version asked for the range first, so that the most likely value does not narrow it; the user preferred the familiar order.
- **Enter continues with the next leaf**: this differs from renaming, where Enter closes the input, because estimates
  are usually entered down the list.
- **One icon per total**: expected effort, range and missing estimates of a total share one (i) icon, because they stand
  together and three icons in one line would distract.
- **Phones are the exception**: four columns with inputs large enough for a finger do not fit beside a name at 360
  points, so there the inputs open below the row. With the menu above the content (FR-040), this affects screens and
  windows narrower than about 700 points. Everywhere else the inputs are in the row.
- **No "Cancel" on tablets**: where the inputs are in the row, there is no room for buttons. Without a key for Escape, a
  member types the old number again.
- **No notes on O, M and P on a phone**: the inputs there have full labels, and a phone is for small corrections.
- **No undo for changed or removed estimates**: three short numbers are retyped in seconds, and removing them takes
  emptying all three.
- **Limits**: 1,000 MH per number is about 125 working days of one person; larger work is split into items. Two decimals
  are a chosen default. The limit is part of the database, so changing it needs a publish.
- **Who may change settings**: every member, as with everything else in a project. Access rights come with a later
  feature.
- **No history**: earlier estimates and settings are not kept.
- **No data migrations**: no production data exists. The developer publishes the database changes, per the
  constitution. Local projects created before this feature are deleted first.
- **Settings saved at the same instant as a new project name**: the change of the name can be refused, as it already can
  be next to a change of the areas. The typed name stays. The user accepted this on 2026-12-23.
- **Changes to feature 003**: the section menu becomes a left column from a screen width of 1024 points instead of 768
  (FR-040), and Settings gains a second part with its own "Save".
- **Changes to feature 005**: undo and duplicate also cover estimates, the row gains four columns, areas gain a table
  heading, area headings gain totals, and its open question about the estimate of a leaf that becomes a branch is
  answered by FR-004.
- **Dependencies**: project Settings and the unsaved-changes handling (feature 003), areas (feature 004), work items,
  in-place editing and undo (feature 005), the test project (feature 006), the design system (feature 001).
- **Out of scope**: T-shirt sizes, story points, choosing or comparing techniques, checking totals against the area
  shares, recording actual effort, calibration from past projects, calendar time, costs, estimates by several people
  for one item, reports and export.
