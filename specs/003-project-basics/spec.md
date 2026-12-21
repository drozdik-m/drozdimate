# Feature Specification: Project Basics

**Feature Branch**: `003-project-basics`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "I want to have basic setup for projects. Project is currently just a DB row with Name and assigned users - M:N relationship. Later users will have access different rights to projects, but now its just simple M:N. The users will be able to see on their homepage a list of project. They will be able to Create a new project with a name, delete current project with confirmation (two step confirmation in this special case), and go to project detail (currently just name and description). Description will be a big text area with markdown input. No need for rich markdown editor, just nice and easy to write long description. And then you will be able to save the project. Also edit the project name - add left-side menu for project detail with multiple tabs. Two tabs - one Settings, one Description. Settings has the name edit. Place this menu depending on mobile responsiveness - can be on top. Would be nice if simply we could add it to left side and top row on mobile."

## Clarifications

### Session 2026-12-20

- Q: Should adding and removing project members be part of this feature? → A: No. The creator is
  the only member of a new project. The data supports many members per project, and a later feature
  adds member management together with per-member rights.
- Q: Should the description also be shown formatted? → A: Yes, through a Write / Preview switch in
  the Description section: Write is the plain text area, Preview shows the Markdown formatted. No
  editor toolbar.
- Q: What happens to the home page content from feature 002? → A: The project list replaces the
  greeting and the e-mail and roles block. The header keeps the name and "Sign out", and admins
  keep the administrator link (FR-013).
- Q: Should the server parse, validate or sanitise the Markdown (for example with Markdig)? → A: Not
  in this feature. Any text is valid Markdown, the description is stored exactly as entered
  (FR-003), and the browser preview is the only renderer. Server-side rendering comes with the
  first feature that shows descriptions outside the browser.

## Terms Used in This Spec

- **Project**: a named piece of work in Drozdimate. For now it holds a name and a description.
  Later features will attach more content to it.
- **Member**: a user assigned to a project. A user can be a member of many projects and a project
  can have many members. In this feature every member has the same rights.
- **Project list**: the home page's list of the projects the signed-in user is a member of.
- **Project detail**: the page for one project, with a section menu (Description, Settings) and the
  content of the selected section.
- **Markdown**: a plain-text writing convention (`# Heading`, `**bold**`, `- item`) that the user
  types by hand. No formatting toolbar is involved.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are signed-in Drozdimate users (holding the `user` role from
feature 002) who want a place to organise their work into projects.

### User Story 1 - See my projects and create a new one (Priority: P1)

A signed-in user opens the home page and sees the list of projects they are a member of. They
choose "New project", type a name and confirm. The project is created, they become its member, and
they land on its detail page. When they return home, the new project is in the list. A user who has
no projects yet sees an empty state that invites them to create the first one.

**Why this priority**: Without creating and listing projects there is nothing else to do with them.
This slice alone gives the user a working home page.

**Independent Test**: Sign in as a user with no projects, see the empty state, create a project
named "Garden", land on its detail page, go back home and see "Garden" in the list. Sign in as a
second user and confirm "Garden" is not in their list.

**Acceptance Scenarios**:

1. **Given** a signed-in user who is a member of three projects, **When** they open the home page,
   **Then** they see exactly those three projects, each showing its name and leading to its detail
   page.
2. **Given** a signed-in user with no projects, **When** they open the home page, **Then** they see
   an empty state explaining that they have no projects yet, with a "New project" action.
3. **Given** the home page, **When** the user chooses "New project", enters "Garden" and confirms,
   **Then** a project named "Garden" is created with an empty description, the user is its only
   member, and the user lands on the project's detail page.
4. **Given** the "New project" form, **When** the user submits an empty or whitespace-only name, or a
   name longer than the limit, **Then** the project is not created and the form says why next to
   the name field.
5. **Given** the "New project" form, **When** the user cancels, **Then** no project is created and
   the list is unchanged.
6. **Given** a project created by another user who did not add this user, **When** this user opens
   the home page, **Then** that project does not appear.
7. **Given** a user who is a member of many projects, **When** they open the home page, **Then** the
   projects are listed alphabetically by name, ignoring letter case.

---

### User Story 2 - Write the project description (Priority: P1)

From the project list the user opens a project. The detail page shows the project name and a
section menu with "Description" and "Settings"; "Description" is open by default. The description
is a large plain-text area where the user writes Markdown comfortably, including long texts. A
Write / Preview switch shows the same text formatted (headings, emphasis, lists, links, code). They
choose "Save" and the description is stored. Leaving with unsaved changes asks them first.

**Why this priority**: The description is the only content a project has in this feature. Creating
a project without a way to fill it gives little value.

**Independent Test**: Open a project, write a multi-paragraph Markdown description, save, reload the
page and see the same text. Edit it, try to leave without saving and get a warning.

**Acceptance Scenarios**:

1. **Given** a project the user is a member of, **When** they open it from the list, **Then** the
   detail page shows the project name, the section menu, and the Description section selected.
2. **Given** the Description section, **When** the user types a description of several thousand
   characters with Markdown headings and lists and chooses "Save", **Then** the text is stored
   exactly as typed (line breaks, spaces and Markdown characters preserved) and the user sees a
   confirmation that it was saved.
3. **Given** a saved description, **When** the user reloads the page or opens the project later,
   **Then** the same text is shown.
4. **Given** an unchanged description, **When** the user looks at the "Save" action, **Then** it
   indicates there is nothing to save (disabled or equivalent).
5. **Given** unsaved changes in the description, **When** the user switches to another section,
   leaves the project or closes the browser tab, **Then** they are warned and can stay to save or
   leave and discard the changes.
6. **Given** the user clears the whole description and saves, **When** the project is opened again,
   **Then** the description is empty (an empty description is allowed).
7. **Given** a description longer than the limit, **When** the user tries to save, **Then** it is not
   saved, the text stays in the area, and the user is told the limit and the current length.
8. **Given** the description area, **When** the user writes, **Then** the area is large enough to see
   many lines at once, grows or scrolls to fit long text, uses a readable font, and shows the
   current length against the limit.
9. **Given** a save that fails (server error or lost connection), **When** the failure is reported,
   **Then** the typed text stays in the area and the user can retry.
10. **Given** text in the area (saved or not), **When** the user switches to Preview, **Then** the
    Markdown is shown formatted, and switching back to Write returns to the text area with the text
    and its unsaved changes intact.
11. **Given** an empty description, **When** the user switches to Preview, **Then** a short "Nothing
    to preview" message is shown instead of a blank area.
12. **Given** a description containing raw HTML or script, **When** it is previewed, **Then** it is
    not executed and causes no request to another site; it appears as text or is left out.
13. **Given** a link in the description, **When** the user activates it in Preview, **Then** it opens
    in a new browser tab and the project page stays open.

---

### User Story 3 - Rename the project in Settings (Priority: P2)

In the project detail the user opens "Settings". It shows the project name in an editable field.
They change it, save, and the new name appears in the detail page heading and in the home page
list.

**Why this priority**: Names get mistyped or outgrown, but a project is usable without renaming it.

**Independent Test**: Open a project's Settings, change "Garden" to "Garden 2027", save, and see the
new name in the page heading and on the home page.

**Acceptance Scenarios**:

1. **Given** the Settings section, **When** it opens, **Then** the name field holds the current
   project name.
2. **Given** a changed name, **When** the user saves, **Then** the new name is stored, the page
   heading shows it, and the home page list shows it.
3. **Given** the name field, **When** the user saves an empty or whitespace-only name, or a name
   longer than the limit, **Then** nothing is saved and the field says why.
4. **Given** a name with leading or trailing spaces, **When** it is saved, **Then** the spaces are
   removed.
5. **Given** unsaved name changes, **When** the user switches section or leaves the project,
   **Then** they are warned as in User Story 2.

---

### User Story 4 - Delete a project with two-step confirmation (Priority: P2)

In the project's Settings section, a clearly separated "Delete project" area lets the user delete
the project. Because deletion is permanent and affects every member, it takes two deliberate steps:
first the user confirms that they want to delete and reads what will be lost; then they type the
project's exact name and confirm again. Only then is the project deleted, and the user returns to
the home page, where the project no longer appears.

**Why this priority**: Users need to clean up projects created by mistake, but creating and using
projects comes first.

**Independent Test**: Open a project's Settings, start deletion, cancel at step one and at step
two and confirm the project still exists each time; then complete both steps and confirm the
project is gone from the home page and its address shows "page not found".

**Acceptance Scenarios**:

1. **Given** the Settings section, **When** the user looks at it, **Then** the delete action is
   visually separated from the name editing and marked as destructive.
2. **Given** the user starts deletion, **When** step one opens, **Then** it names the project,
   states that deletion is permanent and removes the project for every member, and offers "Cancel"
   and "Continue".
3. **Given** step two, **When** it opens, **Then** it asks the user to type the project name, and
   the final "Delete project" action stays unavailable until the typed text matches the name
   exactly.
4. **Given** either step, **When** the user cancels, closes the dialog or presses Escape, **Then**
   nothing is deleted and they stay on the Settings section.
5. **Given** both steps completed, **When** deletion succeeds, **Then** the user lands on the home
   page, sees a confirmation that the project was deleted, and the project is no longer listed for
   any member.
6. **Given** a deleted project, **When** anyone opens its former address, **Then** they see the
   "page not found" page.
7. **Given** a deletion that fails, **When** the failure is reported, **Then** the project still
   exists, the user stays on the project, and they can retry.

---

### User Story 5 - Section menu that adapts to the screen (Priority: P2)

The project detail has a section menu with "Description" and "Settings". On wide screens it is a
vertical menu on the left with the section content beside it. On narrow screens (phones) it becomes
a horizontal row of tabs above the content. The menu is built so later features can add more
sections without redesigning it.

**Why this priority**: The menu is how users reach Settings at all, but on desktop the left layout
already works; the narrow-screen variant completes it.

**Independent Test**: Open a project on a desktop-width window and see the menu on the left; narrow
the window to phone width and see the menu as a row of tabs above the content; switch sections by
mouse, touch and keyboard in both layouts.

**Acceptance Scenarios**:

1. **Given** a wide screen, **When** the project detail is shown, **Then** the section menu is a
   vertical list on the left and the selected section's content fills the rest.
2. **Given** a phone-width screen, **When** the project detail is shown, **Then** the section menu is
   a horizontal row above the content, with no horizontal page overflow.
3. **Given** either layout, **When** the user selects a section, **Then** its content is shown, the
   selected item is visibly marked (not by color alone), and the page address changes so the section
   can be bookmarked, shared, and reached with the browser's back and forward buttons.
4. **Given** an address pointing to a specific section, **When** a member opens it, **Then** that
   section is selected.
5. **Given** a keyboard user, **When** they move through the menu, **Then** every item is reachable
   and operable with a visible focus indicator, and the current section is announced to assistive
   technology.
6. **Given** more sections than fit on a phone-width row (in a later feature), **When** the menu is
   shown, **Then** the row scrolls horizontally inside itself instead of widening the page.

---

### User Story 6 - Projects are shared by their members (Priority: P3)

A project can have several members, and every member sees it in their list and can open, edit and
delete it. Only members can reach a project. Later features will give members different rights;
in this feature all members are equal. This feature has no screen for adding or removing members:
a new project's only member is its creator, and extra memberships exist only as stored data
(prepared by tests or added by hand by the developer) until the member-management feature.

**Why this priority**: The many-to-many relationship is the foundation for later collaboration and
rights, but a single-member project already delivers the value of Stories 1 to 5.

**Independent Test**: With two users stored as members of the same project, each sees it in their
list and can open and edit it. A third user who is not a member cannot see it in the list and gets
"page not found" when opening its address directly.

**Acceptance Scenarios**:

1. **Given** a project with two members, **When** either opens the home page, **Then** the project
   is listed for both.
2. **Given** a user who is not a member, **When** they open the project's address directly, **Then**
   they see the "page not found" page, which does not reveal whether the project exists.
3. **Given** a non-member, **When** they attempt to read, rename, change the description of or delete
   the project through the data interface, **Then** the server refuses with "not found" and nothing
   changes.
4. **Given** one member saving a description, **When** another member opens the project afterwards,
   **Then** they see the saved description.

---

### Edge Cases

- **Simultaneous edits**: two members (or one member in two tabs) edit the same project and both
  save. The second save MUST NOT silently overwrite the first: the user is told the project changed
  since they opened it, their own text stays in the field, and they can reload the latest version
  (copying their text first) before saving again.
- **Project deleted while open**: a member saves or opens a section of a project another member has
  just deleted. They are told the project no longer exists and are offered the way home.
- **Membership lost while open**: treated the same as a deleted project ("not found").
- **Duplicate names**: two projects may have the same name, also for the same user; the list shows
  both.
- **Whitespace**: names are trimmed; a name of only spaces is empty and rejected. Descriptions are
  stored exactly as typed, including leading and trailing blank lines.
- **Special characters**: names and descriptions accept any Unicode text (diacritics, emoji). Text
  that looks like HTML or script in either field is shown as text and never executed.
- **Deletion confirmation typo**: if the typed name differs in letter case or spacing from the
  project name, the final delete action stays unavailable.
- **Double submission**: pressing "Create", "Save" or "Delete project" repeatedly while the request
  is in progress results in one action (one project, one save, one deletion).
- **Unknown project address**: an address with a malformed or non-existent project identifier shows
  "page not found".
- **Unknown section address**: an address pointing to a section that does not exist opens the
  project's default section (Description).
- **Long names**: a name at the maximum length fits in the list, heading and menu without breaking
  the layout on a phone-width screen (it wraps or is shortened with the full name still available).
- **Session expired while typing**: a save attempted after the session ended sends the user through
  sign-in as defined in feature 002; the unsaved text may be lost, and the warning before leaving
  (User Story 2, scenario 5) does not apply to this forced sign-in.

## Requirements *(mandatory)*

### Functional Requirements

**Projects and membership**

- **FR-001**: The system MUST store projects with a name, a description and a set of member users.
  A user MAY be a member of any number of projects; a project MAY have any number of members, and
  MUST have at least one while it exists.
- **FR-002**: A project name MUST be 1 to 100 characters after trimming leading and trailing
  whitespace. Names need not be unique.
- **FR-003**: A project description MUST be optional (empty allowed) and at most 50,000 characters.
  It MUST be stored exactly as entered.
- **FR-004**: When a user creates a project, the system MUST make that user a member of it.
- **FR-005**: Only members of a project MAY see, open, edit or delete it. For anyone else the system
  MUST behave as if the project did not exist ("not found"), on pages and in data requests alike.
- **FR-006**: All members of a project MUST have equal rights in this feature: view, rename, edit the
  description, and delete.
- **FR-007**: This feature MUST NOT offer a way to add or remove members. The creator is the only
  member of a new project; projects with several members (stored by tests or by hand) MUST behave
  per FR-005 and FR-006 for each member.
- **FR-008**: Every project action in this feature MUST require a signed-in user holding the `user`
  role, as defined in feature 002.

**Home page project list**

- **FR-009**: The home page MUST list every project the signed-in user is a member of, and no other
  projects, sorted by name alphabetically ignoring letter case.
- **FR-010**: Each list entry MUST show the project name and lead to the project's detail page.
- **FR-011**: When the user has no projects, the home page MUST show an empty state with a
  "New project" action.
- **FR-012**: The home page MUST show loading and error states for the list, with a retry action on
  error.
- **FR-013**: The project list MUST be the home page's main content and MUST replace feature 002's
  greeting, e-mail and roles block. The page header MUST keep the person's name (or e-mail when
  they have no name) and "Sign out", and the home page MUST keep the administrator link for admins.

**Creating a project**

- **FR-014**: The home page MUST offer a "New project" action that asks only for the name.
- **FR-015**: Creating MUST validate the name (FR-002) before sending it, show field errors next to
  the field, and show server-side validation errors the same way.
- **FR-016**: After a successful creation the user MUST land on the new project's detail page.

**Project detail and section menu**

- **FR-017**: The project detail page MUST show the project name as its heading and a section menu
  with two sections: "Description" (default) and "Settings".
- **FR-018**: Each section MUST have its own address. Opening a project address without a section
  MUST open Description; an unknown section MUST fall back to Description.
- **FR-019**: On wide screens the section menu MUST be a vertical list to the left of the content; on
  phone-width screens it MUST be a horizontal row above the content. Switching between the two
  layouts MUST happen automatically with the available width.
- **FR-020**: The section menu MUST support adding further sections later without changing its
  layout rules; on narrow screens extra items scroll within the row.
- **FR-021**: The section menu MUST be fully keyboard operable, mark the current section visibly and
  for assistive technology, and meet the accessibility rules of the constitution.

**Description**

- **FR-022**: The Description section MUST provide a large multi-line plain-text area for Markdown,
  suitable for long text: it shows many lines at once, grows or scrolls with the content, uses a
  readable font and keeps line breaks and indentation as typed.
- **FR-023**: The Description section MUST show the current length against the 50,000-character
  limit, at least once the text approaches the limit.
- **FR-024**: The description MUST be saved only when the user chooses "Save". The save action MUST
  be unavailable when there are no changes and while a save is in progress.
- **FR-025**: The Description section MUST offer a Write / Preview switch. Write shows the text
  area; Preview shows the current text (including unsaved changes) formatted from common Markdown:
  headings, paragraphs, emphasis, lists, links, quotes, inline code, code blocks and tables.
  Switching MUST NOT lose or save the text. An empty description previews as a "Nothing to preview"
  message.
- **FR-025a**: The preview MUST be safe: raw HTML in the description MUST NOT be rendered as markup,
  nothing in it MAY run script, and links MUST open in a new tab without giving the opened page
  access to Drozdimate. The preview MUST use the design system's typography.

**Settings**

- **FR-026**: The Settings section MUST let the user change the project name, with the same
  validation as creation, saved with its own "Save" action.
- **FR-027**: After a rename the new name MUST appear in the detail page heading and in the home page
  list without a manual reload.
- **FR-028**: The Settings section MUST contain a "Delete project" area, visually separated and
  marked as destructive.

**Deleting a project**

- **FR-029**: Deleting a project MUST require two confirmation steps: step one names the project and
  states that deletion is permanent and affects every member; step two requires typing the exact
  project name before the final action becomes available.
- **FR-030**: Cancelling, closing or pressing Escape at either step MUST leave the project untouched.
- **FR-031**: A deleted project MUST be removed permanently, together with all its memberships, and
  MUST disappear from every member's list.
- **FR-032**: After deletion the user MUST land on the home page with a confirmation message.

**Saving, conflicts and feedback**

- **FR-033**: Saving a project whose content changed since the user loaded it MUST be refused with a
  message that someone else changed it. The user's text MUST stay in the field, and the user MUST be
  able to load the latest version.
- **FR-034**: Leaving a section or the project with unsaved changes MUST ask for confirmation, both
  for navigation inside the application and for closing or reloading the browser tab.
- **FR-035**: Every create, save and delete MUST show progress while running, block duplicate
  submissions, confirm success, and on failure keep the user's input and offer a retry.
- **FR-036**: Names and descriptions MUST be displayed as text; nothing the user types MAY be executed
  as markup or script.

**Test coverage**

- **FR-037**: The project rules MUST have unit tests: creation with a valid name, empty and too-long
  names rejected, trimming, description optional and length limit, rename, description change, at
  least one member required.
- **FR-038**: Every project data endpoint MUST have integration tests for: success and the persisted
  effect; edge cases (maximum lengths, empty description, duplicate names, many projects); failures
  (validation errors with their error codes, unknown project, non-member treated as not found,
  conflicting save, missing forgery-protection marker on changes); and access (no session answers
  "not signed in", an account without `user` answers "no permission").
- **FR-039**: The frontend MUST have automated tests for: the list with projects, the empty state and
  the error state; creating a project including validation errors; saving the description and the
  name; the Write / Preview switch (formatted output, empty state, unsaved text kept, raw HTML and
  script not executed); the unsaved-changes warning; both deletion steps including cancel at each step and the
  name-match rule; the conflict message; and the section menu's selected state and address.
- **FR-040**: New reusable components (for example the section menu, the large text area and the
  two-step confirmation) MUST have workshop stories covering their states, including both menu
  layouts, per the constitution.
- **FR-041**: The feature is not done while any of its tests, or any earlier test, fails.

### Key Entities

- **Project**: a named piece of work. Holds: identifier, name (1 to 100 characters, trimmed),
  description (Markdown text, 0 to 50,000 characters), creation and last-change times, and a version
  marker used to detect conflicting saves. Has one or more members.
- **Project membership**: the link between a project and a user (feature 002's user record). One
  link per user per project. Holds no rights in this feature; later features will add a role or
  rights to it. Removed together with the project.
- **User** (existing, from feature 002): can be a member of many projects.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A signed-in user creates a project and reaches its detail page in under 30 seconds from
  the home page, in one form with one field.
- **SC-002**: A user writes and saves a 20,000-character Markdown description without the text area
  losing input, jumping, or needing a scrollbar outside itself, and the saved text matches the
  typed text character for character.
- **SC-003**: Accidental deletion needs at least two separate deliberate actions plus typing the
  project name; in tests, cancelling at any step leaves the project intact in 100% of cases.
- **SC-004**: In 100% of tested cases a user never sees, opens or changes a project they are not a
  member of, through pages or data requests.
- **SC-005**: Unsaved changes are never lost silently: every tested way of leaving a dirty section
  (switch section, go home, browser back, close tab) asks first, and a conflicting save never
  overwrites another member's change.
- **SC-006**: The project detail is fully usable at phone (about 360 points wide), tablet and desktop
  widths: the menu sits on top on phones and on the left on desktop, with no horizontal page
  overflow.
- **SC-007**: Every section of the project detail and every project action is reachable and operable
  with the keyboard alone.
- **SC-008**: Every functional requirement is covered by at least one automated test, and the whole
  test suite passes.

## Assumptions

- **Delete location**: "delete current project" is read as deleting from inside the project, so the
  delete action lives in the Settings section, not on the home page list.
- **Two-step confirmation**: step one is a warning with "Continue"; step two requires typing the
  project name. This is reserved for project deletion; other destructive actions keep the single
  confirmation dialog the constitution requires.
- **Permanent deletion**: deleting removes the project and its memberships for good; there is no
  trash or undo in this feature.
- **Equal members**: any member may rename or delete the project. Rights per member come in a later
  feature, which will attach them to the membership.
- **Section order**: Description is first and the default section; Settings is second. The user's
  request named both tabs without an order.
- **Save model**: the description and the name are saved separately, each with an explicit "Save"
  action; there is no autosave in this feature.
- **Text area**: a plain text area with a monospaced or otherwise comfortable font, no formatting
  toolbar, no syntax highlighting and no Markdown shortcuts. The preview shows the description
  formatted but is read-only; side-by-side writing and previewing is out of scope.
- **Member management** (adding, removing, inviting members, and per-member rights) is a later
  feature. Until then a project created through the UI has one member.
- **List content**: the list shows names only. Search, filtering, sorting options, paging and
  description previews in the list are out of scope; a user is expected to have tens of projects,
  not thousands.
- **Limits**: 100 characters for names and 50,000 for descriptions are chosen defaults that fit a
  long specification-style text; both are easy to change later.
- **Home page**: the "Hello" placeholder content from feature 002 is replaced by the project list.
  Sign-out and the administrator link stay available.
- **Database publishing**: the new project and membership tables are added to the database project
  and published by the developer, per the constitution.
- **Visuals** reuse the design system from feature 001 (buttons, fields, cards, dialogs).
