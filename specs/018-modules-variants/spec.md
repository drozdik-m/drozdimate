# Feature Specification: Modules and Variants

**Feature Branch**: `018-modules-variants`

**Created**: 2027-01-01

**Status**: Draft

**Input**: User description: "Lets create spec for modules and variants. Left menu should now have "Variants" where you can create new modules and assign them to created variants. It can look like our
classic lists with drag&drop. Create a sortiment of colors which the modules will have for visual distinctions. Work items, risks and boundaries can be assigned to a modules. Chips with different
schemes will signal what variant is that." From the discussion before it: variants are optional and do not affect estimating while they are unused. Work that belongs to no module is in every
variant. An entry has at most one module. A module is something the client could say yes or no to.

## Clarifications

### Session 2027-01-01

- Q: Where do numbers follow a chosen variant? → A: Everywhere. Summary, Work items, Risks and Export share one switch, which also offers "All work". In Work items and Risks, entries outside the variant stay visible but dimmed.
- Q: How does the page connect modules to variants? → A: Modules are a list with drag and drop. Each variant is a card with a checkbox for every module and its totals, and the cards stand side by side.
- Q: Are the modules that a variant leaves out listed in the export? → A: Yes, as extra exclusions with their descriptions, by a checkbox of its own in Export. A to-do asks for missing descriptions, and a hint at the description says that it is also read as an exclusion.
- Q: Whose description is that? → A: The module's. Variants have only a name.
- Q: Is "Assign several" part of this feature? → A: Yes, for work items, risks and boundaries.
- Q: What does a member see who has never used the switch? → A: The first variant that has a module. Until there is one, "All work".
- Q: What if a move removes own modules? → A: The message says how many and offers "Undo", which moves the item back and restores them.
- Q: In which unit does the Variants section show effort? → A: In the one the member chose for the Summary, with the same switch between MH and MD.
- Q: Which totals in Work items and Risks name the chosen variant? → A: Those of the project. Totals of areas name it in their note and for assistive technology.
- Q: What happens to the entries of a deleted module? → A: They stay, without a module. A dialog first says how many they are and that they will count in every variant.

### Session 2027-01-02

- Q: Do the modules that a variant leaves out stand only in the export? → A: No, also on the Summary and in Boundaries, told apart from written exclusions and for reading only.
- Q: How does Boundaries know the variant? → A: It gets the switch of the other sections. Boundaries outside the variant are dimmed as in Risks.

## Terms Used in This Spec

- **Project**, **member**: feature 003. **Area**: 004. **Work item**, **branch**, **leaf**: 005. **MH**, **expected effort**, **range**: 008. **Boundary**, **exclusion**: 010. **Risk**, **risk reserve**, **own impact**: 012.
  **Warranty**: 013. **Summary**, **final numbers**, **to-do**: 015 and 016. **Export**, **part**, **detail**, **preset**: 017.
- **Module**: a piece of the project that a client could say yes or no to, such as "Profile picture". It has a name, a color and an optional description.
- **Variant**: one version of the project that could be offered, such as "Basic user". It is a name and a choice of modules.
- **Entry**: a work item, a risk or a boundary.
- **Own module**: the module a member assigned to an entry. **Followed module**: the module an entry has because of another entry: a work item from an item above it, a risk from its linked work item.
- **Module of an entry**: its followed module if there is one, else its own module, else none.
- **Left-out module**: a module that the chosen variant does not contain.
- **Chosen variant**: what the variant switch shows: one of the variants, or **All work**, which contains everything.
- **Chip**: the small label with the name and color of a module at an entry.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who want to estimate and offer more than one version of it.

### User Story 1 - Split a project into modules (Priority: P1)

The client is not sure about profile pictures. A member opens Variants, adds the modules "Sign-in" and "Profile picture", and assigns the work to them in Work items.

**Why this priority**: Modules are what variants are made of. They are useful alone, because they show what one piece of the project takes across all areas.

**Independent Test**: In the example project of FR-033, add its three modules, assign the work items, reload, and compare the expected effort of each module with the table there.

**Acceptance Scenarios**:

1. **Given** a project, **When** a member opens its menu, **Then** "Variants" stands between "Risks" and "Export". **When** the project has no module yet, **Then** the section explains in short what modules and variants are, and offers to
   add a module.
2. **Given** the section, **When** the member adds "Sign-in" and "Profile picture" with the keyboard, **Then** both are in the list, each with a color of its own, and the next empty input is ready.
3. **Given** a module, **When** the member opens its details, **Then** they can write its description and choose another color below the row, not in a dialog.
4. **Given** a project with a module, **When** the member hovers or focuses a work item without one, **Then** the row offers "Module". **When** they choose "Sign-in", **Then** it is stored at once and the row has its chip.
5. **Given** a branch, **When** it gets a module, **Then** every item below it follows, and its row shows the module as followed.
6. **Given** an item that follows a branch, **When** the member opens its chip, **Then** it says which item the module comes from and leads there.
7. **Given** a project without modules, **When** the member uses Work items, Risks and Boundaries, **Then** they look and work as before this feature.

---

### User Story 2 - Compose variants and compare them (Priority: P1)

The member adds the variants "Basic user" and "Full user management", ticks the modules of each and sees side by side what they take.

**Why this priority**: This is the answer the feature exists for: what each version of the project takes.

**Independent Test**: In the example project of FR-033, create both variants, tick their modules and compare every number with the table there.

**Acceptance Scenarios**:

1. **Given** modules, **When** the member adds a variant, **Then** a card with its name and one checkbox for each module appears after the other cards, with no module ticked.
2. **Given** a card, **When** the member ticks or unticks a module, **Then** it is stored at once and the totals of the card follow.
3. **Given** two variants, **When** the section is shown on a wide screen, **Then** their cards stand side by side with the same modules and totals in the same rows.
4. **Given** a variant, **When** the member duplicates it, **Then** a copy with the same modules follows it, with its name open for editing.
5. **Given** several variants, **When** the member reorders them, **Then** the order is stored, and the first one with a module is marked as the one that other sections show first.
6. **Given** a variant with work items that are not estimated, **When** its card is shown, **Then** it says how many, as every other total does.

---

### User Story 3 - See the whole estimate of one variant (Priority: P1)

Before a meeting, the member switches the Summary to "Basic user" and checks its final numbers, its areas and its to-dos.

**Why this priority**: The totals of a card do not say what stands out, what the risks add or whether an area is out of balance.

**Independent Test**: Choose each variant and "All work" in the example project and compare the numbers of the Summary, Work items, Risks and the cards. They are equal.

**Acceptance Scenarios**:

1. **Given** a project with a variant, **When** the member opens the Summary, **Then** a switch shows the name of the chosen variant and offers all variants and "All work".
2. **Given** the switch, **When** the member chooses a variant, **Then** every number, list, matrix and to-do of the Summary is that of the variant.
3. **Given** a chosen variant, **When** the member goes to Work items, Risks or Export, **Then** the same variant is chosen there.
4. **Given** a chosen variant, **When** Work items is shown, **Then** the entries outside the variant are dimmed, can still be read and edited, and do not count in any total.
5. **Given** a chosen variant, **When** Risks is shown, **Then** the same holds for risks, and the impacts that are a share of the project follow the expected effort of the variant.
6. **Given** a project without variants, **When** any section is shown, **Then** there is no switch, and everything counts as before.

---

### User Story 4 - Assign risks and boundaries (Priority: P2)

Uploaded pictures may need moderation. That risk matters only when the client wants profile pictures, so the member assigns it to this module. The same goes for the assumption that pictures stay below 5 MB.

**Why this priority**: Without it, a small variant would carry the risks and conditions of the large one. Work items come first, because they make up most of the number.

**Independent Test**: Assign a risk and an assumption to "Profile picture", link another risk to a work item in "Sign-in", choose "Basic user", and compare the risk reserve with FR-033 and the boundaries on the Summary.

**Acceptance Scenarios**:

1. **Given** a risk or a boundary, **When** the member uses its chip, **Then** it works as for a work item without anything above it.
2. **Given** a risk that is linked to a work item with a module, **When** its row is shown, **Then** it shows that module as followed, and its chip leads to the work item.
3. **Given** such a risk, **When** its link is removed or the work item has no module any more, **Then** the risk has its own module again, if it had one.
4. **Given** the Summary of a variant, **When** its boundaries are shown, **Then** those of left-out modules are missing, and the left-out modules end the exclusions.
5. **Given** a chosen variant, **When** Boundaries is shown, **Then** the boundaries outside it are dimmed and can still be edited, and its left-out modules stand in a list of their own below the exclusions, without any control to change them.

---

### User Story 5 - Assign many entries at once (Priority: P2)

The estimate was finished before anyone thought of variants. The member chooses "Assign several", picks "Profile picture" and clicks the twelve rows that belong to it.

**Why this priority**: Opening a menu for each of forty rows is tedious, and existing projects start exactly there. The chip alone is enough for new ones.

**Independent Test**: Assign ten work items on different levels to one module by mouse, and ten others by keyboard, without opening a menu for any of them.

**Acceptance Scenarios**:

1. **Given** a section with a module to assign, **When** the member chooses "Assign several", **Then** a bar offers all modules and "No module", and stays in view while the list scrolls.
2. **Given** a picked module, **When** the member presses a row, **Then** the entry gets it at once, and the row shows its chip.
3. **Given** the mode, **When** the member presses an entry that follows another one, **Then** nothing changes, and a message says where its module comes from.
4. **Given** the mode, **When** the member chooses "Done" or presses Escape, **Then** rows work as usual again.

---

### User Story 6 - Offer a variant to a client (Priority: P2)

The member chooses "Basic user" in Export and sends the PDF. The client reads the number of this variant and, under the exclusions, that it has no profile pictures.

**Why this priority**: The number has to reach the client together with what it does not include. The Summary already serves the team.

**Independent Test**: Export "Basic user" and "Full user management" of the example project with the preset Client and compare both with FR-027 to FR-031.

**Acceptance Scenarios**:

1. **Given** a project with variants, **When** the member exports, **Then** both exports name the variant and contain only its entries and numbers.
2. **Given** a variant that leaves out a module, **When** Boundaries with "Modules not included" is ticked, **Then** the exclusions end with the name and description of this module.
3. **Given** a module without a description, **When** the Summary is shown, **Then** a to-do asks for it and leads to Variants.
4. **Given** the description of a module, **When** the member edits it, **Then** a hint says that it is also read as an exclusion, with an example.

---

### Edge Cases

- **Module without entries**: allowed. It shows no effort instead of 0, and a variant that leaves it out still lists it as not included.
- **Module in no variant**: allowed. Its row says so, and its work counts only in "All work".
- **Variant without modules**: allowed. It contains the work without a module.
- **Two variants with the same modules**: allowed.
- **Modules without variants**: modules group the work, chips are shown, and there is no switch.
- **Modules that exclude each other**, such as a native and a web app: allowed. "All work" then adds up both, so the first variant with a module is shown first, not "All work". A warning about combinations that make no sense is out of scope.
- **Item with its own module below a branch that gets one**: the item loses its own and follows the branch. A message says how many items this concerned and offers "Undo".
- **Move of a work item under one that has or follows a module**: the moved item and everything below it follow it, and lose their own modules. A message says how many this concerned and offers "Undo".
- **Move out of a branch with a module**: the moved item has no module, unless it has its own, so it counts in every variant.
- **Branch with a kept estimate** (feature 008) whose children are all outside the variant: the branch is outside it too. Its kept estimate MUST NOT count, because it still is a branch.
- **Branch with only some children in the variant**: it is in the variant, and its sums contain only those children.
- **Area without work in the chosen variant**: it is named below the table of the Summary with the other areas without effort.
- **Nothing estimated in the chosen variant**: as in a project in which nothing is estimated.
- **Fixed work such as project management without a module**: it is as large in a small variant as in a large one. The shares of the areas are those of the variant, so the Summary shows when it is out of proportion.
- **Exclusion with a module**: it applies only when the module is included, such as "No video as a profile picture". For "No profile pictures" the left-out module itself is enough.
- **Undo of a deleted entry**: it returns with its own module. When that module is gone, it returns without one, and the message says so. When something above it has a module by then, it follows that.
- **Duplicate**: the copy has the same own modules as the original.
- **Risk with an own module that follows its work item**, when the followed module is deleted: the risk gets its own module again (FR-017). When its own module is deleted, nothing changes at first, and it has none once there is nothing to follow.
- **Risk linked to a branch whose items have different modules**: the branch has no module to follow, so the risk uses its own or is in every variant, also in one that contains nothing of the branch.
- **Link from a risk in the variant to an entry outside it**: Risks shows the link as always. The Summary and both exports leave the link out.
- **Variant or module named like a fixed choice**, such as "All work": allowed. The fixed choices stand apart at the end.
- **Module deleted by someone else** while a member assigns it: the change is refused with the reason, and the offered modules are refreshed.
- **Chosen variant deleted**: the switch shows what a member sees who has never used it (FR-023).
- **Variants cannot be loaded**: Work items, Risks, Boundaries, Summary and Export say so and offer another try. They show no totals instead of wrong ones. The entries stay usable, but cannot be assigned.
- **Long names of modules**: a chip cuts them off and shows them in full on hover and focus. On a card and in an export they wrap.
- **As for areas and boundaries** (features 004, 010 and 011): taken names, texts above the limit or cleared to empty, repeated clicks, changes by someone else, lost answers, ended session, lost access and deleted project.

## Requirements *(mandatory)*

### Functional Requirements

**Modules**

- **FR-001**: A module MUST have a name of 1 to 60 characters after trimming, unique in the project as for areas (feature 004, FR-003), a color of FR-004, and a position without gaps. It MAY have a description: plain text of up to 1,000
  characters with line breaks kept.
- **FR-002**: A project MUST have at most 30 modules. An add beyond the limit MUST change nothing and MUST name the limit.
- **FR-003**: Members MUST be able to add, rename, describe, recolor, reorder and delete modules. Adding, editing in place, details below the row and reordering by mouse, touch and keyboard MUST follow the rules of the list of boundaries
  (feature 010), without pasting several lines and without duplicating.
- **FR-004**: The app MUST offer a fixed set of 10 module colors: Violet, Indigo, Blue, Cyan, Teal, Olive, Orange, Brown, Pink and Gray.
  - A new module MUST get the first color that the fewest modules of the project have. A member MAY choose any color, also one that is in use.
  - Each color MUST have a name that the choice shows. Text on it MUST have a contrast of at least 4.5 to 1.
  - Module colors MUST be told apart from the colors of risk levels and area statuses. The developer MUST approve the exact shades in the workshop.
- **FR-005**: The description of a module MUST have this hint: "What the module contains. Write it so that it also reads as an exclusion: when a variant leaves the module out, the export lists it under what is not included. Example:
  Uploading, cropping and storing a photo of the user."
- **FR-006**: Each row of a module MUST show its color, name, whether it has a description, the expected effort of its work items with the number of those not estimated, how many work items, risks and boundaries have it, and how many
  variants contain it. It MUST NOT show a range, because ranges of modules do not add up to that of a variant. Here and in FR-007, entries that follow are counted too, and work items without branches.
- **FR-007**: Deleting a module MUST ask for confirmation. The dialog MUST name the module, say how many work items, risks and boundaries will lose it, that they stay and, without another module, will count in every variant, and that this cannot be undone. With none,
  it says nothing about them. The entries then have no module, and no variant contains it. When the numbers have grown since the dialog opened, the delete MUST be refused and the new ones shown.

**Variants**

- **FR-008**: A variant MUST have a name of 1 to 60 characters with the rules of FR-001, a position without gaps, and any number of modules of the same project. A project MUST have at most 10.
- **FR-009**: Members MUST be able to add, rename, duplicate, reorder and delete variants, and to add and remove their modules. Each change MUST be stored at once.
  - A new variant has no modules and stands last. A new module is in no variant.
  - A copy MUST have the same modules, stand directly after the original and get a free name, such as "Basic user (2)", shortened before the number when it would be longer than 60 characters.
  - Deleting MUST ask for confirmation, name the variant and say that no work is deleted.
- **FR-010**: Each variant MUST be a card with its name, one checkbox for each module in the order of the modules, and these totals: expected effort with its range, the same with the warranty, the risk reserve, and how many work items are not
  estimated. Each checkbox MUST show the color, name and expected effort of its module. The card MUST also show the expected effort of the work without a module as a fixed first line, "Work in every variant".
- **FR-011**: On a wide screen the cards MUST stand side by side with the same rows at the same height, so they can be compared. When there is no room, they MUST wrap. On a phone they MUST stand below each other. The page MUST NOT scroll
  sideways at 320 points.
- **FR-012**: The first variant that has a module MUST be marked as the one shown first in other sections, with a text that says so.

**Section**

- **FR-013**: The project menu MUST have the section "Variants" with an icon of its own between "Risks" and "Export", with its own address and breadcrumbs "Projects > *project name* > Variants". It MUST show the modules first and the variants
  below. Without modules, it MUST explain what a module is, with examples, and that work without a module is included in all variants. It MUST then offer only to add a module.
  All effort in the section MUST be in MH or MD, with the switch and the remembered choice of feature 015 (FR-005).
- **FR-014**: Only members of the project MAY see or change its modules, variants and assignments, under the same rules as its boundaries. Deleting a project MUST delete them.

**Assigning entries**

- **FR-015**: An entry MUST have at most one own module, of the same project. It MUST be optional. An entry without a module MUST be in every variant.
- **FR-016**: A work item below an item with an own module MUST follow it and MUST NOT have one of its own, so on the way from the top of an area to a leaf there is at most one own module.
  - Assigning a module to a branch MUST remove the own modules below it. When there were any, a message MUST say how many and offer "Undo", which restores them all and the former module of the branch.
  - Removing the module of a branch MUST leave everything below it without one.
  - A move MUST keep the own modules of the moved items, unless they now follow another item. When a move changes the module of the moved item, a message MUST say which module it has now, or that it counts in every variant. When the move removed own modules, the message MUST also say how many and offer "Undo",
    which moves the item back and restores them.
- **FR-017**: A risk that is linked to a work item MUST follow the module of this item, if it has one. Its own module MUST be kept meanwhile, have no effect, and apply again when there is nothing to follow. The boundary a risk is linked to MUST
  NOT matter.
- **FR-018**: Assigning MUST NOT change any other content of an entry. It MUST NOT refuse another member's edit of the text, details, estimate or place of the same entry, nor the other way round. Two members who assign the same entry MUST NOT
  overwrite each other unnoticed.
- **FR-019**: Duplicating an entry MUST copy the own modules. Undoing a delete MUST restore them as in Edge Cases.

**Chip**

- **FR-020**: When the project has a module, each row of Work items, Risks and Boundaries MUST have one place for the chip:

  | Module of the entry | Row shows | Pressing it opens |
  |---------------------|-----------|-------------------|
  | Own | A bordered chip with the name, in the color of the module | The choice, with this module marked |
  | Followed | The name after an arrow, quieter and without border | A note that names the entry it comes from, with a link to it |
  | None | Nothing until the row is hovered or focused, then "+ Module" | The choice |

  - The choice MUST offer all modules in their order with their colors, "No module", and "New module…", which adds a module by its name and assigns it in one step. It MUST be usable by typing a part of a name.
  - On touch input and where a list is narrow, "Module" MUST be in the menu of the row. A chip MUST then stand on a second line, and only in rows that have one.
  - In Work items, the place MUST be the same in every row, on every level and in every area. The numbers MUST stay in their columns, and the name MUST keep the width of feature 005 (FR-013).
  - Assistive technology MUST get the name of the module and, for a followed one, where it comes from.
- **FR-021**: Without modules, none of this MUST be visible, and no row may change its look.

**Assign several**

- **FR-022**: Work items, Risks and Boundaries MUST offer "Assign several" when the project has a module. It MUST open a bar with all modules, "No module" and "Done", which stays in view. One choice is always picked, at first the first module.
  - Pressing a row by mouse or touch, or by Enter or Space while it has the focus, MUST assign the picked choice at once. An entry that has it already stays as it is.
  - An entry that follows another one MUST NOT change, and a message MUST say where its module comes from.
  - Meanwhile rows MUST NOT open for editing, be dragged or offer their actions. Folding areas and branches MUST still work.
  - "Done", Escape and leaving the section MUST end the mode. Assignments that are still being stored MUST go on.
  - Each assignment MUST be announced, with the message of FR-016 where it applies.

**Variant switch and numbers**

- **FR-023**: When the project has a variant, Summary, Boundaries, Work items, Risks and Export MUST have a switch with all variants in their order and then "All work". They MUST share one choice. It MUST start with the first variant that has a module, or with "All work" while there is none,
  and follow this rule until the member chooses. Their choice MUST be remembered per project on their device. An (i) icon MUST explain what the chosen variant contains. Without a variant there is no switch, and "All work" applies.
  Sections without a switch always use "All work": the efforts of the modules in Variants, and the matrix explained in Settings.
- **FR-024**: What a variant contains MUST follow from these rules alone:
  - A leaf, a risk or a boundary is in it when it has no module, or when the variant contains the module of the entry.
  - A branch is in it when at least one leaf below it is.
  - Whether an item is a branch or a leaf follows from all items, never only from those in the variant.
- **FR-025**: While a variant is chosen, every total, range, share, share status, risk impact, reserve, count of missing estimates or ratings, and every rule of what stands out MUST be calculated as if the project had only the entries in the
  variant. Target shares, warranty and the settings of the estimation are those of the project. "All work" MUST give the numbers the project had before this feature.
- **FR-026**: In Work items, Risks and Boundaries, entries outside the variant MUST stay in their place, be dimmed and keep their own numbers, and MUST be editable. The impact of a risk that is a share of the project
  MUST use the expected effort of the chosen variant for all risks on the page, so there is one scale. Dimmed text MUST keep a contrast of at least 4.5 to 1. That an entry is outside MUST also be
  recognizable without color and be given to assistive technology. The totals of the project (expected effort and risk reserve) MUST name the chosen variant. Totals of areas MUST name it in their (i) note and for assistive technology.
- **FR-041**: While the chosen variant leaves out modules, they MUST be shown as exclusions in Boundaries and on the Summary, in the order of the modules, with their colors and under "Not in *variant name*".
  - In Boundaries they MUST be a list of their own below the exclusions, with their descriptions and how many they are. The count of the group "Exclusions" MUST NOT include them.
  - On the Summary they MUST stand in a box of their own below the written exclusions, where "Not in *variant name*" is a subheading, so it never looks like an entry. They have no descriptions and MUST count as exclusions.
  - Here and wherever a text contains the name of a variant or a module, the name MUST be told apart from the words around it, by a background or, where a text has no style, by quotes.
  - They MUST be for reading only in both places and lead to Variants. With "All work", or when nothing is left out, neither place shows anything of this.
  - To-do 11 MUST still look only at written exclusions.
- **FR-034**: The Summary MUST show only entries in the variant. Its to-dos (feature 016, FR-014) MUST count the entries of the variant, except numbers 2, 4, 8 and 11, which look at the whole project. A new to-do MUST follow as number 12 in
  "Worth a check". It applies when modules have no description, in the whole project, whatever variant is chosen:

  | # | Finding and advice | Link |
  |---|--------------------|------|
  | 12 | **2** modules have no description. The client reads it when a variant leaves them out. | Open Variants |

  For one module, the words MUST be in the singular: "**1** module has no description. The client reads it when a variant leaves it out."

**Export**

- **FR-027**: While a variant is chosen, both exports MUST contain only its entries and numbers, as on the Summary. They MUST name the variant below the project name. With "All work", or in a project without variants, they MUST NOT mention
  variants.
- **FR-028**: When the project has a variant, Export MUST offer a new detail of Boundaries, after "Descriptions and sources":

  | Group | Part | Description | Internal | Client | Developer |
  |-------|------|-------------|----------|--------|-----------|
  | Background | ↳ Modules not included | Adds the modules that this variant leaves out to the exclusions, with their descriptions. | | ✔ | ✔ |

- **FR-029**: This detail MUST add each left-out module after the exclusions of the project, in the order of the modules, as its name followed by its description, or the name alone. It MUST NOT depend on "Descriptions and sources".
- **FR-030**: The detail MUST say that it is empty when no module is left out, also with "All work". Boundaries counts as a part with content when it has a boundary in the variant, or when this detail is ticked and has content.
- **FR-031**: The report MUST keep its variant when it is reloaded or opened again by its address. When that variant is gone, the address MUST lead to Export. The suggested file name MUST contain the name of the variant. Everything else of
  feature 017 stays, also the rule that nothing of an unticked part reaches an export.

**Numbers of the example project**

- **FR-032**: The server and the pages MUST calculate the same numbers for every variant and have the same test cases, as in feature 015 (FR-032).
- **FR-033**: A project with default settings, a warranty of 20 % and the content below MUST give these results. All items are in one area. "User accounts" is the branch above all others.

  | Work item | O / M / P | Expected | Module |
  |-----------|-----------|----------|--------|
  | Database tables | 8 / 12 / 16 | 12.0 | none |
  | Login page | 10 / 16 / 28 | 17.0 | own: Sign-in |
  | Logout | 2 / 3 / 4 | 3.0 | own: Sign-in |
  | Profile picture (branch) | kept: 20 / 30 / 40 | – | own: Profile picture |
  | ↳ Upload and crop | 10 / 14 / 24 | 15.0 | followed: Profile picture |
  | ↳ Image storage | 6 / 8 / 16 | 9.0 | followed: Profile picture |
  | Single sign-on | 12 / 20 / 40 | 22.0 | own: Single sign-on |

  | Risk | Rating | Own impact | Module |
  |------|--------|------------|--------|
  | 1 | Possible, Major | – | none |
  | 2 | Unlikely, Moderate | 20 MH | own: Profile picture |
  | 3 | Possible, Minor | 10 MH | followed from "Login page": Sign-in |

  | | Basic user | Full user management | All work |
  |---|---|---|---|
  | Modules | Sign-in | Sign-in, Profile picture | all |
  | Leaves that count | 3 | 5 | 6 |
  | Expected effort | 32.0 | 56.0 | 78.0 |
  | Range at 80 % | 27 to 37 | 49 to 63 | 67 to 89 |
  | With warranty | 38.4 | 67.2 | 93.6 |
  | Range with warranty | 33 to 44 | 59 to 76 | 81 to 106 |
  | Impact of risk 1 | 3.2 | 5.6 | 7.8 |
  | Risk reserve | 5.3 | 10.2 | 11.1 |
  | Modules not included | Profile picture, Single sign-on | Single sign-on | none |

  The modules take 20.0 (Sign-in), 24.0 (Profile picture) and 22.0 (Single sign-on), and the work in every variant 12.0.

**Sample data**

- **FR-035**: The "Test Project" seed MUST contain modules and variants that fit the project and read as real. Their exact content and the expected numbers of each variant MUST be proposed in the plan and approved by the developer. With "All
  work", the seeded project MUST keep the numbers of features 015 to 017. The texts of the seed's card and dialog MUST mention variants. It MUST include:

  | # | Situation |
  |---|-----------|
  | 1 | At least 4 modules and 3 variants, one of which contains every module |
  | 2 | A module with work items in at least 3 areas, one without a description, one without any entry |
  | 3 | A branch with an own module, a branch with items of different modules, and work without a module in most areas |
  | 4 | A risk with an own module, one that follows its work item, and a boundary of each type with a module |
  | 5 | A name of exactly 60 characters, and accented letters in a description |

**Use and quality**

- **FR-036**: Conflicts, repeats, failed stores, ended sessions, focus and announcements MUST follow the rules for boundaries (feature 010, FR-007), for modules, variants and assignments alike. Everything MUST work by mouse, touch and keyboard
  and with assistive technology. No meaning may depend on color alone.
- **FR-037**: The rules of FR-001, FR-002, FR-004, FR-007 to FR-009, FR-015 to FR-019, FR-024, FR-025, FR-033 and FR-034 MUST have unit tests, including every limit, the modules after each move, duplicate, delete and undo, and the kept
  estimate of a branch whose children are all outside the variant.
- **FR-038**: Every new or changed action on the server MUST have integration tests for success, edge cases, failures and access, as in feature 005 (FR-033), including a module of another project.
- **FR-039**: The frontend MUST have automated tests for both lists, every state of the chip, "Assign several" by mouse and keyboard, the switch and its memory in all five sections, dimmed entries, left-out modules in Boundaries and on the Summary, the new to-do, the exports with a
  left-out module, and a project without modules in which nothing has changed.
- **FR-040**: New or changed reusable components MUST have workshop stories with their states at desktop and phone width, among them the chip in every color. The developer MUST approve them before pages use them.

### Key Entities

- **Project** (existing, feature 003): gains an ordered list of modules and an ordered list of variants.
- **Module**: name, color, optional description and position. Belongs to one project.
- **Variant**: name, position and the modules it contains. Belongs to one project. A module can be in any number of variants.
- **Work item** (feature 005), **Risk** (feature 012) and **Boundary** (feature 010), all existing: each gains an optional own module.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Starting from an estimated project with 40 work items, a member has two modules, two variants and all items assigned within 5 minutes.
- **SC-002**: With "Assign several", assigning 20 entries to one module takes at most 23 presses.
- **SC-003**: In 100 % of tested cases, the numbers of a variant are the same on its card, in Work items, in Risks, on the Summary and in both exports, and match FR-033.
- **SC-004**: In a project without modules, every number and every row is the same as before this feature, and the only visible difference is the new item in the menu.
- **SC-005**: In 100 % of tested cases, the expected effort of all modules and of the work without a module adds up to that of "All work".
- **SC-006**: A member who sees the cards of two variants names the difference in effort and the modules that cause it within 15 seconds.
- **SC-007**: In 100 % of tested exports of a variant, no entry of a left-out module appears, apart from the module itself under the exclusions.
- **SC-008**: A person who does not know Drozdimate reads the Client report of "Basic user" and says within 1 minute that profile pictures are not included.
- **SC-009**: With 1,000 work items, 500 risks, 30 modules and 10 variants, switching the variant shows the new numbers within 1 second, and editing stays as responsive as before.
- **SC-010**: Every operation can be completed with the keyboard alone and at a width of 360 points.

## Assumptions

**Choices made without asking**

- **The chip names a module, not a variant**: "chips … will signal what variant is that" is read this way, because a module can be in several variants. Whether an entry is in the chosen variant is shown by dimming.
- **Order decides which variant is shown first**: reordering the cards is then the only setting for it. Once a variant has a module, "All work" is never shown by accident when modules exclude each other.
- **Deleting a module or a variant asks first and cannot be undone**, as for areas. A module can concern hundreds of entries, which an undo would have to find again.
- **A moved item follows its new place**: taking the old module along would be a second rule to remember. The message of FR-016 says when this changes what counts.
- **Exports name no modules at the entries**: a client has no use for them.
- **The limits of 30 modules and 10 variants** are estimates. More would fit neither the cards nor a conversation with a client.
- **Two modules can have the same color**: with more than ten there is no other way, and the name is always shown.

**Guidance for members** (the explanation of FR-013 shows only that work without a module is in every variant)

- A module is something the client could say yes or no to. Parts that are never offered apart are one module.
- Work that every variant needs gets no module. Work that only some modules share becomes a module of its own.
- Work that is larger in one variant gets an additional work item for the difference, not a second estimate.

**Scope**

- **Changes to features 005, 010 and 012**: rows gain the chip, and delete, undo, duplicate and move also handle modules. A move can now show a message (FR-016), other than feature 005 (FR-024) says.
- **Changes to features 015 and 016**: the Summary gains the switch and to-do 12, and its rules take a variant.
- **Changes to feature 017**: in a project with a variant, Export gains the switch, the detail of FR-028 and the name of the variant. The results of its FR-029 hold for "All work", with "Modules not included" empty.
- **Change to Settings**: in a project with a variant, the explained matrix says that its hours are those of all work.
- **Changes to features 003, 006 and 007**: the menu, the seed and the breadcrumbs gain the section.
- **Database**: new tables and columns are added to the database project and published by the developer, per the constitution. No production data exists, so nothing is migrated, and projects in the local and test databases are deleted before
  publishing.
- **Dependencies**: features 003 to 008, 010 to 013 and 015 to 017.
- **Out of scope**: several variants in one export, different estimates, warranties, settings or target shares for each variant, modules that require or exclude each other, documents and areas with a module, filtering a list by module,
  duplicating a whole project, prices in money, and a history of variants.
