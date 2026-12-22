# Feature Specification: Breadcrumbs

**Feature Branch**: `007-breadcrumbs`

**Created**: 2026-12-22

**Status**: Draft

**Input**: User description: "Please add support for proper breadcrumbs. Each page should have its breadcrumb and all parent pages that I can go back to. For example, projects should have "Projects > Project 123" where the Projects is the homepage I can click back to. Each breadcrumb should have an icon and a text and optional link if the crumb is not the latest. Add component for that and good code support. let me approve the component first. Make sure in the future all pages have breadcrumbs as a rule. It should be compact as to not cause big header. Account for mobiles as always."

## Clarifications

### Session 2026-12-22

- Q: Is the open section of a project the last crumb? → A: Yes: "Projects > Project 123 > Areas". The project
  crumb is then a link and opens Description.
- Q: Where do the breadcrumbs sit? → A: On one small line above the page heading, in place of the "All projects"
  back link. The application header does not change.
- Q: What happens on a phone when they do not fit? → A: They stay on one line. Parent crumbs shrink to their icons
  first, then long names are cut with an ellipsis.
- Q: What does a person see when Areas or Work items of an open project fails to load? → A: The error appears inside
  the project, with "Try again". Heading, section menu and breadcrumbs stay. Until now the "server error" page
  replaced the whole application.

## Terms Used in This Spec

- **Crumb**: one page in the breadcrumbs, shown as an icon and a text.
- **Breadcrumbs**: the line of crumbs from the projects home to the current page.
- **Current crumb**: the last crumb, for the page being viewed. It is not a link.
- **Parent crumb**: any crumb before the current one. It is a link to its page.
- **Projects home**: the page with the person's projects, at the root address.
- **Section**: Description, Areas, Work items or Settings of a project (features 003 to 005).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See where I am and go back (Priority: P1)

A person working in a project sees the path to the current page above its heading and returns to any parent page with
one click.

**Why this priority**: This is the purpose of the feature. Today's back link leads only to the project list and does
not show the position in the application.

**Independent Test**: Open every page listed in FR-003, compare its breadcrumbs with the table, and follow each
parent crumb.

**Acceptance Scenarios**:

1. **Given** a project named "Project 123" with Areas open, **When** the page is shown, **Then** the breadcrumbs
   read "Projects > Project 123 > Areas", each crumb with its icon.
2. **Given** those breadcrumbs, **When** the person chooses "Projects", **Then** the projects home opens.
3. **Given** those breadcrumbs, **When** the person chooses "Project 123", **Then** the project's Description opens.
4. **Given** any page, **When** the breadcrumbs are shown, **Then** the current crumb looks different from the
   parent crumbs and cannot be chosen.
5. **Given** a section opened directly by its address, **When** the person uses a parent crumb, **Then** it leads to
   the same page as when they arrived through the application.
6. **Given** the projects home, **When** it is shown, **Then** the breadcrumbs contain only "Projects", which is not
   a link.
7. **Given** Administration, **When** it is shown, **Then** the breadcrumbs read "Projects > Administration".

---

### User Story 2 - Use breadcrumbs on a phone (Priority: P1)

A person on a phone sees the breadcrumbs on a single line and can still reach every parent page with one tap.

**Why this priority**: Project names can be long and phones are narrow. Without defined behaviour the breadcrumbs
would push the content down or overflow the screen.

**Independent Test**: At a width of 360 points, open each section of a project with the longest allowed name and tap
each parent crumb.

**Acceptance Scenarios**:

1. **Given** a phone about 360 points wide and a project with the longest allowed name, **When** a section is open,
   **Then** the breadcrumbs take one line and the page does not scroll sideways.
2. **Given** breadcrumbs that do not fit, **When** they are shortened, **Then** parent crumbs show only their icons
   and the current crumb keeps its text.
3. **Given** a parent crumb shown as an icon, **When** the person taps it, **Then** its page opens with that one tap.
4. **Given** breadcrumbs that fit in full, **When** they are shown on a phone, **Then** every crumb shows its icon
   and text.

---

### User Story 3 - Approve the breadcrumbs before they are used (Priority: P1)

The developer reviews the breadcrumbs on their own in the component workshop and approves them before any page
uses them.

**Why this priority**: The user asked for it explicitly, and the constitution requires it (Principle V).

**Independent Test**: Open the breadcrumbs in the component workshop and go through the examples of FR-015.

**Acceptance Scenarios**:

1. **Given** the finished component, **When** the developer opens the workshop, **Then** all examples of FR-015 are
   there.
2. **Given** a component that is not approved, **When** work on the feature continues, **Then** no page uses it.
3. **Given** requested changes, **When** they are made, **Then** the developer is asked for approval again.

---

### User Story 4 - Every future page has breadcrumbs (Priority: P2)

A developer who adds a page is led to define its breadcrumbs, and finds out before release when they are missing.

**Why this priority**: Existing pages deliver the value first. The rule keeps it as the application grows.

**Independent Test**: Add a trial page without breadcrumbs and see the project's automated checks fail with a
message that names the page.

**Acceptance Scenarios**:

1. **Given** a new page without breadcrumbs, **When** the automated checks run, **Then** they fail and name the page.
2. **Given** a new page below an existing one, **When** the developer defines it, **Then** they state only its own
   crumb; the parent crumbs follow from its place in the application.
3. **Given** the project's constitution, **When** a new feature is planned, **Then** the rule about breadcrumbs is
   part of it and of its check list for plans.

---

### Edge Cases

- **Very long project name**: when it does not fit, the project crumb becomes an icon as every parent crumb does. The
  page heading shows the full name.
- **Project renamed**: the project crumb shows the new name at the same moment as the page heading, without a reload.
- **Project still loading**: no placeholder or wrong name is shown. The breadcrumbs appear together with the project.
- **Section still loading inside an open project**: the breadcrumbs stay, with that section as the current crumb.
- **Section failed to load inside an open project**: FR-021 applies.
- **Project deleted, or membership lost, before a section is opened**: the section area says that the project no
  longer exists or the person is no longer a member, as in feature 003. "Try again" is not offered; "Projects" leads
  home.
- **Unsaved changes**: a crumb that leads away behaves as any other link, so the question about unsaved
  changes appears where it does today. On Description, the project crumb leads to the page already open: it asks nothing
  and keeps the text.
- **Project address without a section, or with an unknown one**: it leads to Description as today, and the breadcrumbs
  show Description.
- **Error pages**: "page not found", "no permission", "server error", "service unavailable", "no access" and "sign-in
  failed" show no breadcrumbs. They are not places in the application, and they keep their own way out. This also holds when
  the server refuses a page after it was opened.
- **Window resized or text enlarged**: the breadcrumbs shorten or expand to the space available, without a reload.
- **Crumb opened in a new tab**: works as for any link.

## Requirements *(mandatory)*

### Functional Requirements

**Content**

- **FR-001**: Every page of the signed-in application MUST show breadcrumbs from the projects home to that page. Only
  the error pages listed under Edge Cases are exempt.
- **FR-002**: Every crumb MUST have an icon and a text. Every parent crumb MUST be a link to its page. The
  current crumb MUST NOT be a link.
- **FR-003**: The existing pages MUST have these breadcrumbs:

  | Page | Breadcrumbs |
  |------|-------------|
  | Projects home | Projects |
  | Administration | Projects > Administration |
  | Project, Description | Projects > *project name* > Description |
  | Project, Areas | Projects > *project name* > Areas |
  | Project, Work items | Projects > *project name* > Work items |
  | Project, Settings | Projects > *project name* > Settings |

- **FR-004**: The project crumb MUST show the project's current name and open its Description.
- **FR-005**: Breadcrumbs MUST follow the place of the page in the application, not the pages visited before.
- **FR-022**: The breadcrumbs MUST always belong to the page shown. While the next page is being prepared and the
  previous one is still visible, they show the previous one.
- **FR-006**: Section crumbs MUST use the same icons and texts as the section menu.

**Appearance**

- **FR-007**: The breadcrumbs MUST be a single line above the page heading, at the same position on every
  page, in the text size of the former "All projects" link and at most 24 points high at default text size. The page
  heading and the application header stay as they are.
- **FR-008**: The breadcrumbs MUST replace the "All projects" link on the project and Administration pages. The space
  above the heading on these pages MUST NOT grow. This supersedes FR-001 of feature 006.
- **FR-023**: The current crumb MUST differ from parent crumbs by more than color. Parent crumbs MUST have hover,
  pressed and focus states like the application's other links.
- **FR-009**: Crumbs MUST be separated by a visual mark that assistive technology does not read out.

**Small screens**

- **FR-010**: The breadcrumbs MUST never take more than one line or make the page scroll sideways, at any width from
  320 points up at default text size, and from 640 points up with text at 200 %. This holds for up to four crumbs, one
  more than any page has today. A page with more needs a decision in its own feature.
- **FR-011**: When the crumbs do not fit, all parent crumbs together MUST first be reduced to their icons. If
  that is not enough, the current crumb's text MUST be cut with an ellipsis. When there is room for all texts, all MUST
  be shown.
- **FR-012**: Every parent crumb, also one reduced to its icon, MUST stay reachable with one tap. Its target MUST
  be at least 24 by 24 points, and at least 44 by 44 points on touch input, without covering another control.

**Accessibility**

- **FR-013**: The breadcrumbs MUST be announced as a navigation area of their own, distinct from the section menu,
  with the current crumb marked as the current page. A shortened crumb MUST keep its full text for assistive
  technology, and a crumb reduced to its icon MUST show its text on hover and keyboard focus.
- **FR-014**: Parent crumbs MUST be usable with the keyboard, with visible focus.

**Approval and rule for the future**

- **FR-015**: The breadcrumbs MUST be a reusable component shown in the component workshop with these examples: one
  crumb, two crumbs, three crumbs, four crumbs, a project name of the longest allowed length (100 characters),
  phone width with a short and a long name, and the hover, pressed and focus states.
- **FR-016**: The developer MUST approve the component in the workshop before any page uses it.
- **FR-017**: A page MUST define only its own crumb. Its parent crumbs MUST follow from its place in the application,
  so that a parent's text, icon and address are defined once.
- **FR-018**: The project's automated checks MUST fail when a page has neither breadcrumbs nor an explicit exemption,
  and MUST name that page. A new exemption needs the user's approval.
- **FR-019**: The constitution MUST gain the rule that every page has breadcrumbs, and its check list for plans a
  matching item. The user approves the amendment.
- **FR-020**: Automated tests MUST cover the breadcrumbs of every page in FR-003, the links of parent crumbs, the
  update after a rename, the absence of breadcrumbs on the exempt pages, the shortening of FR-011, the unsaved-changes
  behaviour and FR-021.

**Failed sections**

- **FR-021**: When the content of Areas or Work items cannot be loaded, the project's heading, section menu and
  breadcrumbs MUST stay usable. The section area MUST show the error with "Try again" and the reference code, when there
  is one. "No permission" and "service unavailable", which includes a lost connection, MUST still replace the whole page
  as today.

### Key Entities

- **Crumb**: a page's entry in the breadcrumbs. It has an icon, a text (fixed, or taken from data such as the project
  name) and the address of its page. It belongs to exactly one page.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % of the pages in FR-003 show the breadcrumbs given there.
- **SC-002**: From any page, a person reaches any of its parent pages with one click or tap.
- **SC-003**: At widths of 320, 360, 768 and 1280 points, the breadcrumbs take one line on every page, also with the
  longest allowed project name, and no page scrolls sideways.
- **SC-004**: On the project and Administration pages, the heading starts no lower than before this feature.
  On the projects home, it starts at most 40 points lower.
- **SC-005**: A page added without breadcrumbs is reported by the automated checks in 100 % of cases.
- **SC-006**: Every parent page can be reached with the keyboard alone, and an automated accessibility check reports
  no violations for the breadcrumbs.

## Assumptions

- "Projects" is the first crumb everywhere, because the projects home is the application's home page.
- The projects home shows its single crumb although it repeats the heading, because the user asked for breadcrumbs on
  every page. The page gains one small line.
- The project name appears both in the breadcrumbs and in the heading. The heading stays because it
  shows the full name.
- On touch input, a parent crumb reduced to its icon shows no text. Its icon, its place in the line and the page
  heading are enough to recognise it.
- Icons for "Projects", a project and Administration are chosen with the component and approved with it.
- Opening a list of sibling pages from a crumb, browser tab titles and breadcrumbs on the error pages are out of scope.
- Apart from failed sections (FR-021), only navigation changes. No stored data or permissions change.
- It builds on the project pages of features 003 to 005 and the Administration page of feature 006.
