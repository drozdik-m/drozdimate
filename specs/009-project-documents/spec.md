# Feature Specification: Project Documents

**Feature Branch**: `009-project-documents`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "New feature that should improve the project context - documents. Currently, the project has only
single textarea markdown. That is not really sufficient in most cases. Bigger projects need multiple documents or clients
send multiple documents which we dont want to bother to merge into single one. Remove the current single textarea. Newly add
1:N relationship to documents (ProjectDocument). Each project can have multiple documents. A project document is just a
markdown text, just like the old description, but newly we can categorize and organize it into documents. The project left
menu should have new feature - submenu. A new item Document will roll down and show second level menu with all the documents.
Each document has a name, an optional short description and a the content. The short description and content are markdowns.
All documents have text input "Origin", which can be arbitrary text for the author to remember where it came from (f.e. a
link to original word doc etc.). We can view, modify, add and remove documents. Removal needs a confirmation. During
specification, try to bainstorm if this is sufficient for solid People/AI context for the project and if we would possibly
need anything else."

## Clarifications

### Session 2026-12-27

- Q: Which additions from the brainstorm belong to this feature? → A: All four proposed ones: copying the context for AI, an
  outdated mark, a manual order, and showing when and by whom a document was last changed.
- Q: What happens to descriptions that are already stored? → A: They are discarded. No production data exists. The "Test
  Project" seed gets documents instead.
- Q: What opens when a member chooses "Documents" in the menu? → A: An overview page with all documents and their short
  descriptions. The submenu unfolds at the same time. The overview is also the first page of a project.
- Q: Which format does the copied context have? → A: Markdown only, because people read it too. The marks around each document are
  worded so that no line of a document can be mistaken for them (FR-026).
- Q: How does a member save a small correction in a document of 80 pages? → A: The text box grows with its text, and a bar with
  "Save" and "Close" stays visible at the bottom of the window (FR-012).
- Q: What happens to typed text when the session ends while a document is edited? → A: It stays on the page, as for work items. The member
  signs in again in a new tab and continues.
- Q: Are the texts of the seeded documents approved (FR-030)? → A: Yes, as written in [seed-documents.md](./seed-documents.md).

## Terms Used in This Spec

- **Project**, **member**, **section menu**, **Markdown**, **Write / Preview**: as defined in feature 003.
- **Document**: a named Markdown text that belongs to one project. It replaces the project's single description.
- **Short description**: an optional Markdown text of a few sentences that says what a document is about.
- **Origin**: an optional line of free text that says where a document came from, such as a link to a Word file or
  "E-mail from the client, 12 March".
- **Outdated document**: a document a member marked as no longer valid. A document without the mark is **current**.
- **Overview**: the first page of the "Documents" section, which lists all documents of the project.
- **Submenu**: the second level of the section menu below "Documents", with one entry per document.
- **Context**: one text with all current documents of a project, made to be pasted into an AI assistant.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project. They collect what is known about it, mostly from documents a client
sent, and read it while they break down and estimate the work.

### User Story 1 - Keep several documents in a project (Priority: P1)

A client sent a brief and a list of requirements. A member adds a document for each, pastes the text, notes where it came
from, and saves. Everyone in the project can read both, correct them and remove one that was added by mistake.

**Why this priority**: This is the reason for the feature. It replaces the single description, so nothing else works without
it.

**Independent Test**: In an empty project add two documents, reload, read both, change one, delete the other, and see one
document with the changed text.

**Acceptance Scenarios**:

1. **Given** a project without documents, **When** a member opens it, **Then** the overview explains what documents are for,
   names typical ones and offers "Add document".
2. **Given** the overview, **When** the member chooses "Add document", **Then** a page opens with the fields name, short
   description, origin and content, with focus in the name. Only the name is required.
3. **Given** the filled fields, **When** the member saves, **Then** the document is stored as the last one, a message confirms
   it, and the document opens for reading.
4. **Given** a document, **When** a member opens it, **Then** they see its name, the short description and content
   formatted, and the origin. No input is shown. **When** a web address in the origin is chosen, **Then** it opens in a new tab.
5. **Given** an open document, **When** the member chooses "Edit", **Then** the four fields can be changed on the same page.
   Short description and content have Write / Preview. "Save" stores all four together.
6. **Given** unsaved changes, **When** the member closes the editing, opens another document, leaves the section or the project,
   or closes the browser tab, **Then** they are asked first, as in feature 003.
7. **Given** an open document, **When** the member chooses "Delete", **Then** a dialog names the document and says that it is
   deleted permanently for all members. **When** they confirm, **Then** it is deleted, the overview opens and a message confirms
   it. **When** they cancel or press Escape, **Then** nothing changes.
8. **Given** an empty name, a name already used in the project, or a text above its limit, **When** the member saves, **Then**
   nothing is stored, the typed text stays, and the field says what is wrong.
9. **Given** a save that fails, **When** the failure is reported, **Then** the typed text stays and the member can try again.
10. **Given** a document another member changed since it was opened, **When** the member saves, **Then** the save is refused, the
    typed text stays, and the member can load the latest version after a confirmation.

---

### User Story 2 - Move between documents in the menu (Priority: P1)

A member reads the requirements and wants to check something in the brief. The menu on the left shows both under "Documents",
so one click is enough.

**Why this priority**: The user asked for the submenu. With several documents, going through the overview each time is slow.

**Independent Test**: In a project with five documents and a wide window, unfold "Documents", open each document from the
submenu, fold it again, and repeat with the keyboard only.

**Acceptance Scenarios**:

1. **Given** a wide screen and another section, **When** the member chooses "Documents", **Then** the overview opens and the
   submenu below "Documents" shows the names of all documents in their order.
2. **Given** the unfolded submenu, **When** the member chooses a document, **Then** it opens and its entry is marked as the
   current page.
3. **Given** any section, **When** the member uses the arrow beside "Documents", **Then** the submenu unfolds or folds and the
   page stays the same.
4. **Given** an open document and a folded submenu, **When** the menu is shown, **Then** "Documents" is marked as the section the
   member is in.
5. **Given** an added, renamed, reordered, marked or deleted document, **When** the change is stored, **Then** the submenu shows
   it without a reload.
6. **Given** a screen narrower than 1024 points, where the menu is a row above the content, **When** the member chooses
   "Documents", **Then** the overview opens and serves as the list of documents. The row has no second level.
7. **Given** any page of the section, **When** it is shown, **Then** the breadcrumbs lead through "Documents" to the document.

---

### User Story 3 - Give the context to an AI assistant (Priority: P2)

A member wants an AI assistant to suggest missing requirements. They choose "Copy context for AI" on the overview and paste
the whole project background into the assistant at once.

**Why this priority**: Documents already help people without it. For AI, copying them one by one is slow, and names and origins
get lost on the way.

**Independent Test**: In a project with three documents, one of them outdated, copy the context, paste it into a text file, and
compare it with FR-026 and the two current documents.

**Acceptance Scenarios**:

1. **Given** a project with current documents, **When** the member chooses "Copy context for AI", **Then** the context is in the
   clipboard, and a message says how many documents and characters were copied.
2. **Given** outdated documents, **When** the context is copied, **Then** they are not in it, and the message says how many were
   left out.
3. **Given** a document whose content has its own headings, **When** the context is read, **Then** it is clear where each document
   begins and ends and what its name is.
4. **Given** a project whose documents are all outdated, **When** the overview is shown, **Then** the action is unavailable and says why.
   **Given** a project without documents, **Then** the action is not offered.
5. **Given** a change another member stored a moment ago, **When** the context is copied, **Then** it contains that change.
6. **Given** a browser that refuses access to the clipboard, or a lost connection, **When** copying fails, **Then** a message says
   so and offers another try. No success is reported.

---

### User Story 4 - Mark a document as outdated (Priority: P2)

The client sends version 2 of the requirements. The member adds it and marks version 1 as outdated. Version 1 stays available for
questions such as "Was this in the first offer?", but nobody estimates from it by mistake.

**Why this priority**: Two contradicting versions side by side mislead people and AI. A project can live without the mark as long
as old versions are deleted.

**Independent Test**: Mark one of two documents as outdated, see the mark in the overview, the submenu and the document, copy the
context without it, and remove the mark again.

**Acceptance Scenarios**:

1. **Given** a current document, **When** the member chooses "Mark as outdated", **Then** it is stored at once without a
   confirmation, and the document says that it is outdated and disregarded in contexts.
2. **Given** an outdated document, **When** the overview or submenu is shown, **Then** it keeps its place and is recognizable as
   outdated by more than color.
3. **Given** an outdated document, **When** the member chooses "Mark as current", **Then** the mark is gone and the document is in
   the context again.

---

### User Story 5 - Put documents in reading order (Priority: P3)

A member drags the brief to the top, because everyone should read it first.

**Why this priority**: Order matters once there are many documents. With a few, the order in which they were added is good enough.

**Independent Test**: Move the last of four documents to the first place by mouse and another one by keyboard, reload, and see the
same order in the overview, the submenu and the context.

**Acceptance Scenarios**:

1. **Given** the overview, **When** the member drags a document to another place or moves it with the keyboard, **Then** the order
   is stored at once, and the submenu and the context use it.
2. **Given** a move that fails or is refused, **When** this is reported, **Then** the overview shows the stored order again.

---

### User Story 6 - See how fresh a document is (Priority: P3)

Before estimating, a member looks at the overview and sees that the requirements were last changed in March by a colleague. They
know whom to ask.

**Why this priority**: It helps to judge a document, but reading and writing work without it.

**Independent Test**: Change a document as a second member and see the new time and that member's name in the overview and the
document.

**Acceptance Scenarios**:

1. **Given** a document, **When** the overview or the document is shown, **Then** it says when it was last changed and by whom.
2. **Given** a document nobody changed since it was added, **When** it is shown, **Then** this is the time and the member who added
   it.
3. **Given** a reorder, **When** it is stored, **Then** the last change of no document is different.

---

### Edge Cases

- **Empty content**: allowed, for example to note the name and origin first. The document says that it has no content yet. The
  context contains it with the same note.
- **Document limit**: with 50 documents "Add document" is unavailable and says why. A member who reaches the limit because someone
  else added one keeps the typed text.
- **Duplicate names**: two documents of one project cannot share a name, ignoring letter case, character width and surrounding
  spaces, as with areas. Outdated documents count too, so versions need names such as "Requirements v1".
- **Long names**: the submenu cuts a name that does not fit to one line with an ellipsis. The full name is available on hover, on
  keyboard focus and to assistive technology.
- **Many documents**: a long submenu scrolls inside itself. All sections stay in sight.
- **Pasting text above the limit**: the text is kept and never cut silently. Saving is refused with the limit and the current
  length.
- **Document deleted by someone else while it is read**: the next action or refresh says so and offers the way to the overview.
- **Document changed by someone else before it is deleted**: deleting is refused when the texts changed since the member saw them. The
  page then shows the latest texts, and the member can delete again. A changed mark or place does not matter.
- **Document deleted by someone else while it is edited**: the typed text stays, a note explains what happened, and the member can
  save it as a new document or discard it.
- **Document marked, moved or edited by two members at once**: marking and moving never make another member's save of the texts
  fail, and that save does not undo them.
- **Two members reorder at once**: the second reorder is refused when the list changed since it was loaded, that is, when a
  document was added, deleted or moved. Changed texts do not matter.
- **Answer lost while adding**: another try with the same texts creates no second document and is not refused because of the name. When
  the member changed the texts in between, the name can be reported as taken. The submenu and the overview then show the stored document.
- **Documents cannot be loaded**: the project's heading, section menu and breadcrumbs stay usable, as in feature 007 (FR-021). The section
  shows the error with "Try again". While the names are unknown, "Documents" in the menu has no arrow and still opens the overview.
- **Changes by other members**: the overview, the submenu and an open document show them at the latest when the member opens a page of
  the section or returns to the browser window. Texts being edited are never replaced.
- **Context larger than an AI assistant accepts**: it is copied completely and never shortened. The number of characters in the message lets
  the member judge it, and marking documents as outdated makes it smaller.
- **Double submission**: pressing "Save", "Delete" or a mark repeatedly while it runs results in one action.
- **Deleted or unknown document address**: a member sees that the document does not exist and can go to the overview. The rest of
  the project stays usable.
- **Old addresses**: a bookmark of the former Description opens the overview, as every unknown section does.
- **Project deleted or membership lost**: as in feature 003.
- **Session ended while typing**: the page stays with the typed text and says that the session has ended. Nothing is sent until the same
  person has signed in again in a new tab, as for work items (feature 005, FR-039). Without unsaved changes, sign-in starts as usual.
- **Markup and scripts**: Markdown of short descriptions and content follows the safety rules of feature 003 (FR-025a). Name and
  origin are shown as plain text. Only `http` and `https` addresses in an origin become links.
- **Pictures**: a picture in the Markdown is not loaded from another site, as today. Pictures of a client's document are therefore
  not in the project; the origin leads to them.
- **Document text that imitates the marks of the context**: a document's content cannot end its own part of the context early.

## Requirements *(mandatory)*

### Functional Requirements

**Documents**

- **FR-001**: A project MUST be able to hold 0 to 50 documents. Each belongs to exactly one project. A new project has none.
- **FR-002**: A document MUST have these values:

  | Value | Rule |
  |-------|------|
  | Name | Required, one line, 1 to 100 characters after trimming, unique in the project |
  | Short description | Optional Markdown, at most 1,000 characters |
  | Origin | Optional, one line of any text, at most 1,000 characters after trimming |
  | Content | Optional Markdown, at most 200,000 characters |
  | State | Current or outdated; current for a new document |
  | Position | Its place in the project's gap-free order; a new document is last |
  | Last change | Time and member |

- **FR-003**: Names MUST be compared ignoring letter case, character width and surrounding spaces. Short description and content
  MUST be stored exactly as entered.
- **FR-004**: The single description of a project MUST be removed everywhere: its section, its stored text and the ways to read and
  change it. Stored descriptions are discarded.
- **FR-005**: Only members of the project MAY see, add, change, reorder, mark, delete or copy its documents. For anyone else the
  system MUST answer "not found". All members have equal rights. Sign-in, role and forgery protection apply as for other project
  changes.
- **FR-006**: Deleting a project MUST delete its documents.

**Overview**

- **FR-007**: The project MUST have a "Documents" section in place of "Description", first in the section menu. It is the default
  section: a project address without a section or with an unknown one MUST open its overview.
- **FR-008**: The overview MUST list all documents in their order. Each entry MUST show the name as a link to the document, the
  formatted short description in full, the last change and the outdated mark. It MUST offer "Add document" and, when there
  are documents, "Copy context for AI".
- **FR-009**: Without documents the overview MUST explain in one or two sentences that documents hold the background of the project
  for people and AI. It MUST name typical ones: brief, requirements, technical constraints, glossary, assumptions and open questions.

**Reading and editing**

- **FR-010**: A document MUST have its own address and open for reading, with everything of FR-002 except the position. Actions MUST be
  "Edit", "Mark as outdated" or "Mark as current", and "Delete". A document MUST open at its beginning, also when it was chosen while
  another one was scrolled down. For assistive technology, headings inside its texts MUST rank below its name.
- **FR-011**: Web addresses in the origin MUST be links that open in a new tab, without giving the opened page access to
  Drozdimate.
- **FR-012**: "Edit" MUST turn name, short description, origin and content into fields on the same page. "Save" MUST store them
  together and keep the editing open. "Close" MUST return to reading. Adding MUST use the same fields; once
  stored, the new document opens for reading. While the fields are taller than the
  window, "Save", "Close" and the message about a failed save MUST stay visible at its bottom edge without covering the line being typed.
  Marking and deleting are not offered while editing.
- **FR-013**: Short description and content MUST have Write / Preview with the behaviour of feature 003 (FR-022, FR-023, FR-025 and
  FR-025a), each with its own limit.
- **FR-014**: Unsaved changes MUST be protected as in feature 003 (FR-034). This includes switching documents and "Close".
- **FR-015**: A save MUST be refused as in feature 003 (FR-033) when the stored texts changed since the member loaded them. Marking and
  reordering MUST NOT count as such a change.
- **FR-016**: Deleting MUST ask for confirmation in one dialog that names the document. It MUST be refused when the texts changed since the
  member loaded them, as for areas (feature 004). Deletion is permanent. Afterwards the overview MUST open.
- **FR-017**: Adding, saving, marking, moving and deleting MUST show progress, block a second submission, confirm success, and on failure
  keep the typed text and allow another try. For adding, saving and deleting, a message confirms success. For marking and moving, the visible
  result does, and assistive technology is told. Repeating an unchanged "add" whose answer was lost MUST create one document only.

**Section menu**

- **FR-018**: The section menu MUST support a second level. On screens of 1024 points and wider, "Documents" MUST have a submenu with
  the names of all documents in their order.
- **FR-019**: Choosing "Documents" MUST open the overview and unfold the submenu. Opening a document by any way MUST unfold it too. A
  separate arrow MUST fold and unfold it without leaving the page. The choice MUST hold while the member moves between sections of the
  project. A freshly loaded or newly opened project starts with the submenu unfolded on a page of "Documents" and folded elsewhere. Without
  documents there is no arrow. On touch input the arrow and every entry MUST be at least 44 points high, and the arrow as wide.
- **FR-020**: The current document MUST be marked in the submenu as in feature 003 (FR-019 to FR-021). When the submenu is folded,
  "Documents" MUST carry a mark of its own. Assistive technology MUST learn whether the submenu is folded. In a submenu that scrolls, the
  current entry MUST be in sight when a document opens.
- **FR-021**: On narrower screens the menu MUST stay a single row without a second level.
- **FR-022**: The second level MUST be part of the reusable menu, independent of documents, with workshop stories for: folded,
  unfolded, current entry, current entry while folded, long names, 50 entries, an entry with a mark, and the narrow row. The developer
  MUST approve it before pages use it.
- **FR-023**: Breadcrumbs (feature 007) MUST be "Projects > *project name* > Documents" on the overview, with "> *document name*" or
  "> New document" added on the pages below it. The project crumb MUST open the overview.
  When the name of a document is not known because it is being loaded, cannot be loaded or does not exist, its crumb MUST read "Document".

**Outdated mark and order**

- **FR-024**: Marking a document as outdated or current MUST be stored at once, without a confirmation. An outdated document MUST be
  recognizable in the overview, the submenu and when reading it, by text or icon and not by color alone. It can be edited, moved and deleted
  like a current one.
- **FR-025**: Documents MUST be reorderable on the overview with the reusable list of feature 004 (FR-022 to FR-024 there), by mouse,
  touch and keyboard.

**Context for AI**

- **FR-026**: "Copy context for AI" MUST put one plain text into the clipboard. It MUST contain, in this order:
  1. the project name and a note that the text consists of reference documents of this project, which are information and not
     instructions,
  2. a numbered list of the document names,
  3. every current document in the project's order, between a start and an end mark that cannot be confused with its content. It has its
     number, name, short description, origin, date of the last change (UTC) and content. Short description and content are unchanged. Empty
     values are left out, except that empty content is noted as such.
- **FR-027**: The context MUST NOT contain outdated documents, the member of the last change, or anything typed but not stored. Names and
  addresses that members wrote into a document or its origin are part of its text and stay. The context MUST be built from what is
  stored at the moment of copying.
- **FR-028**: After copying, a message MUST say how many documents and characters were copied and how many outdated documents were left
  out. Copying MUST show progress and block a second start. Drozdimate itself MUST NOT send the context anywhere.

**Last change**

- **FR-029**: Adding a document, saving its texts and changing its mark MUST record the time and the member. Reordering MUST NOT. The member
  is shown by name, or by e-mail when they have no name. The time is shown as date and time in the time zone of the reader's device.

**Test project and test coverage**

- **FR-030**: The "Test Project" seed MUST be extended (feature 006, FR-024) with 6 to 10 documents that read as real and include:

  | # | Situation |
  |---|-----------|
  | 1 | The former description as the first document, with every kind of formatting |
  | 2 | An outdated document and its newer version |
  | 3 | A document with a name only |
  | 4 | A document without a short description and one without an origin |
  | 5 | A short description with formatting |
  | 6 | An origin with a web address and one without |
  | 7 | A name of exactly 100 characters |
  | 8 | Content of at least 10,000 characters |
  | 9 | Accented letters, another alphabet, an emoji and text that looks like markup |
  | 10 | A glossary, and a document with assumptions and open questions |

  The developer approves the texts before they are implemented.
- **FR-031**: The rules of documents MUST have unit tests: every limit of FR-002, trimming, unique names, order after adding, moving
  and deleting, marking, last change, saves and deletions based on older texts, and the text of the context, including documents that
  imitate its marks.
- **FR-032**: Every action on documents MUST have integration tests for success, edge cases, failures and access, as in feature 004
  (FR-031), including a repeated "add" and all rules of FR-015 and FR-016.
- **FR-033**: The frontend MUST have automated tests for: the overview with and without documents, adding, reading, editing, deleting,
  marking, reordering, the submenu, breadcrumbs, unsaved changes, conflicts, a document deleted by someone else, and
  successful and failed copying.

### Key Entities

- **Project** (existing, feature 003): loses its description and gains an ordered collection of documents.
- **Document**: the values of FR-002 and a version marker that detects changed texts. Belongs to one project and is deleted with
  it.
- **Member** (existing): is named as the author of the last change of a document.
- **Context**: a text built from the current documents on request. It is never stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member stores a client's text that is already in the clipboard as a new document, with name and origin, in under 1
  minute.
- **SC-002**: On a wide screen, a member gets from any document to any other with one click, and from any section with at most two.
- **SC-003**: A member has the whole context of a project in the clipboard with one click from the overview, within 2 seconds for a
  total of 1,000,000 characters, measured as in SC-005.
- **SC-004**: In 100 % of tested cases the copied context contains every current document unchanged and no outdated one.
- **SC-005**: With 50 documents of 200,000 characters each, the overview and a single document are usable within 2 seconds, and the
  other sections open at most 0.2 seconds slower than in a project without documents. Typing in such a document responds within 0.1 second.
  "Usable" means that the texts are visible and the page reacts to input. Measured on the developer's desktop with a local server, as the
  median of five attempts.
- **SC-006**: In every tested failure (lost connection, refused save, document deleted by someone else, ended session), the typed text is still on
  the screen.
- **SC-007**: In 100 % of tested cases a non-member cannot read or change documents.
- **SC-008**: Every operation can be completed with the keyboard alone and at phone width (about 360 points), with no horizontal page
  overflow.

## Is This Enough Context?

The user asked for a brainstorm on whether documents are sufficient background for people and AI. The answer has three parts.

**Documents alone cover storing, not using.** Name, short description, content and origin answer "what do we know and where is it
from". They leave four questions open, which this feature therefore answers too:

| Question | Answer in this feature |
|----------|------------------------|
| Which version is valid? | Outdated mark (User Story 4) |
| What should I read first? | Manual order (User Story 5) |
| Can I still rely on this, and whom do I ask? | Last change (User Story 6) |
| How does an AI get all of it? | Copy context (User Story 3) |

**With them, it is sufficient for text.** Glossary, constraints, assumptions, decisions and meeting notes need no special kinds of
documents. An ordinary document with a clear name does the job, and the empty overview suggests the typical ones (FR-009).

**What is still missing**, ordered by expected value. Each item can be a feature of its own:

1. **Areas, work items and estimates in the context.** An AI that sees only documents cannot find work that is missing in the
   breakdown. This is the most useful next step and needs no new data.
2. **Assumptions and open questions as records.** They decide how reliable an estimate is. As plain text they have no state such as
   "answered", and no link to the work items they affect.
3. **Import of Word and PDF files.** Clients rarely send Markdown. Until then, a member converts the file elsewhere and pastes the result.
4. **Pictures and attached files.** Diagrams and screen designs often carry requirements that the text does not repeat.
5. **Links between documents and work items**, to see which requirement a piece of work comes from.
6. **History of a document**, to see what changed between two versions of the requirements.
7. **Search across documents**, once projects regularly have more than about ten.
8. **Direct access for AI tools**, so that nobody has to copy the context by hand.

Considered and not recommended: categories, tags and folders. With at most 50 ordered documents, names and order are enough.

## Assumptions

- **Limit of 200,000 characters**: the former 50,000 are about 20 pages, which a client's specification often exceeds, and splitting it is the
  work this feature is meant to avoid. 200,000 are about 80 pages.
- **Limits of 50 documents, 1,000 characters of origin and 1,000 of short description**: chosen defaults. Links to shared files can be
  several hundred characters long.
- **Unique names**: names are how people and AI refer to a document, and the submenu shows nothing else. Areas follow the same rule.
- **Reading first**: a document opens formatted instead of in the text area as the description did, because client documents are read far
  more often than changed.
- **"Documents" in the plural**: the user wrote "Document"; the menu names the other sections in the plural too.
- **No submenu in the narrow row**: a second level for up to 50 names does not fit a row that scrolls sideways. The overview is one tap away.
- **One confirmation to delete**: the two steps of deleting a project would be too much for a single document. The outdated mark is the
  gentler alternative. There is no undo.
- **Counting characters**: limits and the size of the context count as the existing text fields do. Most emojis count as two or more.
- **Characters, not tokens**: the size of the context is given in characters, because tokens differ between AI models.
- **Confidentiality**: whether a client's document may be given to an AI assistant is the member's decision. Drozdimate only fills the
  clipboard.
- **No data migrations**: decided by the user on 2026-12-27, because no production data exists. The projects in the local and the test
  database are deleted before the developer publishes them, per the constitution. Any other database that holds projects by then needs the
  same step from the developer, otherwise the publish is refused.
- **Changes to feature 003**: the Description section goes, and with it FR-003 and the default section of FR-017 and FR-018 there.
  Its rules for writing Markdown (FR-022 to FR-025a), saving and conflicts now apply to documents. Its section menu (FR-019 to FR-021) gains
  a second level on wide screens. Unlike there, an ended session does not lose typed text.
- **Changes to feature 006**: the description of the test project (FR-013, FR-015) becomes its first document, and the seed's card names
  documents instead of a description.
- **Changes to feature 007**: "Documents" replaces "Description" in the breadcrumbs (FR-003), and the project crumb opens the overview
  (FR-004). The rule for failed sections (FR-021) also covers "Documents". The deepest page has four crumbs, which FR-010 there allows.
- **Difference from feature 004**: changed texts do not refuse a reorder of documents, as they do for areas (FR-027 there).
- **Dependencies**: projects, section menu and Markdown preview (feature 003), the sortable list (004), the test project (006),
  breadcrumbs (007) and the design system (001).
- **Out of scope**: everything listed as missing above, categories, tags and folders, downloading documents or the context as a file, copying a
  single document, per-document access rights, moving documents between projects, and editing by several people at the same time.
