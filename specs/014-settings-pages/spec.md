# Feature Specification: Settings Pages

**Feature Branch**: `014-settings-pages`

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "I would like to improve the settings. Add subcategory in the left menu for each settings. Warranty should also have the "Use default"
button - all later project settings should have this. I suggest menus for: General, Estimation, Risks, Warranty. The Settings itself will provide list of settings
cards for direction."

## Clarifications

### Session 2026-12-29

- Q: What happens when both submenus are unfolded and the menu is taller than the window? → A: The menu scrolls inside itself.
- Q: How high is that menu, when the header and the project name stand above it? → A: As high as the room below its top edge in the window. It grows while the page is
  scrolled.
- Q: How do texts name the section "Risks", now that a settings page has the same name? → A: As the project's Risks, with a link to the section.
- Q: Does the warranty text speak of the usual value or of the default? → A: Of the default, like the button "Use default".

## Terms Used in This Spec

- **Project**, **member**, **section menu**: as defined in feature 003. **Submenu**: the second level of the section menu, as in feature 009.
  **Estimation settings**: feature 008. **Warranty**: feature 013.
- **Settings page**: one page below Settings that covers one topic, with one or more settings or an explanation. This feature has four: General, Estimation, Risks and
  Warranty.
- **Settings overview**: the page that "Settings" opens. It shows one card for each settings page.
- **Default**: the value a setting has in a new project.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project. Today all settings stand on one long page, and a member scrolls past the texts about estimation and risks
to reach the warranty.

### User Story 1 - Open one settings topic from the menu (Priority: P1)

A member wants to change the warranty. They choose "Settings" in the left menu, see General, Estimation, Risks and Warranty below it, and choose "Warranty". The page
shows the warranty and nothing else.

**Why this priority**: It is the main request, and the other stories build on the separate pages.

**Independent Test**: On a wide screen, open each of the four pages from the submenu. Check that each holds the content listed in FR-002, that its entry is marked,
and that its address opens the same page after a reload.

**Acceptance Scenarios**:

1. **Given** a project on a screen of 1024 points or wider, **When** the member chooses "Settings", **Then** the overview opens, and the submenu below "Settings"
   unfolds with General, Estimation, Risks and Warranty, in this order.
2. **Given** the submenu, **When** the member chooses an entry, **Then** that page opens, its entry is marked as the current page, and the breadcrumbs end with
   "Settings > *page name*".
3. **Given** any section, **When** the member uses the arrow beside "Settings", **Then** the submenu unfolds or folds and the page stays.
4. **Given** the address of a settings page, **When** a member opens it, **Then** that page is shown with the submenu unfolded.
5. **Given** an unsaved change on a settings page, **When** the member opens another settings page, the overview or another section, **Then** they are warned as in
   feature 003.
6. **Given** a note in Work items or Risks that links to an explanation in Settings, **When** the member follows it, **Then** the place given in
   FR-006 opens and has the focus.

---

### User Story 2 - Find the right settings page on the overview (Priority: P1)

A member does not know where the width of the ranges is set. They choose "Settings", read four short cards, and open "Estimation".

**Why this priority**: On screens narrower than 1024 points the menu has no second level, so members find the settings pages through the cards there.

**Independent Test**: At phone width, open Settings, go to each page through its card, and return through the breadcrumbs.

**Acceptance Scenarios**:

1. **Given** a project, **When** the member opens Settings, **Then** they see one card for each settings page, in the order of the submenu. Each has the icon and name
   used in the submenu and a short text that says what is on the page.
2. **Given** a card, **When** the member chooses it by mouse, touch or keyboard, **Then** its page opens.
3. **Given** a phone, **When** the overview is shown, **Then** the cards stand below each other and the page does not scroll sideways.
4. **Given** a settings page on a phone, **When** the member chooses "Settings" in the breadcrumbs or in the menu, **Then** the overview opens.
5. **Given** a card, **When** the member opens it with the keyboard, **Then** the focus is on the heading of the page that opens.

---

### User Story 3 - Return the warranty to its default (Priority: P2)

A member raised the warranty to 30 % for a client who then accepted the usual terms. They choose "Use default", see 20 %, and save.

**Why this priority**: It saves the member from looking up the default, and makes Warranty work like Estimation. Typing 20 gives the same result today.

**Independent Test**: Set the warranty to 30 and save. Choose "Use default", see 20 in the field, reload without saving and see 30. Repeat with "Save" and see 20
after a reload.

**Acceptance Scenarios**:

1. **Given** a warranty of 30 %, **When** the member chooses "Use default", **Then** the field shows 20 and nothing is stored until they save.
2. **Given** a field that shows 20, **When** the page is shown, **Then** "Use default" is unavailable.
3. **Given** an empty or invalid field, **When** the member chooses "Use default", **Then** the field shows 20 and its error disappears.
4. **Given** a stored 30 % and a field filled by "Use default", **When** the member leaves without saving, **Then** they are warned as for any unsaved change.

---

### User Story 4 - Future settings follow the same pattern (Priority: P3)

A developer adds a setting in a later feature. The project's rules tell them that it belongs on the settings page of its topic, or on a new one with a menu entry and a
card, and that it needs a way back to its default.

**Why this priority**: The user asked for the default action in all later settings. It has no effect for members until the next setting is added.

**Independent Test**: Read the constitution and find the rule and its item in the check list for plans. Add a trial settings page with one entry and see it in the
submenu and on the overview.

**Acceptance Scenarios**:

1. **Given** the constitution, **When** a feature with a new project setting is planned, **Then** the rule of FR-014 is part of the check list for its plan.
2. **Given** a new settings page, **When** a developer defines its name, icon and text once, **Then** the submenu, the breadcrumbs, the overview and the heading of
   the page use them.

---

### Edge Cases

- **Two entries named "Risks"**: the section of the project and the settings page below "Settings". The indentation in the submenu and the breadcrumbs tell them apart.
  Assistive technology learns that the second one belongs to Settings.
- **Unknown address below Settings**: it leads to the overview.
- **Earlier address of a part of Settings** (such as a bookmark to the calculation): it leads to the overview, one step from the page. Links inside the application lead
  to the new pages.
- **Project renamed on General**: the heading, the breadcrumbs and the home page show the new name, as in feature 003.
- **Project deleted on General while the new name is not saved**: the member is not warned about the name, as today.
- **Warranty changed by another member after "Use default"**: saving is refused as in feature 013. The field keeps 20.
- **Work items cannot be loaded**: the Risks page still explains the matrix, as today.
- **Submenus of Documents and Settings**: each folds and unfolds on its own. Both can be unfolded.
- **Menu taller than the room for it** (many documents, both submenus unfolded, a low window): the menu scrolls inside itself.

## Requirements *(mandatory)*

### Functional Requirements

**Settings pages**

- **FR-001**: Settings MUST consist of an overview and the pages General, Estimation, Risks and Warranty, in this order. Each MUST have its own address and its name
  as its heading.
- **FR-002**: The pages MUST hold today's content of Settings, each part on one page only:

  | Page | Content | Can be changed |
  |------|---------|----------------|
  | General | Project name, "Delete project" | yes |
  | Estimation | Introduction, the three estimation settings, "How it is calculated", further reading | yes |
  | Risks | The explanation of the matrix, the own impact and the reserve | no, it is for reading only |
  | Warranty | The text of FR-018 and the percentage of feature 013 | yes |

- **FR-003**: "Delete project" MUST stay visually separated, marked as destructive and last on its page, with the confirmations of feature 003.
- **FR-004**: The rules for saving, limits, conflicts, failed saves and access MUST stay those of features 003, 008, 012 and 013. This feature MUST NOT change a stored
  value.
- **FR-005**: Leaving a settings page with unsaved changes MUST warn as in feature 003, also when the member moves to another settings page or the overview. As in
  feature 003, deleting the project does not ask about a name that is not saved.
- **FR-006**: The links from Work items and Risks to Settings (feature 008, FR-039, and feature 012, FR-029) MUST lead to these places, and the focus MUST move
  there:

  | Link | Leads to |
  |------|----------|
  | Estimation settings | The heading of the Estimation page |
  | How it is calculated | "How it is calculated" on the Estimation page, unfolded |
  | How risks are rated | The heading of the Risks page |

- **FR-018**: Texts in Settings MUST name the section as the project's Risks, with a link to it, so it is not confused with the settings page. The Warranty page MUST show
  this text, with "Risks section" as the link:

  > Extra effort for fixing defects free of charge after delivery, as a percentage on top of the estimate. The default is 20 %.
  >
  > What may go wrong during the project belongs in the project's Risks section, which has its own reserve.

  The second sentence on the Risks page MUST read, with "Risks" as the link:

  > In the project's Risks, you place each one in a matrix instead of guessing hours directly.

**Menu and breadcrumbs**

- **FR-007**: On screens of 1024 points and wider, "Settings" MUST have a submenu with the four pages, each with its icon and name. It MUST follow the rules of the
  submenu of "Documents" (feature 009, FR-019 and FR-020) for folding, marking, keyboard, touch and assistive technology.
- **FR-019**: When the menu is taller than the room between its top edge and the bottom of the window, it MUST be as high as that room and scroll inside itself, so that
  every entry can be reached without scrolling the page. It MUST grow with the room while the page is scrolled. The current entry MUST be in sight when its page opens. With
  enough room, the menu MUST look as it does today.
- **FR-008**: On narrower screens the menu MUST stay a single row without a second level. "Settings" in the row MUST open the overview, and MUST be marked while a
  settings page is open.
- **FR-009**: The breadcrumbs MUST be "Projects > *project name* > Settings" on the overview, with "> General", "> Estimation", "> Risks" or "> Warranty" added on the
  pages.

**Overview**

- **FR-010**: The overview MUST show one card for each settings page, in the order of the submenu, with the icon, the name and this text:

  | Card | Text |
  |------|------|
  | General | Rename the project or delete it. |
  | Estimation | How wide the ranges of the estimate are, and how they are calculated. |
  | Risks | How the risk matrix turns a rating into man-hours. For reading only. |
  | Warranty | Extra effort for fixing defects free of charge after delivery. |

- **FR-011**: Each card MUST open its page as a single link that works by mouse, touch and keyboard, shows visible focus, and is announced with its name and text.
  The focus MUST move to the heading of the page that opens, because the card is gone.

**Defaults**

- **FR-012**: The Warranty page MUST have a "Use default" action beside "Save". It MUST fill in the default of 20 % without storing it, and MUST be unavailable while the
  field shows the default.
- **FR-013**: "Use defaults" of the estimation settings MUST keep its behaviour. The action MUST be named "Use default" on a page with one setting and "Use defaults" on a
  page with several.
- **FR-014**: The constitution MUST gain this rule, and its check list for plans a matching item: a new project setting stands on the settings page of its topic, or
  on a new one that has a menu entry and a card, and the page offers "Use default" or "Use defaults" for its settings. The rule does not apply to values without a
  default, such as the project name, or to pages for reading only. The user approves the amendment.
- **FR-015**: The name, icon and text of a settings page MUST be defined once. The submenu, the breadcrumbs, the overview and the heading of the page use them.

**Quality**

- **FR-016**: Automated tests MUST cover the content and address of each page, the cards, the submenu, the breadcrumbs, the links of FR-006, the focus after opening
  a card, the unsaved-changes warning between settings pages, an unknown address, and "Use default" with a changed, unchanged, empty and invalid field.
- **FR-017**: The workshop stories MUST show the submenu with icons, a menu taller than the room for it, the overview at desktop and phone width, the card in its hover,
  pressed and focus states, and the warranty form with "Use default" available and unavailable. The developer MUST approve them before the pages use them.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From any section of a project, a member reaches any settings page in at most two actions, on a wide screen and on a phone.
- **SC-002**: 100 % of what Settings offers today is available on exactly one of the four pages.
- **SC-003**: A member who has the Warranty page open returns to the default and saves it in two actions, without typing.
- **SC-004**: 100 % of the links from Work items and Risks to Settings lead to the place given in FR-006.
- **SC-005**: In 100 % of tested cases, leaving a settings page with unsaved changes warns the member first, except when they delete the project.
- **SC-006**: At widths of 320, 360, 768 and 1280 points, no settings page and no overview scrolls sideways.
- **SC-007**: Every operation of this feature can be completed with the keyboard alone.

## Assumptions

- **General holds the name and "Delete project"**: the request names four pages, and both concern the project as a whole.
- **No "Use default" on Risks and General**: Risks has nothing to change, and a project name has no default.
- **Cards show no current values**: the request calls them directions. A card therefore does not say that the warranty is 20 %.
- **The texts of the cards are a proposal**: the developer can change them at the workshop review.
- **Changes on several pages are not kept together**: today a member can type in several parts of Settings and save each. With separate pages the warning asks them to save
  or discard before moving on.
- **Who may see and change settings**: every member, as today.
- **Data**: nothing new is stored, so no database publish is needed.
- **Changes to feature 009**: a second section uses the submenu. The rule that all sections stay in sight becomes that of FR-019 when the menu is taller than the
  room for it.
- **Changes to feature 013**: its assumption that no "Use default" action is needed no longer holds. The place of the Warranty part (FR-003 there) is replaced by a
  page, and its text (FR-004 there) by that of FR-018.
- **Changes to features 003, 008 and 012**: their parts of Settings move to pages of their own. One sentence of the risk texts (feature 012) changes with FR-018.
- **Dependencies**: section menu, project name and deletion (feature 003), breadcrumbs (007), estimation settings (008), submenu (009), explanation of risks (012),
  warranty (013).
- **Out of scope**: new settings, editable risk percentages, defaults for a whole organization, a search in settings, and settings of a person.
