# Feature Specification: Project Summary

**Feature Branch**: `015-project-summary`

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "New page that will aggregate the numbers for business overview and final pricing. **Estimation**: a table of estimations by area and
their total, with Min, Max, Most probable, Average and most importantly Expected. Every area also shows its percentage of the total project, and a color says how
close it is to the target percentage of the area. Contingency is basically another area with all these numbers. Then nicely shown final numbers for the client, first
without and then with warranty, with its percentage. Then the possible risk range, and TODO items on how to improve the estimation. **Risks**: a readonly, compact
but clear view with numbers and ranges, and our 4×4 matrix with a dot for each risk, like a heat map. **What could blow up**: the 5 work items with the most
uncertainty and the 5 risks with the most expected extra effort, but only those above a threshold. Decide on the algorithm, keep it simple. **Boundaries**: the
exclusions, with assumptions and constraints in an expandable block. Links to relevant pages and settings. Try to figure out a better layout, additional information,
TODOs and tips. All settings should be utilized now."

**Added on 2026-12-29**: "I also want stuff explained with info icons. For example, explain on how risky worky items are selected etc. I want full transparency for the user, no
black magic."

## Clarifications

### Session 2026-12-29

- Q: Where does the "Contingency" row get its numbers? → A: Contingency is the old name of the warranty. The row is the warranty.
- Q: What is the warranty percentage taken from? → A: From the estimate. This follows from the answer above: there is no contingency beside the warranty that could be
  included.
- Q: In which unit are the final numbers? → A: The member switches between man-days and man-hours.
- Q: Where are the rules of the Summary implemented? → A: Also on the server, now, because an export will use them later.
- Q: Does the page have a chart of the shares? → A: Yes, a small bar for each area in the Share column, with a mark at the target.
- Q: Are areas compared with their targets while work items have no estimate? → A: Yes, with a remark at the table that the shares can still shift.

## Terms Used in This Spec

- **Project**, **member**: feature 003. **Area**, **target share**, **share total**: feature 004. **Leaf**: feature 005. **MH**, **estimate**, **optimistic**,
  **most likely**, **pessimistic**, **expected effort**, **range**, **range confidence**: feature 008. **Exclusion**, **assumption**, **constraint**: feature 010.
  **Level**, **own impact**, **expected extra effort**, **risk reserve**, **response**: feature 012. **Warranty**: feature 013.
- **Summary**: the page of this feature.
- **MD**: a man-day, 8 MH.
- **Actual share**: the expected effort of an area as a percentage of the expected effort of all areas, without the warranty.
- **Final numbers**: the expected effort of the project without and with the warranty.
- **Gap**: the pessimistic minus the optimistic effort of a leaf.
- **To-do**: a hint about something that is missing or worth a check before the final numbers are sent.

## Layout

From top to bottom. The answer comes first and the reasons follow.

1. Heading, with the switch between MH and MD
2. **Final numbers**, with the possible risk range. Beside them on a wide screen, else below: **To do before you send it**
3. **Estimation**: the table by area
4. **What could blow up**: work items and risks
5. **Risks**: the numbers and the matrix
6. **Boundaries**: the exclusions, with assumptions and constraints folded

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who have estimated it and now have to tell a client a number, or decide whether the number is ready.

### User Story 1 - Read the final numbers (Priority: P1)

A member has a call with the client in five minutes. They open "Summary" and read the effort without warranty, the effort with a warranty of 20 %, and how much more it
could be if risks happen.

**Why this priority**: The final number is the reason to estimate at all. Today nobody sees it, because no page uses the warranty.

**Independent Test**: Open the Summary of the Test Project and compare the final numbers, their ranges and the risk range with FR-028. Set the warranty to 30 %, return
and see the number with warranty change alone.

**Acceptance Scenarios**:

1. **Given** a project, **When** a member chooses "Summary" in its menu, **Then** the final numbers stand at the top: first without warranty, then with it. The second one
   names the percentage, and both show their range and its confidence.
2. **Given** the final numbers, **When** the member reads on, **Then** the possible risk range says what the effort is if no risk happens, on average, and if every risk
   happens.
3. **Given** leaves without an estimate, **When** the final numbers are shown, **Then** they are marked as incomplete, with the number of these leaves.
4. **Given** the switch, **When** the member chooses MD, **Then** every effort on the page is shown in man-days, without a reload. **When** they open a Summary again on
   the same device, **Then** it still shows man-days.
5. **Given** a project in which nothing is estimated, **When** the Summary is opened, **Then** it says so instead of showing 0, and leads to the next step.

---

### User Story 2 - See where the effort goes (Priority: P1)

A member sees that Testing takes 20.4 % of the project, although its target is 8 %. They follow the link to its work items to find out why.

**Why this priority**: The table proves the final number and shows mistakes in the split. It is the first use of the target shares.

**Independent Test**: Compare the table of the Test Project with FR-028. Change a target share so that the share total is not 100 %, and see that no area is judged.

**Acceptance Scenarios**:

1. **Given** a project with areas, **When** the table is shown, **Then** each area has one row in the order of the project, with Min, Most likely, Max, Average, Expected,
   its actual share and its target share. Expected stands out.
2. **Given** an area, **When** its actual share is shown, **Then** a color and a text say how close it is to the target (FR-008).
3. **Given** the table, **When** the member reads it to the end, **Then** the rows "Total without warranty", "Warranty" with its percentage, and "Total with warranty"
   follow the areas, each with all five numbers.
4. **Given** an area without an estimate, **When** its row is shown, **Then** it says that nothing is estimated, and its share is not judged.
5. **Given** the name of an area, **When** the member follows it, **Then** Work items opens with this area in view and expanded.

---

### User Story 3 - Know what is left to do (Priority: P2)

Before the offer is sent, a member sees that 14 work items have no estimate and 2 risks are not rated. They follow each hint, finish the work, and return to a shorter
list.

**Why this priority**: It keeps a number that is not ready from reaching the client. The final numbers can be read without it.

**Independent Test**: Compare the to-dos of the Test Project with FR-028. Remove the reasons one by one and see each to-do disappear, until the list says that nothing is
left.

**Acceptance Scenarios**:

1. **Given** a project with something missing, **When** the Summary is shown, **Then** each to-do of FR-012 that applies is listed once, with its number and a link to the
   place where it can be done.
2. **Given** several to-dos, **When** they are shown, **Then** those that make the numbers incomplete stand before those that are worth a check.
3. **Given** a project to which none applies, **When** the list is shown, **Then** it says that nothing is left to do.

---

### User Story 4 - Find what could blow up (Priority: P2)

A member wants to know which parts of the estimate to split or to ask the client about. The Summary shows the few work items and risks that could move the total.

**Why this priority**: It points at the best use of the next hour. It needs the numbers of the first two stories.

**Independent Test**: Compare both lists of the Test Project with FR-028. Then narrow every estimate and see the list of work items replaced by a sentence.

**Acceptance Scenarios**:

1. **Given** work items that meet the rule of FR-013, **When** the section is shown, **Then** at most five are listed, the widest gap first, each with its place,
   gap, expected effort, and the gap as a percentage of the project, so that the rule can be checked by eye.
2. **Given** risks that meet the rule of FR-014, **When** the section is shown, **Then** at most five are listed, the highest expected extra effort first, each with its
   level, likelihood, impact, expected extra effort, and that effort as a percentage of the project.
3. **Given** more than five entries that meet a rule, **When** the list is shown, **Then** it says how many there are, and a button shows the others.
4. **Given** no entry that meets a rule, **When** the section is shown, **Then** a sentence says that nothing stands out.
5. **Given** a listed work item or risk, **When** the member follows it, **Then** its section opens with the entry in view.

---

### User Story 5 - See all risks at a glance (Priority: P2)

A member looks at the matrix. Most dots are in the green corner, and two are in the red one. They open a red cell and read which risks they are.

**Why this priority**: It answers "how are we doing" in seconds. The Risks section has the same facts as a list.

**Independent Test**: Compare the matrix and the numbers of the Test Project with its risks. Open a cell with a mouse, by keyboard and by touch.

**Acceptance Scenarios**:

1. **Given** rated risks, **When** the matrix is shown, **Then** each of them is a dot in its cell, and the cells have the colors and names of their levels.
2. **Given** a cell with risks, **When** the member opens it, **Then** it lists them with their texts, expected extra effort and response, and each leads to the risk.
3. **Given** the section, **When** it is shown, **Then** it says how many risks have each level, how many are not rated, the risk reserve and its percentage of the
   estimate.
4. **Given** a project without risks, **When** the section is shown, **Then** it says so and leads to Risks. The matrix is not shown.

---

### User Story 6 - Check what the price does not include (Priority: P3)

A member reads the exclusions before a call, so that they can say what the price does not cover.

**Why this priority**: Exclusions belong to every offer. They can already be read in Boundaries.

**Independent Test**: Compare the exclusions of the Test Project with Boundaries, unfold the assumptions and the constraints, and follow one of each.

**Acceptance Scenarios**:

1. **Given** exclusions, **When** the section is shown, **Then** all are listed in their order with their full text. An (i) icon opens the description of those that have
   one.
2. **Given** assumptions and constraints, **When** the section is shown, **Then** each group is one folded line with its count, which unfolds by mouse, touch and
   keyboard.
3. **Given** a project without exclusions, **When** the section is shown, **Then** it recommends writing down what the price does not include, with a link.

---

### User Story 7 - Understand where a number or a selection comes from (Priority: P2)

A member wonders why "Bug fixing" is listed as something that could blow up and "Penetration test", with a gap of 64 MH, is not. They open the (i) icon beside the list and
read the rule, with the limit in MH for this very project.

**Why this priority**: A member has to defend the number in front of a client, and nobody defends what they cannot explain. The page can be read without it.

**Independent Test**: Open every (i) icon of the Summary of the Test Project with a mouse, by keyboard and by touch, and compare the notes with
[summary-texts.md](./summary-texts.md). Then recalculate one number of each part by hand, using only what the page shows.

**Acceptance Scenarios**:

1. **Given** the list of work items that could blow up, **When** the member opens its (i) icon, **Then** the note names both conditions and the order, gives the limit in MH for this
   project, and says how many work items were checked.
2. **Given** any calculated number, status or level on the page, **When** the member looks for its origin, **Then** an (i) icon beside it, or in its heading, says what it means,
   how it is calculated and what is left out.
3. **Given** a rule with a fixed limit, **When** its note is open, **Then** it says that the limit was chosen for this app and is the same in every project.
4. **Given** a number that depends on a setting, **When** its note is open, **Then** it shows the value in use and leads to its settings page.
5. **Given** a note with numbers of the project, **When** an estimate, a risk, a setting or the unit changes, **Then** the note shows the new ones.

---

### Edge Cases

- **Project without areas or work items**: the final numbers are replaced by one sentence and a link to the next step: to Areas when there are none, else to Work items.
  The sections on risks and boundaries are still shown.
- **Project in which nothing is estimated**: the final numbers are replaced the same way, with a link to Work items. The possible risk range is not shown, also when risks have an own
  impact. The table lists the areas without the last three rows.
- **Project estimated with 0 MH**: the final numbers are 0.0. No share, status or percentage is calculated, because nothing can be divided by 0. Nothing stands out in
  "What could blow up".
- **Warranty of 0 %**: the row and both final numbers are shown. The number with warranty is the same and says "0 %".
- **Area with a target share of 0 %**: judged like any other when it has an estimate. Without work items, it is not a to-do.
- **Single area**: its actual share is 100 %.
- **Rounding**: all numbers are calculated from exact values, so a shown total can differ by a tenth from the sum of the shown rows, as in feature 008.
- **Own impact that is larger than the cell suggests**: the dot stays in the picked cell, as the level does. The cell's list and "What could blow up" use the own impact.
- **Note about numbers that are not known**, because nothing is estimated or a part could not be loaded: the note keeps its explanation and leaves out the numbers.
- **Many risks in one cell**: when the dots do not fit, the cell shows as many as fit and the total number.
- **Up to 500 exclusions**: all are shown, because a hidden one could be missed.
- **One part cannot be loaded**: that part says so and offers another try, and the others stay. Without the work items, the page shows no final numbers, no table and no
  numbers calculated from the estimate. Without the risks, the final numbers are shown and the risk range is not. The list of to-dos never says that nothing is left while
  a part is missing.
- **Newer data cannot be loaded**, but the page already has some: it stays, as in other sections.
- **Changes by other members**: the page shows them with the next refresh, as other sections do.
- **Changes that are still being stored** when the member arrives from another section: the numbers are the same as in that section.
- **Ended session, lost access, deleted project**: as in the other sections of a project.

## Requirements *(mandatory)*

### Functional Requirements

**Page**

- **FR-001**: The project menu MUST have a section "Summary" between "Risks" and "Settings", with its own address and breadcrumbs "Projects > *project name* > Summary".
  Opening a project MUST still lead to Documents.
- **FR-002**: The page MUST be for reading only and MUST have the order of [Layout](#layout). It MUST NOT change any stored value or any number in other sections.
- **FR-003**: Only members of the project MAY see it, under the same access rules as its work items, risks and boundaries.
- **FR-004**: Expected effort, ranges, missing estimates, levels and the risk reserve MUST be the same as in Work items and Risks at any moment.
- **FR-005**: A switch MUST change all effort on the page between MH and MD, with MH as the default. It MUST say that 1 MD is 8 MH. The choice MUST be remembered on the
  member's device for all projects. The rounding rules of feature 008 (FR-023) MUST be applied after the conversion, to the number that is shown. Every effort MUST
  name its unit, in a table at least in the heading.

**Estimation table**

- **FR-006**: The numbers of an area MUST be calculated from its estimated leaves:

  | Column | Calculation |
  |--------|-------------|
  | Min | Sum of the optimistic efforts |
  | Most likely | Sum of the most likely efforts |
  | Max | Sum of the pessimistic efforts |
  | Average | (Min + Most likely + Max) / 3 |
  | Expected | Sum of the expected efforts of feature 008, (Min + 4 × Most likely + Max) / 6 |

  Expected MUST stand out most. The notes of the columns (FR-029) MUST say that everything going well, or wrong, at once is unlikely, so
  Min and Max are not the range, and that Average is shown for comparison only. Average is rounded like Expected.
- **FR-007**: After the areas, the table MUST have the rows "Total without warranty", "Warranty" and "Total with warranty". The warranty row MUST show its percentage from
  Settings, and in each column this percentage of the total without warranty. It MUST have no target share.
- **FR-008**: Each area MUST show its actual share with one decimal and its target share. The status MUST follow from the difference of the two in percentage points,
  as it is shown with one decimal, and the row MUST show it by color and text:

  | Difference, up or down | Status | Color |
  |------------------------|--------|-------|
  | up to 3.0 points | On target | green |
  | more than 3.0, up to 10.0 points | A bit off | yellow |
  | more than 10.0 points | Far off | red |

  The text MUST also say the difference and its direction, such as "12.4 points over".
  A bar MUST show the actual share with a mark at the target, in the color of the status. All bars of the table MUST have the same scale. An area without a status has a bar
  without a status color, and an area without a share has no bar. The bar repeats what the text says, so assistive technology does not read it.
- **FR-009**: An area MUST NOT get a status when it has no estimated leaf, when the expected effort of the project is 0, or when the share total is not 100 %. In the
  last case the table MUST say why, with a link to Areas. A row with missing estimates MUST say how many, as in feature 008. Areas are judged also while estimates are missing.
  The table MUST then say that the shares can still shift, with the number of work items that are not estimated.

**Final numbers and risk range**

- **FR-010**: The final numbers MUST be the expected effort of the project, and the same × (1 + warranty). Each MUST show its range at the range confidence of the project;
  both ends of the range with warranty are the ends without it × (1 + warranty). They MUST be the most prominent element of the page, and MUST say
  that risks are not included. While estimates are missing, they MUST say so beside the numbers.
- **FR-011**: The possible risk range MUST show three cases. Each has its extra effort, and the effort without and with warranty after adding it:

  | Case | Extra effort |
  |------|--------------|
  | No risk happens | 0 |
  | On average | The risk reserve |
  | Every risk happens | The sum of the impacts of all risks that count in the reserve |

  The warranty MUST NOT grow with the extra effort. The range MUST say how many risks do not count, and a note MUST say that every risk happening at once is very unlikely.
  Without any risk that counts, it MUST say so instead of showing 0.

**To-dos**

- **FR-012**: The to-dos MUST be these, in this order. Each MUST be shown only when it applies, with the number of entries it is about, if there are
  any, and MUST link to the given place.

  | # | Group | Applies when | Leads to |
  |---|-------|--------------|----------|
  | 1 | Numbers are incomplete | Leaves have no estimate | Work items |
  | 2 | Numbers are incomplete | Areas with a target share above 0 % have no work items | Work items |
  | 3 | Numbers are incomplete | Risks are not rated | Risks |
  | 4 | Worth a check | The share total is not 100 %, also because there are no areas | Areas |
  | 5 | Worth a check | Areas are far off their target | The table on this page |
  | 6 | Worth a check | Work items meet the rule of FR-013 | "What could blow up" on this page |
  | 7 | Worth a check | Risks with the level Medium or High have no response | Risks |
  | 8 | Worth a check | The project has no risks | Risks |
  | 9 | Worth a check | The project has assumptions. A confirmed one becomes a constraint (feature 010), so this to-do can be finished | Boundaries |
  | 10 | Worth a check | Boundaries have an outdated source | Boundaries |
  | 11 | Worth a check | The project has no exclusions | Boundaries |

  Each to-do MUST say in one short sentence what to do, such as "14 of 100 work items have no estimate. Estimate them, or the price is too low."

**What could blow up**

- **FR-013**: A work item stands out when it is an estimated leaf, and both hold:
  - its gap is at least 3 % of the expected effort of the project, so it matters for the total;
  - its gap is at least its own expected effort, so the estimate is wide, not only large.

  The list MUST show the five with the widest gap and advise to split them or to ask about them. Each entry MUST show its gap, its expected effort and its gap as a percentage of
  the expected effort of the project, so that both conditions can be checked.
- **FR-014**: A risk stands out when its expected extra effort is at least 1 % of the expected effort of the project. The list MUST show the five with the highest expected
  extra effort. Without an own impact, these are exactly the risks with the level Medium or High. Each entry MUST show its level, its likelihood, its impact, its expected extra effort and
  that effort as a percentage of the expected effort of the project.
- **FR-015**: Both rules MUST compare exact values. Equal entries keep the order of their section. Nothing stands out when the expected effort of the project is 0 or
  unknown. When more than five stand out, the list MUST say so, such as "5 of 9", and a button MUST show all of them in the same order.
- **FR-016**: The rule of FR-013 MUST give these results in a project with an expected effort of 1000.0 MH:

  | # | Optimistic / most likely / pessimistic | Expected | Gap | Stands out | Why |
  |---|------|------|-----|------------|-----|
  | 1 | 10 / 20 / 60 | 25.0 | 50 | yes | Both hold |
  | 2 | 180 / 200 / 220 | 200.0 | 40 | no | Large, but well estimated |
  | 3 | 1 / 2 / 21 | 5.0 | 20 | no | Wide, but too small to matter |
  | 4 | 20 / 30 / 50 | 31.7 | 30 | no | The gap is smaller than the expected effort |
  | 5 | 15 / 30 / 45 | 30.0 | 30 | yes | Both limits are met exactly |

**Risks and boundaries**

- **FR-017**: The risk section MUST show the number of risks with each level, the number not rated, the risk reserve and its percentage of the expected effort, where there is one, and the
  matrix of feature 012 with its headings, colors and levels. Each rated risk MUST be one dot in its picked cell.
- **FR-018**: A cell with risks MUST open the list of its risks by mouse, touch and keyboard. Assistive technology MUST get its likelihood, impact, level and number of
  risks. Dots MUST NOT be controls of their own, so a phone can show them small. The matrix MUST fit a width of 360 points.
- **FR-019**: The boundary section MUST show all exclusions, and one folded group each for assumptions and constraints with its count. A group without entries MUST say so.
  An outdated source MUST be marked.

**Links and settings**

- **FR-020**: Each part of the page MUST link to the section its data comes from. Area names, work items, risks and boundaries MUST link to their own entry, which MUST then
  be in view and focused, also when it was inside something folded.
- **FR-021**: The page MUST name the settings it uses with their values, where they take effect or in the note beside them, each with a link to its settings page: the warranty; the range confidence,
  the correlation and the spread divisor beside the ranges; and the explanation of the scales beside the matrix.

**Explanations**

- **FR-029**: Nothing on the page may be calculated, judged or selected by a rule that the page does not explain. An (i) icon MUST stand at each of these places and open a note
  with the text of [summary-texts.md](./summary-texts.md):

  | Part | An (i) icon at |
  |------|----------------|
  | Final numbers | The number without warranty, the number with warranty, and the possible risk range |
  | To-dos | The heading: everything that is checked, also what does not apply now |
  | Estimation | Min, Most likely, Max, Average, Expected, Share with its status, and the warranty row |
  | What could blow up | The list of work items and the list of risks |
  | Risks | The matrix with its levels, and the risk reserve |

  Where a phone shows no column headings, one (i) icon at the heading of the table MUST open the notes of all columns together.
- **FR-030**: A note MUST say what the thing means and how it is calculated or selected, and MUST name what is left out. Where the text has a place for a number of the project, it
  MUST be the number the page calculates with, in the chosen unit, so that a member can repeat the calculation. A limit in a note MUST be the one the rule uses. A note that names a
  setting or a section MUST link to it.
- **FR-031**: The notes MUST open on hover, focus and tap, and their links MUST be reachable the same ways, as in feature 008 (FR-038, FR-039). The page MUST be understandable with
  all notes closed: missing estimates, "risks are not included" and the reason why no area is judged MUST stand on the page itself, not only in a note.

**Use and quality**

- **FR-022**: Where the table has less than 768 points of width, as on a phone, it MUST show each area as a block with its name, Expected, share and status first and the other numbers below, each with its label. No
  number may be left out, and the page MUST NOT scroll sideways.
- **FR-023**: Every part MUST have its own loading and error state with another try. No meaning may depend on color alone.
- **FR-024**: The rules of FR-005 to FR-016 MUST have unit tests, including both sides of every limit, a warranty of 0 % and 100 %, a project without
  an estimate and one with 0 MH.
- **FR-025**: Any new or changed way of reading data from the server MUST have integration tests for success, edge cases, failures and access, as in feature 005 (FR-033).
- **FR-032**: The server MUST be able to calculate everything of FR-006 to FR-015, for an export that follows later. Its results MUST equal those of the page and have the same unit tests.
- **FR-026**: The frontend MUST have automated tests for each section with data, empty, loading and failed, the switch and its memory, the links, opening a cell of the
  matrix, folding the groups, showing all entries that stand out, and the numbers of FR-028. They MUST compare the notes with
  [summary-texts.md](./summary-texts.md), and the limits in the notes with those of the rules.
- **FR-027**: New reusable components MUST have workshop stories covering their states at desktop and phone width. The developer MUST approve them before the page uses
  them.

**Expected result for the Test Project**

- **FR-028**: The "Test Project" seed stays unchanged. With its default settings the Summary MUST show:

  | Area | Min | Most likely | Max | Average | Expected | Actual share | Target | Status |
  |------|-----|-------------|-----|---------|----------|--------------|--------|--------|
  | Analysis | 112 | 188 | 392 | 230.7 | 209.3 | 8.3 % | 10 % | On target |
  | UX and UI design | 132 | 204 | 384 | 240.0 | 222.0 | 8.8 % | 8 % | On target |
  | Architecture | 44 | 80 | 200 | 108.0 | 94.0 | 3.7 % | 5 % | On target |
  | Backend development | 244 | 420 | 1016 | 560.0 | 490.0 | 19.4 % | 25 % | A bit off |
  | Frontend development | 260 | 436 | 916 | 537.3 | 486.7 | 19.2 % | 20 % | On target |
  | Integrations | 112 | 192 | 496 | 266.7 | 229.3 | 9.1 % | 8 % | On target |
  | Data migration | – | – | – | – | nothing estimated | – | 4 % | – |
  | Testing | 256 | 464 | 984 | 568.0 | 516.0 | 20.4 % | 8 % | Far off |
  | DevOps and infrastructure | 64 | 108 | 264 | 145.3 | 126.7 | 5.0 % | 4 % | On target |
  | Project management | 122.25 | 148 | 216 | 162.1 | 155.0 | 6.1 % | 5 % | On target |
  | Documentation, training and handover to customer care | – | – | – | – | nothing estimated | – | 3 % | – |
  | Others | – | – | – | – | no work items | – | 0 % | – |
  | **Total without warranty** | 1346.25 | 2240 | 4868 | 2818.1 | **2529.0** | 100 % | 100 % | |
  | **Warranty 20 %** | 269.25 | 448 | 973.6 | 563.6 | 505.8 | | | |
  | **Total with warranty** | 1615.5 | 2688 | 5841.6 | 3381.7 | **3034.9** | | | |

  | Final number | MH | Range at 80 % | MD | Range at 80 % |
  |--------------|----|---------------|----|---------------|
  | Without warranty | 2529.0 | 2179 to 2879 | 316.1 | 272 to 360 |
  | With warranty of 20 % | 3034.9 | 2614 to 3455 | 379.4 | 327 to 432 |

  | Risk range in MH | Extra effort | Project without warranty | Project with warranty |
  |------------------|--------------|------------------|---------------|
  | No risk happens | 0.0 | 2529.0 | 3034.9 |
  | On average | 404.6 | 2933.6 | 3439.4 |
  | Every risk happens | 1460.4 | 3989.4 | 4495.2 |

  | Part | Content |
  |------|---------|
  | Remark at the table | 14 of 100 work items are not estimated, so the shares can still shift |
  | To-dos | 14 of 100 work items without an estimate; 2 of 11 risks not rated; 1 area far off its target; 9 work items that stand out; 5 assumptions; 1 boundary with an outdated source |
  | Work items that stand out | 5 of 9: "Bug fixing" in Testing (gap 280, expected 180.0), "Acceptance testing with the utility" (120, 86.7), "Suspected leak" (112, 37.3), "Receive invoices" (112, 66.7), "Automated end-to-end tests" (104, 78.7). After "Show all" also "Moving house" (96, 64.0), and with a gap of 80 "Functional requirements" (69.3), "Design system" (69.3) and "Send a reading" (56.0) in the order of Work items |
  | Limits in the notes | 75.9 MH for work items, 25.3 MH for risks |
  | Risks that stand out | 4: R4 (177.0), R6 (101.2), R2 (48.0), R5 (31.6), numbered as in the seed of feature 012 |
  | Risk numbers | 3 High, 2 Medium, 4 Low, 2 not rated; reserve 404.6 MH, 16.0 % of the estimate |

### Key Entities

Nothing new is stored. The page reads and calculates from:

- **Project** (features 003, 008, 013): estimation settings and warranty.
- **Area** (004), **work item** with its estimate (005, 008), **risk** (012) and **boundary** (010).
- **Summary of a project**: the rows of the table, the final numbers, the risk range, the to-dos and the entries that stand out. Calculated, never entered.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member who has the project open reads both final numbers within 10 seconds, with one action and without scrolling in a window of 1280 by 768 points.
- **SC-002**: In 100 % of tested cases, the numbers match FR-028 and FR-016, and equal those in Work items and Risks.
- **SC-003**: In every tested project with missing estimates, the final numbers say so.
- **SC-004**: A member names the area that is furthest from its target within 10 seconds of seeing the table.
- **SC-005**: In a project whose estimates are all narrow and whose risks are all Low without an own impact, "What could blow up" lists nothing.
- **SC-006**: Every to-do, listed work item, listed risk and boundary leads to its place in one action.
- **SC-007**: Every setting of a project that can be changed, except its name, takes effect on the Summary and is named there.
- **SC-008**: With 1,000 work items, 500 risks and 500 boundaries, the page is usable within 2 seconds of opening, measured as in feature 005 (SC-004). Switching the unit
  responds within 0.1 second.
- **SC-009**: In 100 % of tested cases a non-member cannot see the Summary.
- **SC-010**: Everything on the page can be reached with the keyboard alone, and at widths of 320, 360, 768 and 1280 points the page does not scroll sideways.
- **SC-011**: For every calculated number, status and selected entry of the Test Project, a member can name the rule and repeat the result with only the page and its notes. The repeated result
  may differ by a tenth, because the page shows rounded numbers.

## Assumptions

**Choices about the numbers**

- **Risks are not part of the final numbers**: the request lists them after the final numbers as a range of their own, and feature 012 (FR-016) forbids adding the reserve
  to an estimate. The page says it beside the numbers, so a member can add the reserve on purpose.
- **Average is the plain average of the three numbers**: Expected is the weighted one. Average is the higher of the two when the
  pessimistic number lies further from the most likely one than the optimistic does.
- **Column names and order**: "Min" and "Max" are short names for the sums of optimistic and pessimistic numbers. "Most probable" is called "Most likely", and the order is
  lowest to highest, both as in Work items.
- **Shares are taken without the warranty**: the targets of the areas total 100 % without it, so the two could not be compared otherwise.
- **The limits of 3 and 10 points** are chosen for this app, not taken from a standard. Points are used instead of a ratio, because an area with a target of 2 % would else
  be "far off" at 3 %.
- **The limits of "What could blow up"** (3 %, the item's own expected effort, 1 %) are chosen too. The 1 % is where the level Medium begins in feature 012. The gap of
  an item is what a member entered, so the spread divisor does not change the list.
- **"Every risk happens"** is a plain sum, not a statistical range, which feature 012 rejected for the few risks of a project.
- **8 hours per man-day**: fixed, and not a setting.

**Choices about the page**

- **Final numbers first**: the request puts the table first and asks for a better layout. With twelve areas, the final numbers would start below the visible part of the
  screen.
- **One section "What could blow up"**: the request has the heading twice, the second time without content.
- **One note per number or list, not per row**: the rows show the numbers that the rule uses, so an icon in each of them would only repeat the text, as in feature 008.
- **"Show all" beyond five entries**: the request asks for five. The others can be shown, because the to-do counts all of them and a member would else not learn which they are.
- **The name "Summary"**: used for this page in the to-do list of the application and in feature 013. It stands after Risks, because it is the result of the sections above it.

**Scope**

- **Explanations in other sections**: Work items and Risks already have (i) icons at their calculated numbers (features 008 and 012) and stay as they are.
- **Data**: nothing new is stored, so no database publish is needed.
- **Changes to feature 004**: the target shares are compared with estimates for the first time.
- **Changes to feature 012**: the reserve is no longer shown in Risks only, and a risk can be opened by a link, as work items and boundaries can.
- **Changes to feature 013**: the warranty is taken from the estimate, without risks. Its text "as a percentage on top of the estimate" stays correct.
- **Changes to features 003 and 007**: the section menu gains a seventh section and the breadcrumbs its page.
- **Dependencies**: features 003, 004, 005, 006, 007, 008, 010, 012, 013 and 014.
- **Out of scope**: money and hourly rates, hours per man-day as a setting, the unit MD in other sections, limits as settings, the export itself, print and sharing with the client,
  the summary in the context for AI, history, comparing variants, and calendar time.
