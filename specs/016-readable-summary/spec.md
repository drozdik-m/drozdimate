# Feature Specification: Readable Summary and Numbers

**Feature Branch**: `016-readable-summary`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "Make the dashboard more readable. The stuff feels crammed, for example the TODO besides final number. Items in lists look the same. Numbers like 123456 are hard
to read. I would like to have numbers in format 12,345.12 (add separators). Add a general solution for displaying numbers, we may have localization in the future and for example Czech
people use different formatting. The sections look monotone, I prefer to distinct the sections, so I can quickly see what is what."

The design was agreed on 2026-12-30 in a [mockup](https://claude.ai/artifact/BxczzeAZV9WBx92SvUX1mH) (private to the developer). This spec describes everything that matters from it.

Copies of the mockup are in this folder. They show the design as it was agreed, before the reviews changed parts of it (see [Clarifications](#clarifications)):

- the page [before this feature](./mockup/before.png)
- the proposal [on a wide screen](./mockup/proposal.png), [on a phone](./mockup/proposal-phone.png) and [as a page](./mockup/proposal.html), whose buttons do nothing
- the [details](./mockup/details.png): cells with many risks, and the number formats

## Clarifications

### Session 2026-12-30

- Q: How are the sections told apart? → A: By a dark icon beside each heading and by space. No lines between sections and no colored bands.
- Q: Which parts get the background of the to-do list? → A: Also the widest estimates and the costliest risks, because all three are guidance. The total rows keep their beige highlight.
- Q: What does a boundary show on the Summary? → A: Its text and the "Outdated source" badge. No description icon and no source link.
- Q: How many dots does a cell of the matrix show? → A: One for each risk, up to five. From the sixth risk on, five dots and a highlighted "+".
- Q: Do input fields show thousands separators? → A: No. A comma can also be a decimal sign there.
- Q: Where does a member find what a likelihood or an impact of the matrix means? → A: In the note behind the (i) icon of the matrix, as in the mockup.
- Q: Do numbers written into explanation texts, such as "0.83 MH" in an example, follow the number format? → A: They are part of the text. The app is all in English now, and they change when the text is
  translated.
- Q: What does a field say when someone types "1,000" but it allows at most 100? → A: Its own message about the limit. The message about separators appears only when following it helps.
- Q: How does the note of the matrix explain the "+"? → A: "Each dot is one risk, and a + means more than five."
- Q: What are the (i) icons of the renamed parts called for screen readers? → A: Like their headings, such as "About Widest estimates".
- Q: Does the number format become a rule for later features? → A: Yes, as a short rule in the constitution. The developer approves its text.
- Q: Does the table say by how many points an area is off its target? → A: No. The share, the target and the badge are clear enough, and the row stays short (review C1e).
- Q: How do the axes of the matrix look? → A: Like in the matrix that picks a rating: dark labels "Likelihood" and "Impact", and headings with the explanation of each step. The effort of each impact is highlighted, and the dots stand above the level (review C1h).
- Q: How do the rows of the boundaries look? → A: Like the rows in Boundaries, but on the background of the page, because white is too strong here (review C1i).
- Q: Does Widest estimates explain its bar? → A: No. The bar is clear without the sentence.
- Q: Where is the Summary in the menu, and what opens with a project? → A: The Summary is the first section, and it opens with the project.

## Terms Used in This Spec

- All terms of feature 015, among them **Summary**, **final numbers**, **to-do**, **actual share**, **gap**, **MH** and **MD**.
- **Number format**: the thousands separator and the decimal sign of a language. English writes 12,345.12, and Czech 12 345,12 with spaces that do not break.
- **Guidance background**: the beige ground of the to-do list. It marks parts that say what to look at next, not facts of the estimate.
- **Wide screen**: a part of the page has at least 768 points of width, as in feature 015 (FR-022). Below that, it is laid out for a phone.
- **Area without effort**: an area without any estimated work item, also when it has no work items at all. An area estimated with 0 MH has effort numbers and is not one.
- **Widest estimates**: the work items that stand out by feature 015 (FR-013). **Costliest on average**: the risks that stand out by feature 015 (FR-014).

## Layout

From top to bottom, each part over the full width:

1. Heading "Summary", with the switch between MH and MD
2. **Final numbers**: the two numbers, and beside them on a wide screen, else below, the table **If risks happen**. Below both, the warning about missing estimates and "Risks are not
   included."
3. **To do before you send it**, on the guidance background
4. **Estimation**, with an icon
5. **Widest estimates**, with an icon, on the guidance background
6. **Risks**, with an icon: the matrix, beside it the risk reserve and the number of risks by level, and below them **Costliest on average** on the guidance background
7. **Boundaries**, with an icon: Exclusions, Assumptions and Constraints

The section "What could blow up" of feature 015 is gone. Its two lists are parts 5 and 6.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who read numbers in the app, above all on the Summary shortly before they talk to a client.

### User Story 1 - Read large numbers without counting digits (Priority: P1)

A member reads "2,529.0 MH" on the Summary and "4,868" in Work items, and knows at once that both are thousands.

**Why this priority**: A misread digit is a wrong price. It affects every page with numbers, and the new Summary builds on it.

**Independent Test**: Open Work items, Risks, Settings and the Summary of the Test Project, and compare the numbers with FR-005 and FR-025. Run the same checks with the Czech number format.

**Acceptance Scenarios**:

1. **Given** a number of 1,000 or more anywhere outside an input field, **When** it is shown, except in a cell that turns into one (FR-007), **Then** its thousands are separated.
2. **Given** a browser or a device set to Czech, **When** a member uses the app, **Then** the numbers still have the English format, because the app is in English.
3. **Given** the number format is changed to Czech in its one place, **When** any page is shown, **Then** all its numbers of FR-001 have the Czech format and nothing else had to be changed.
4. **Given** a name or description that a person typed, such as "about 1900 people", **When** it is shown, **Then** it is not changed.

---

### User Story 2 - See the price, its risks and what is missing (Priority: P1)

A member opens the Summary. The two final numbers and the risk table stand side by side. A warning says that 14 of 100 work items are not estimated, and one click leads to the to-do list
right below.

**Why this priority**: This is the first thing everybody looks at, and it felt crammed.

**Independent Test**: Open the Summary of the Test Project in a window of 1280 by 768 points and compare the first two parts with FR-025. Follow the warning, then every to-do.

**Acceptance Scenarios**:

1. **Given** a project with an estimate and rated risks, **When** the Summary is opened on a wide screen, **Then** the table "If risks happen" stands beside the final numbers with the
   same height, and its last row "Every risk" is highlighted.
2. **Given** leaves without an estimate, **When** the final numbers are shown, **Then** a warning below them says how many of how many are not estimated, and ends with a link "to-do".
3. **Given** this warning, **When** the member follows the link, **Then** the to-do list is in view and has the focus.
4. **Given** several to-dos, **When** the list is shown, **Then** each is one row with its number, what is wrong, what to do, and a link that names the action. The two groups are
   separated.

---

### User Story 3 - Find the section and the number that matters (Priority: P2)

A member scrolls for the estimate. The icons tell the sections apart, and in the table the highlighted column "Expected" leads the eye. Only the areas that are off their target carry a
badge.

**Why this priority**: The sections looked alike, and the important number stood in the fifth column.

**Independent Test**: Compare the Estimation section of the Test Project with FR-025. Show and hide the average, and open the page at the width of a phone.

**Acceptance Scenarios**:

1. **Given** the page, **When** the member scrolls through it, **Then** each of the four lower sections has its own icon, and no line separates one section from the next.
2. **Given** the table, **When** it is shown, **Then** "Expected" is the first number after the area, its column is highlighted, and Min, Most likely and Max follow at the end in a
   quieter style.
3. **Given** an area on target, **When** its row is shown, **Then** it shows its share and target without a badge. **Given** an area that is off, **Then** a badge says how far.
4. **Given** areas without effort, **When** the table is shown, **Then** they do not take a row each, but are named with their targets in one line below the table.
5. **Given** the button "Show average", **When** the member presses it, **Then** the column Average appears, and the button hides it again.

---

### User Story 4 - See what could move the total (Priority: P2)

A member looks at the widest estimates. The bars show at once that "Bug fixing" has by far the widest one. In the matrix, they count the dots, and below it they read which risks cost the
most.

**Why this priority**: Both lists existed, but all their entries looked the same.

**Independent Test**: Compare both lists and the matrix of the Test Project with FR-025. Put five and then six risks into one cell.

**Acceptance Scenarios**:

1. **Given** work items that stand out, **When** the list is shown, **Then** each has a bar from its lowest to its highest effort with a mark at the expected one, and all bars have the
   same scale.
2. **Given** risks that stand out, **When** the list is shown, **Then** each has its level first, then its text with likelihood and impact, its extra effort and its share of the project.
3. **Given** a cell with one to five risks, **When** the matrix is shown, **Then** it has one dot for each of them.
4. **Given** a cell with six or more risks, **When** the matrix is shown, **Then** it has five dots and a highlighted "+". **When** the member opens the cell, **Then** the list names
   the number of its risks and shows all of them.

---

### User Story 5 - Read the boundaries as a list (Priority: P3)

A member reads the exclusions to a client. They look like the rows in Boundaries, without anything to edit and without details that distract.

**Why this priority**: The content does not change. It only gets easier to read.

**Independent Test**: Compare the three groups of the Test Project with Boundaries. Fold and unfold each with a mouse, by keyboard and by touch.

**Acceptance Scenarios**:

1. **Given** boundaries, **When** the section is shown, **Then** Exclusions is unfolded, and Assumptions and Constraints are folded. Each heading has its count.
2. **Given** an unfolded group, **When** it is shown, **Then** its entries are rows indented below its heading.
3. **Given** a boundary with a description and an outdated source, **When** its row is shown, **Then** it has its text and the badge "Outdated source", and nothing else.
4. **Given** a row, **When** the member follows its text, **Then** Boundaries opens with this entry in view.

---

### User Story 6 - Type a number without surprises (Priority: P2)

A member reads "1,000" in a sum and types it into an estimate. The app does not take it for 1. It says to type 1000.

**Why this priority**: Separators on the page invite people to type them. A number that is stored wrongly would be worse than one that is hard to read.

**Independent Test**: Type every row of FR-008 as the known impact of a risk, which may be up to 10,000 MH. Type "1,000" as an estimate and as the target of an area.

**Acceptance Scenarios**:

1. **Given** a stored effort of 1000, **When** its input field is shown, **Then** it reads "1000".
2. **Given** an input field, **When** the member types or pastes "1,000", **Then** the number is refused, the text stays, and the message says to type 1000.
3. **Given** an input field, **When** the member types "0,5" or "0.5", **Then** both are the same number, as before.
4. **Given** the target of an area, **When** the member types "2,5", **Then** it is refused in every browser and never becomes 25.

---

### Edge Cases

- **Efforts of 10,000 MH or more** stay whole numbers (feature 008, FR-023): 12,345.12 MH is shown as "12,345". The separator does not bring the decimals back.
- **An effort that reaches 10,000 only by rounding**, such as 9,999.95: shown as "10,000".
- **Large sums** of 1,000,000 MH fit their place in the table, the final numbers and the area headings, also with their separators.
- **A line break inside a number, or between a number and its unit or percent sign** never happens.
- **Screen readers** read a separated number as one number.
- **Project without areas, without work items, or with nothing estimated**: as in feature 015. There is no warning and no table "If risks happen".
- **Nothing estimated, but areas exist**: there is no table and no button for the average. The line of FR-017 stands in its place and names all areas.
- **No risk that counts**: a sentence stands in place of the table "If risks happen", as in feature 015.
- **Project without risks**: Risks says so, and shows neither the matrix nor "Costliest on average".
- **No work item or no risk stands out**: the part stays with its heading, its (i) icon and the sentence "Nothing stands out."
- **Extra effort of 0** in the case "No risk": shown as "0.0" without a plus.
- **Targets that do not total 100 %**: the remark above the table stays, and no area has a badge.
- **All areas on target**: no row has a badge.
- **A group of boundaries without entries**: it is shown with the count 0 and says so when unfolded. Exclusions then recommends writing down what the price does not include.
- **Up to 500 exclusions**: all are shown, and the member can fold them.
- **No to-do applies**: the part stays and says that nothing is left to do.
- **One part cannot be loaded**: only that part says so, as in feature 015.
- **Following a link to a part that is still loading**: the heading of the part is in view and has the focus.

## Requirements *(mandatory)*

### Functional Requirements

**Numbers in the whole app**

- **FR-001**: Every number that the app shows outside an input field MUST have the number format of the app's language: efforts, percentages, points, counts and limits, in pages, notes,
  dialogs, messages and texts for assistive technology. Two kinds belong to their text and change when it is translated: fixed numbers in explanations, such as "0.83 MH" in an example, and numbers in
  messages of the server. In English they MUST look like all others.
- **FR-002**: The number format MUST be defined in one place for the whole app. Changing it there MUST change every number of FR-001. No page or component may format numbers by a rule of
  its own.
- **FR-003**: The app MUST use the English format. The format MUST follow the language of the app, not the browser or the device. This feature adds no choice of a language, but the Czech
  format MUST work and be tested, to prove FR-002.
- **FR-004**: How many decimals a number has MUST NOT change. The rules of features 008 (FR-023), 012 and 015 (FR-005) decide it before the number format is applied. The space before "%"
  and the unit stays.
- **FR-005**: These numbers MUST be shown as follows:

  | Kind | Value | English | Czech |
  |------|-------|---------|-------|
  | Sum of entered efforts | 1346.25 | 1,346.25 | 1 346,25 |
  | Sum of entered efforts | 4868 | 4,868 | 4 868 |
  | Sum of entered efforts | 12345.12 | 12,345 | 12 345 |
  | Expected effort | 0 | 0.0 | 0,0 |
  | Expected effort | 999.94 | 999.9 | 999,9 |
  | Expected effort | 999.95 | 1,000.0 | 1 000,0 |
  | Expected effort | 2529 | 2,529.0 | 2 529,0 |
  | Expected effort | 9999.95 | 10,000 | 10 000 |
  | Expected effort | 1000000 | 1,000,000 | 1 000 000 |
  | Range | 2179.2 and 2878.8 | 2,179 to 2,879 | 2 179 to 2 879 |
  | Percentage | 8.3 | 8.3 % | 8,3 % |
  | Count | 1000 | 1,000 | 1 000 |

- **FR-006**: Text that a person typed MUST NOT be changed by the number format. Dates and the text of "Copy context" (feature 009) stay as they are.

**Numbers in input fields**

- **FR-007**: An input field for a number MUST show it without thousands separators. A cell that turns into an input field when it is chosen, such as those of an estimate, MUST show the number the same way, so it does not
  change at that moment. "0,5" and "0.5" MUST stay the same number.
- **FR-008**: A typed or pasted number with thousands separators MUST be refused, never be read as a smaller number, and never be corrected silently. The message MUST say how to type it,
  unless that number would be refused as well, because it is outside the limits of the field or has too many decimals. Then the field MUST show its usual message for that, such as "An area share must be a whole
  number from 0 to 100." In a field with at most two decimals and a limit of 10,000:

  | Typed | Result |
  |-------|--------|
  | 1000 | 1000 |
  | 1,000 | Refused: "Type the number without separators: 1000." |
  | 1 000 | Refused: "Type the number without separators: 1000." |
  | 1,346.25 | Refused: "Type the number without separators: 1346.25." |
  | 1,50 | 1.5 |
  | 0,5 | 0.5 |
  | 0,125 | Refused: too many decimals, as before |
  | 1.125 | Refused: too many decimals, as before |
  | 12,000 | Refused: the message about the limit |

  This applies to every input field for a number: estimates, the known impact of a risk, correlation, spread divisor, targets of areas and the warranty.

**Page**

- **FR-009**: The Summary MUST have the order of [Layout](#layout). Sections MUST be separated by space, without a line. Estimation, Widest estimates, Risks and Boundaries MUST each have
  an icon of their own beside the heading. Where the section menu has an icon for the same thing, it MUST be the same one.
- **FR-010**: The guidance background MUST stand behind the to-do list, Widest estimates and Costliest on average, and behind no other whole part. Rows with totals and the row "Every
  risk" keep their highlight.
- **FR-011**: The rules, calculations, access and links of feature 015 MUST stay, except where this spec says otherwise.
- **FR-031**: "Summary" MUST be the first section of the project menu. It is the default section: a project address without a section or with an unknown one MUST open it, and so MUST
  the project's crumb, the project list, and a project that was just created or seeded.

**Final numbers and to-dos**

- **FR-012**: The table "If risks happen" MUST have its name and (i) icon in its own heading row, with the columns "Extra", "Without warranty" and "With warranty" and the unit in the
  heading row. Its rows are "No risk", "On average" and "Every risk". An extra effort MUST have a plus, unless it is shown as 0.0. The heading row MUST stand out from the other tables, and the last row MUST be
  highlighted.
- **FR-013**: While estimates are missing, the warning below the final numbers MUST say "14 of 100 work items are not estimated, see to-do", with the numbers of the project. "to-do" MUST be a
  link that brings the to-do list into view and gives it the focus. "Risks are not included." MUST stand beside or below it.
- **FR-014**: Each to-do MUST be one row: its number, the finding, the advice, and at the end a link with the action. The number MUST stand out, and those of "Numbers are incomplete" MUST have
  the color of a warning. Which to-dos apply, their order and where they lead stays as in feature 015 (FR-012), but number 6 leads to Widest estimates and number 9 to the Assumptions in
  Boundaries. The texts MUST be:

  | # | Finding and advice | Link |
  |---|--------------------|------|
  | 1 | **14** of 100 work items have no estimate. The price is too low without them. | Estimate them |
  | 2 | **2** areas have a target but no work items. Add their work, or set the targets to 0 %. | Open Work items |
  | 3 | **2** of 12 risks are not rated. The risk range is too low without them. | Rate them |
  | 4 | **95 %** is the total of the area targets. Change them to total 100 %. | Open Areas |
  | 4, without areas | **0** areas are set up. Set them up first. | Open Areas |
  | 5 | **1** area is far off its target. Check its estimates or the target. | Show the area |
  | 6 | **9** work items could blow up. Split them, or ask the client. | Show the work items |
  | 7 | **3** Medium or High risks have no response. Decide what to do about them. | Open Risks |
  | 8 | **0** risks are written down. Ask yourself what could go wrong. | Open Risks |
  | 9 | **5** assumptions are not confirmed. Ask the client, then make them Constraints. | Open Assumptions |
  | 10 | **3** boundaries come from an outdated document. Check whether they still hold. | Open Boundaries |
  | 11 | **0** exclusions are written down. Write down what the price does not include. | Open Boundaries |

  The words around a number of 1 are in the singular, and those of number 5 change to the plural from 2 on. All forms stand in the [contract](./contracts/frontend.md#wording). Links with the same text MUST differ for assistive technology.

**Estimation**

- **FR-015**: The columns MUST be, in this order: Area, Expected, Share / target, Min, Most likely, Max. The column Expected MUST be highlighted from its heading to the last total, and the
  last three MUST be quieter. A button "Show average" MUST add the column Average at the end and take it away again. Average is hidden whenever the page is opened.
- **FR-016**: A row MUST show the actual share, its target and the bar of feature 015 (FR-008). Only an area that is "A bit off" or "Far off" MUST have a badge with these words, and its bar the
  color of the status. Assistive technology MUST get the status "On target" as text.
- **FR-017**: Areas without effort MUST NOT have a row. One line below the table MUST say how many there are, and name each with its target and a link to its place in Work items, such as
  "3 areas without effort: Data migration (target 4 %), …".
- **FR-018**: A row with missing estimates MUST say how many, such as "2 of 22 not estimated". The remark below the table that shares can still shift is dropped, because the note of the
  column Share says it, and the warning of FR-013 names the missing estimates.

**Widest estimates and risks**

- **FR-019**: Widest estimates MUST be a table with the work item and its place, a bar from the lowest to the highest effort with both numbers and a mark at the expected effort, the
  expected effort, the gap, and the gap as a percentage of the project. The gap MUST stand out most. All bars MUST start at 0 and have the same scale. One sentence above MUST say what to do.
  The first five are shown, and a button shows all, as in feature 015 (FR-015).
- **FR-020**: Costliest on average MUST be a table with the level, the risk with its likelihood and impact below its text, the extra effort, and that effort as a percentage of the project.
  The extra effort MUST stand out most. The first five are shown, and a button shows all.
- **FR-021**: A cell of the matrix MUST show one dot for each of its risks up to five, and five dots with a highlighted "+" from the sixth on, always with the name of its level. Cells without
  risks MUST be paler. The headings show the names and percentages of the steps, and the note of the matrix says what each means. The opened list MUST name the number of risks, and assistive technology MUST get it from the cell. The column headings show the impact without the word "about".
- **FR-022**: The risk reserve, its percentage of the estimate and the number of risks by level MUST stand beside the matrix on a wide screen, else below it.

**Boundaries**

- **FR-023**: Exclusions, Assumptions and Constraints MUST each be a group that can be folded, with its count in the heading and, while unfolded, the sentence of feature 010 that explains it. When the
  page is opened, only Exclusions is unfolded. The entries MUST be rows in the style of Boundaries, on the background of the page instead of white, indented below the heading. A row MUST have the text, which links to the entry, and the badge
  "Outdated source" where it applies. It MUST NOT have a description icon, the name of a source or anything to edit.

**Notes, use and quality**

- **FR-024**: The notes of feature 015 (FR-029 to FR-031) MUST stay, with the number format of FR-001 and with these changes, also in
  [summary-texts.md](../015-project-summary/summary-texts.md):

  | Note | Change |
  |------|--------|
  | Possible risk range | Is called "If risks happen" and stands there. The cases are called "No risk", "On average" and "Every risk" |
  | What could blow up, Work items | Is called "Widest estimates" and stands there |
  | What could blow up, Risks | Is called "Costliest on average" and stands there |
  | To do before you send it | "Work items that could blow up" stays, because the to-do is still called so |
  | Risks, Matrix | Starts with "Each dot is one risk, and a + means more than five. Each risk stands in the cell picked for it in Risks." Before the link, it lists the four likelihoods and the four impacts with the explanations of feature 012 |
  | Estimation, Average | Stands at the column while it is shown. Where one (i) icon opens the notes of all columns, it is included only then |

  The number of risks that do not count stands in the note "If risks happen" and in the to-do, no longer below the table.
- **FR-025**: The "Test Project" seed stays unchanged. With its default settings the Summary MUST show the values of feature 015 (FR-028) in the new format, among them:

  | Place | Shown in MH | Shown in MD |
  |-------|-------------|-------------|
  | Without warranty | 2,529.0, 2,179 to 2,879 at 80 % | 316.1, 272 to 360 at 80 % |
  | With warranty of 20 % | 3,034.9, 2,614 to 3,455 at 80 % | 379.4, 327 to 432 at 80 % |
  | No risk | 0.0, 2,529.0, 3,034.9 | 0.0, 316.1, 379.4 |
  | On average | +404.6, 2,933.6, 3,439.4 | +50.6, 366.7, 429.9 |
  | Every risk | +1,460.4, 3,989.4, 4,495.2 | +182.5, 498.7, 561.9 |
  | Total without warranty: Expected, Min, Most likely, Max | 2,529.0, 1,346.25, 2,240, 4,868 | 316.1, 168.28, 280, 608.5 |

  | Part | Content |
  |------|---------|
  | Warning | 14 of 100 work items are not estimated, see to-do |
  | Rows with a badge | Backend development: A bit off. Testing: Far off |
  | Line below the table | 3 areas without effort: Data migration (target 4 %), Documentation, training and handover to customer care (target 3 %), Others (target 0 %) |
  | Widest estimates | "Bug fixing" first: 80 to 360, expected 180.0, gap 280, 11.1 % of the project. "Show all 9" |
  | Costliest on average | Four risks, the first with 177.0 MH and 7.0 % of the project. No button |

- **FR-026**: At any width from 320 points on, neither the page nor a table MUST scroll sideways. Where a table is too narrow for its columns, as on a phone, each entry MUST be a block with its name and
  its most important number before all others: Expected in Estimation, the gap in Widest estimates, the extra effort in Costliest on average. The other numbers follow with their labels. No number may be left out,
  except Average while it is hidden.
- **FR-027**: No meaning may depend on color alone. Text on the guidance background, in the highlighted column, in the paler cells of the matrix and in the heading row of "If risks happen" MUST have a contrast of at least 4.5 to 1. Folding, the buttons, the links and the
  cells of the matrix MUST work by mouse, touch and keyboard.
- **FR-028**: Automated tests MUST cover every row of FR-005 and FR-008, the English and the Czech format on the Summary, cells with 0, 1, 5 and 6 risks, the texts of FR-014 in the singular and
  plural, the link of FR-013, the button for the average, the areas without effort, the groups of FR-023 and the values of FR-025. An automated check MUST fail when a number of FR-001 is shown without the format of FR-002.
- **FR-029**: New or changed reusable components MUST have workshop stories with their states at desktop and phone width. The developer MUST approve them before the page uses them. A component that is on the page already MUST NOT be committed in its new form before that.
- **FR-030**: The constitution MUST gain a rule for numbers, and its check list for plans a matching item, so later features use the number format of FR-002 and read typed numbers by FR-008. The
  developer MUST approve the [text](./contracts/constitution-amendment.md) first.

### Key Entities

Nothing new is stored, and nothing new is calculated.

- **Number format**: the thousands separator and the decimal sign that belong to the language of the app. Fixed to English for now.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100 % of checked places, numbers of 1,000 or more have thousands separators, except in the fields and cells of FR-007.
- **SC-002**: Changing the number format in one place changes 100 % of the numbers on the Summary, in Work items, Risks and Settings.
- **SC-003**: In a window of 1280 by 768 points, both final numbers, the whole table "If risks happen" and the warning are visible without scrolling.
- **SC-004**: A member finds the expected effort of a named area within 5 seconds of seeing the table.
- **SC-005**: A member who scrolls through the page names the section in view without reading its text, by its icon and form, in at least 4 of 5 tries.
- **SC-006**: In 100 % of tested cases, a typed number with thousands separators is refused and never stored as another number.
- **SC-007**: All values on the Summary equal those before this feature. Only their format and place differ.
- **SC-008**: At widths of 320, 360, 768 and 1280 points, nothing on the Summary scrolls sideways or is cut off.
- **SC-009**: The page is as fast as before (feature 015, SC-008).

## Assumptions

**Choices made without asking**

- **On a phone, tables become blocks**: the mockup lets its tables scroll sideways there, so the most important number would be hidden at first. Feature 015 (FR-022) already asks for blocks in Estimation.
- **Areas without effort** no longer say whether their work items are only not estimated or missing. To-dos 1 and 2 tell the difference.
- **Texts of the to-dos 2, 4, 7, 8 and 11**: the mockup does not show them, because they do not apply to its project. They follow the style of the others.
- **"Show average", "Show all" and folded groups are not remembered**: the page opens the same way each time.
- **Whole numbers from 10,000 MH on** stay, because decimals say nothing at that size.
- **Values of the mockup**: they come from the developer's edited project, so they differ from the Test Project in FR-025.

**Scope**

- **Changes to features 004 and 013**: the fields for targets and warranty read typed numbers like all others (FR-008). Decimals count as typed, so "20.0" is refused there, as "20.5" is.
- **Changes to features 007 and 009**: the default section of a project is the Summary, no longer the overview of the documents, and "Documents" is the second section (FR-031).
- **Changes to feature 008**: its rule "always shown with a point and without a thousands separator" is replaced by FR-001 to FR-007. Typed separators are still refused, now with a message that helps.
- **Changes to feature 012**: the numbers in Risks get the number format. The matrix that picks a rating keeps "about" and its look.
- **Changes to feature 015**: FR-001 (place in the menu, default section), FR-006 (order of the columns, Average hidden), FR-008 (badge only when off), FR-009 (remark about shifting shares), FR-011 (names, risks that do not count), FR-012 (texts, two targets),
  FR-013 and FR-014 (place of the lists), FR-017 (shorter headings of the matrix), FR-019 (Exclusions can be folded, no descriptions), FR-029 (places of the notes), its Layout, and the edge case with many risks in one cell.
- **Data**: nothing new is stored, so no database publish is needed.
- **Dependencies**: features 008, 009, 010, 012, 013, 014 and 015.
- **Out of scope**: translating the app, choosing a language, the format of dates and money, thousands separators in input fields, changes to the calculations, and the look of other sections apart from their numbers.
