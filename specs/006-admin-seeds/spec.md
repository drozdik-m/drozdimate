# Feature Specification: Administration Seeds

**Feature Branch**: `006-admin-seeds`

**Created**: 2026-12-22

**Status**: Draft

**Input**: User description: "For testing purposes, I would like to add a feature to the Administration page - seeds. The section seeds will currently have only one seed - Seed Test Project. But later, we can add more seeds. Each seed should have its own paper with heading, description and a button "Seed X". The button on first click will ask you if you really want to do the seed with Positive and cancel options. The seed will then invoke a Server endpoint where a seed command will exist. Create a single Project seed which will have basic SW areas, be called "Test project", have plenty base SW project areas, have various work items with all possible situations so testing is simple. Also add basic back arrow from admin to project list. Come up with some random project description which can be considered real. Same realist for work items."

## Clarifications

### Session 2026-12-22

- Q: What happens when the seed runs while a "Test project" from an earlier run exists? → A: Another
  one is created. A seed never deletes or changes existing data.
- Q: In which environments can administrators run seeds? → A: Everywhere, always on. There is no setting
  that turns seeds off.
- Q: How are copies of "Test project" told apart? → A: Not at all; they all keep the same name.
- Q: Must later features extend the seed? → A: Yes, every feature that adds data to projects extends it with
  its own situations.
- Q: Are the 5,000-character description and the 1,000-item project part of the seed? → A: No.
- Q: May seed data come from a server command, although the constitution placed it in publish scripts? → A: Yes.
  The constitution was amended to allow administrator seeds (version 1.5.0).
- Q: Does the content of seed-content.md read as real (FR-015)? → A: Yes, approved as it is.

## Terms Used in This Spec

- **Administrator**: a signed-in person with the `admin` role on top of the `user` role (feature 002).
- **Seed**: a built-in action that creates a fixed set of sample data for testing.
- **Seed card**: the bordered surface on the Administration page that presents one seed.
- **Project**, **member**, **area**, **work item**, **branch**, **leaf**, **level**: as defined in
  features 003, 004 and 005.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create a test project (Priority: P1)

An administrator who wants to try or test Drozdimate opens Administration, finds "Test Project" in the
"Seeds" section and chooses "Seed Test Project". They confirm, and a moment later open a project that is
filled with a description, areas and work items.

**Why this priority**: This is the purpose of the feature. Entering over a hundred items by hand before
every test takes too long.

**Independent Test**: Run the seed as an administrator, open the new project from the
message, and compare it with [seed-content.md](./seed-content.md).

**Acceptance Scenarios**:

1. **Given** an administrator on the Administration page, **When** the page is shown, **Then** a "Seeds"
   section contains a card with the heading "Test Project", a description of what the seed creates and a
   "Seed Test Project" button.
2. **Given** the card, **When** the administrator chooses "Seed Test Project", **Then** a dialog asks
   whether to really run the seed, says what will be created, and offers "Seed" and "Cancel". Nothing has
   been created yet.
3. **Given** the dialog, **When** the administrator chooses "Cancel" or presses Escape, **Then** it closes,
   nothing is created and focus returns to the button.
4. **Given** the dialog, **When** the administrator chooses "Seed", **Then** progress is shown and the seed
   cannot be started a second time until it ends.
5. **Given** a seed that succeeded, **When** the dialog closes, **Then** a message says that "Test
   project" was created and offers to open it, and the administrator stays on the Administration page.
6. **Given** a seed that succeeded, **When** the administrator opens the project list, **Then** "Test
   project" is in it, with the administrator as its only member.
7. **Given** an existing "Test project", **When** the seed runs again, **Then** a second, independent "Test
   project" is created and the first one is unchanged.
8. **Given** a seed that the server refuses or cannot complete, **When** the failure is reported, **Then** the
   dialog stays open with the reason and a way to try again, and no part of the project exists. When no answer
   arrives, the edge case "Answer lost" applies.

---

### User Story 2 - Find every situation in the test project (Priority: P1)

A tester opens the seeded project and finds an example of each situation the project screens must handle,
without preparing anything.

**Why this priority**: A project of ten similar items would not make testing easier. The variety is what
the user asked for.

**Independent Test**: Go through the table in FR-017 and find each situation in the seeded project.

**Acceptance Scenarios**:

1. **Given** the seeded project, **When** the tester opens Description and its preview, **Then** it reads
   as a real project and shows every kind of formatting the preview supports.
2. **Given** the seeded project, **When** the tester opens Areas, **Then** there are 12 areas typical of
   software projects and the total reads "Shares total 100 %".
3. **Given** the seeded project, **When** the tester opens Work items, **Then** each situation of FR-017 is
   there.
4. **Given** the seeded project, **When** the tester edits, moves, duplicates or deletes anything in it,
   **Then** it behaves as in a project entered by hand.

---

### User Story 3 - Go back to the projects (Priority: P2)

An administrator returns from Administration to the project list with one click.

**Why this priority**: Small and useful on its own; the application logo or the browser's back button can
serve until it exists.

**Independent Test**: Open Administration by its address, choose the back link and land on the project list.

**Acceptance Scenarios**:

1. **Given** the Administration page, **When** it is shown, **Then** a link with a left arrow and the text
   "All projects" is above the page heading.
2. **Given** the link, **When** the administrator chooses it by mouse, touch or keyboard, **Then** the
   project list opens, also when they came to Administration directly by its address.

---

### Edge Cases

- **Double click on "Seed"**: one project is created.
- **Answer lost**: when the connection drops while the seed runs, the project may or may not exist. The
  message says so and suggests checking the project list before trying again. A repeat can create a
  second project, which does no harm.
- **Seed takes unusually long**: progress stays visible until an answer or a connection failure arrives; there is
  no time limit of its own. The administrator can still reload or leave the page.
- **Dialog closed while the seed runs**: not possible; "Cancel" and Escape are unavailable until it ends.
- **Page left while the seed runs**: the seed is completed in full or not at all. The project list shows the
  result.
- **Administrator role removed since sign-in**: once the server sees the change, the seed is refused, and the
  "no permission" page of feature 002 replaces the page with its dialog.
- **Session ended**: sign-in starts as in feature 002 and leads back to the Administration page, with the dialog
  closed. The seed does not run by itself afterwards.
- **Two administrators seeding at the same moment**: each gets their own project.
- **The figures on the page fail to load**: the "Seeds" section still works, and the other way round.

## Requirements *(mandatory)*

### Functional Requirements

**Administration page**

- **FR-001**: The Administration page MUST show a link back to the project list above its heading, with a
  left arrow and the text "All projects", as on the project page. It MUST always lead to the project list, not to the previously
  visited page. It MUST also be there while the figures load and after they fail. The "no permission" page keeps its
  own way home.
- **FR-002**: The page MUST have a "Seeds" section below the existing figures. A short text MUST explain
  that seeds create sample data for testing.
- **FR-003**: Each seed MUST have its own card with a heading, a description of what it creates, and a
  button labelled "Seed" plus the seed's name. This feature ships one: "Test Project".
- **FR-004**: Adding a further seed later MUST need only its card texts, its content and the server action
  that creates it. The section layout, confirmation, progress, success and failure behaviour MUST be shared by all seeds.
  The workshop MUST show this with a sample second seed.

**Running a seed**

- **FR-005**: The button MUST open a confirmation dialog that names the seed, says what will be created and
  offers "Seed" and "Cancel". It MUST also say that each run adds another project and that the administrator
  becomes its only member. A seed MUST run only after "Seed" is chosen.
- **FR-006**: While a seed runs, the dialog MUST show progress, and MUST block a second start and closing.
- **FR-007**: After success the dialog MUST close, and a message MUST name the created project and offer to
  open it. The message MUST stay for 10 seconds, and longer while pointed at or focused. Afterwards the project
  list leads to the project, and MUST contain it without a manual reload.
- **FR-008**: After a failure the dialog MUST stay open, show the reason and allow another try. It MUST
  distinguish a failure reported by the server, after which nothing exists, from a missing answer, after which the
  project may exist.
- **FR-023**: When the dialog closes, after "Cancel", Escape or success, focus MUST return to the seed's button.
  Assistive technology MUST be told that the seed is running, has succeeded or has failed.
- **FR-009**: A seed MUST be all or nothing: either everything is created or nothing is.
- **FR-010**: A seed MUST only add data. It MUST NOT change or delete existing data. Each run MUST create a
  new, independent project, also when one of the same name exists. Copies keep the same name.
- **FR-011**: Only administrators, who hold both the `admin` and the `user` role, MAY run seeds.
  The server MUST enforce this for every request: without a session the answer is "not signed in", and when one of
  the two roles is missing "no permission". Requests MUST carry the forgery-protection marker, as other changes do.
- **FR-012**: Seeds MUST be available in every environment, without a setting to turn them off.

**Content of the test project**

- **FR-013**: The seed MUST create a project named "Test project" with exactly the description, areas and
  work items of [seed-content.md](./seed-content.md), in the order given there. That document
  is binding until the feature is implemented. Afterwards the seed in the application is, and the document stays
  as a record.
- **FR-014**: The person who runs the seed MUST be the project's only member.
- **FR-015**: The description MUST read as a real project and contain every kind of formatting the preview
  supports (feature 003, FR-025): headings, paragraphs, emphasis, lists, a link, a quote, inline code, a
  code block and a table. Whether this text, the areas and the work items read as real is judged by the developer,
  who approved seed-content.md on 2026-12-22.
- **FR-016**: The project MUST have 12 areas typical of software projects, with shares that total 100 %.
  Among them MUST be an area with a share of 0 %, one without a description, one whose description has
  several lines, and one with a name of at least 50 characters. One area MAY meet several of these conditions.
- **FR-017**: The work items MUST read as real work and MUST include these situations:

  | # | Situation | Example |
  |---|-----------|---------|
  | 1 | Area without work items | Others |
  | 2 | Area with a single item | Documentation, training and handover to customer care |
  | 3 | Area with a flat list of leaves only | Testing |
  | 4 | Tree with all 8 allowed levels | Backend development, "Meter readings" |
  | 5 | Two or more items on level 8 | "Load limits from the yearly table" and the item after it |
  | 6 | Branch with a description | "Meter readings" |
  | 7 | Branch without a description | "Invoices" in Backend development |
  | 8 | Leaf with a description | "Registration with customer number" |
  | 9 | Leaf without a description | "Password reset" |
  | 10 | Branch with a single child | "Backups" |
  | 11 | Branch with at least 15 children | "Pages" in Frontend development |
  | 12 | Branches and leaves mixed among siblings | "Accept a reading", "Reading history" |
  | 13 | First item of an area is a branch; first item is a leaf | Analysis; Architecture |
  | 14 | Last item of an area is a branch; last item is a leaf | DevOps and infrastructure ("Backups"); Analysis |
  | 15 | Name of exactly 200 characters, the limit | Data migration, first item |
  | 16 | Name of at least 80 characters on the deepest level | "Let customer care override the limit…" |
  | 17 | Name of at most 3 characters | "SSO" |
  | 18 | Siblings with the same name | "Usability test" |
  | 19 | Same name in different areas | "Bug fixing" |
  | 20 | Accented letters, another alphabet and an emoji | "Czech, English and Ukrainian (Українська) texts" |
  | 21 | Text that looks like markup, in a name and in a description | "Show customer texts safely…" |
  | 22 | Description with line breaks and lists | "GDPR assessment" |
  | 23 | Description of at least 1,000 characters and 20 lines, which scrolls in its popover | "Bulk import for property managers" |
  | 24 | Description with a web address | "Payment gateway" |

- **FR-018**: The created data MUST obey the same rules and limits as data entered by hand (features 003 to
  005), and MUST be fully editable afterwards. Texts MUST be stored with the same line breaks whatever
  system the application was built on.
- **FR-019**: The content MUST be in English, apart from the examples of situations 20 and 21, and MUST NOT contain
  data of real people or customers.
- **FR-024**: Every later feature that adds data to projects MUST extend this seed with its own situations.

**Test coverage**

- **FR-020**: The seed endpoint MUST have integration tests for: the created project matching FR-013 to
  FR-017, a second run creating a second project and leaving the first unchanged, membership, a failure
  leaving nothing behind, changing the seeded project afterwards, a missing session, a missing role and a missing forgery-protection marker.
- **FR-021**: The frontend MUST have automated tests for: the card, confirming, cancelling, progress
  blocking a second start, success and opening the project, failure with another try, a missing answer, a removed role, and the back link.
- **FR-022**: New reusable components MUST have workshop stories covering their states.

### Key Entities

- **Seed**: a built-in action with a name, a description and fixed content. Seeds are part of the
  application; they are not stored or edited by users, and runs are not recorded.
- **Project**, **area**, **work item** (existing): the seed creates ordinary ones. Nothing marks them as
  seeded.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A signed-in administrator, with a local server, gets from the project list to an open, filled test project in under 30
  seconds and at most 5 clicks.
- **SC-002**: The seed finishes within 3 seconds, measured on the developer's desktop with a local server.
- **SC-003**: All 24 situations of FR-017 are found in the project after one run, without further
  preparation.
- **SC-004**: In 100 % of tested cases a person without the `admin` role cannot run a seed.
- **SC-005**: In 100 % of tested failures no partial project remains.
- **SC-006**: The "Seeds" section, its dialog and the back link can be used with the keyboard alone and at
  phone width (about 360 points), with no horizontal page overflow.

## Assumptions

- **Seeds in production**: the user chose to have seeds always on. The `admin` role and the confirmation are
  the only guards; the number of runs is not limited, and no record of runs is kept. The risk is low because a seed
  only adds a project that its creator alone can see, of about 130 small items.
- **Repeated runs**: copies of "Test project" are deleted by hand in the project's settings.
- **Button names**: the user's "positive" option is labelled "Seed", so the button says what it does.
- **Texts**: the wording in seed-content.md is approved. A later edit before the implementation must keep FR-015
  to FR-017.
- **Not covered by this seed**: states that cannot be stored (unsaved text, failed stores, conflicts), a
  project with no areas, shares that do not total 100 %, a description at its 5,000-character limit, and a
  project at the 1,000-item limit. The states that cannot be stored, the project with no areas and the incomplete
  shares are quick to produce by hand. The two limits have automated tests in feature 005 and can become a
  further seed.
- **Dependencies**: the Administration page and roles (feature 002), projects (003), areas (004) and work
  items (005). Feature 005 must be finished and its database published first; quickstart.md starts with this check.
- **Out of scope**: removing seeded data in bulk, choosing the content or name before a run, seeding for
  another person, and a history of runs.
