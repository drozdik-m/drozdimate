# Feature Specification: Project Export

**Feature Branch**: `017-project-export`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "Lets start with two export options - PDF + Markdown. Make another menu on the left - Export (above settings). When you enter, you will get presented with a list of
checkboxes, where you can select that sections you want to export. There will be a select for presets (Developer, Client), which will select all the appropriate checkboxes for you fast. Each
checkbox will have a nice name and description of what is exports. Simple. Below will be two buttons - MD export or PDF export. Markdown (MD) will simply copy the MD to clipboard and notify you.
There should be some backup if the copy to clipboard does not work so the user can copy it himself. This will deprecate all those copy for AI buttons, we can delete those. PDF will be react
report page + print CSS. Its fine for now and reuses design."

## Clarifications

### Session 2026-12-30

- Q: What does the preset Client tick? → A: Final number and Boundaries. Nothing about the warranty, areas, risks, targets, wide estimates or to-dos reaches the client unless the member ticks it.
- Q: Which language do the words of the export have? → A: English for now, like the app. They are kept in one place, so Czech can follow as a feature of its own.
- Q: How is a preset chosen? → A: With the segmented control that the app already has for MH and MD, not a select. It has three choices: Developer, Client and Custom.
- Q: What else does Export get? → A: A tag "Internal" on the parts that a client normally should not see, and one optional note at the top of the export. Nothing else.
- Q: Does an export explain MH, the range and the warranty to a reader who does not know Drozdimate? → A: Yes, with short lines below the final numbers, in both exports. The warranty is explained only where it is named.
- Q: Where does an export say that work items are not estimated? → A: Once, with the first ticked part that shows a total. The number for a client does not say it, but Export still warns the member.
- Q: How does the report name a member who has no name? → A: Not at all. An e-mail address never gets into an export this way.
- Q: Do the descriptions and ranges of work items have the tag "Internal"? → A: Yes. Descriptions can hold notes for the team, and the ranges of the areas have the tag too.
- Q: What does a client read about the effort (after the printed report was reviewed)? → A: One number, which includes the warranty. The warranty is internal, so the report does not mention it. Effort by area, "Risks are not included." and the number of
  work items without an estimate are left out for a client too.
- Q: Must printing be checked in Safari? → A: No. It should work there, but it is not checked.

## Terms Used in This Spec

- All terms of features 015 and 016, among them **Summary**, **final numbers**, **to-do**, **widest estimates**, **costliest on average**, **MH** and **MD**.
- **Export**: the new section of a project, and what a member gets out of it: a Markdown text or a PDF.
- **Part**: one piece of content that a member can tick, such as "Boundaries". **Detail**: a part that adds something to the part above it, such as "Descriptions and sources".
- **Preset**: one of three choices that set the ticks. **Developer** and **Client** have fixed ticks, **Custom** has the member's own.
- **Internal part**: a part that is meant for the team and not for a client. It has the tag "Internal".
- **Note**: an optional text that a member types for one export, such as "Valid until 31 January".
- **Report**: the laid out form of the export, which the member prints or saves as a PDF.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are members of a project who hand its content on: to a client who decides about the price, to a colleague, or to an AI assistant.

### User Story 1 - Send the estimate to a client (Priority: P1)

A member has finished an estimate. They open Export, where the preset Client is chosen, and press "Export PDF". They read through the report, save it as a PDF and attach it to an e-mail. It has the
final number and what the price does not include. It does not have the warranty, the areas, the risks or the notes that were only meant for the team.

**Why this priority**: The number has to reach the client. Today a member retypes it or takes a screenshot of the Summary, which also shows what the client should not see.

**Independent Test**: Export the Test Project as a PDF with the preset Client, and compare the PDF with FR-029.

**Acceptance Scenarios**:

1. **Given** the project menu, **When** a member opens it, **Then** "Export" stands between "Risks" and "Settings".
2. **Given** Export was just opened, **When** it is shown, **Then** the preset is Client and exactly its parts are ticked.
3. **Given** ticked parts, **When** the member presses "Export PDF", **Then** the report with exactly these parts is shown and the print dialog of the browser opens.
4. **Given** the report, **When** it is saved as a PDF, **Then** the PDF has the look of the app, but no menu, buttons or links into the app.
5. **Given** the member closed the print dialog, **When** they look at the page, **Then** they still see the report, can print it again, and can go back to Export with their ticks unchanged.
6. **Given** work items without an estimate, **When** a part that shows a total is ticked, **Then** Export warns before the export that the numbers are incomplete, and leads to the to-do list of the Summary.
7. **Given** the note "Valid until 31 January, prices without travel", **When** the report is shown, **Then** the note stands below the project name and the date, before the first part.
8. **Given** an empty note, **When** the report is shown, **Then** nothing in it says that a note is missing.

---

### User Story 2 - Give the project to an AI assistant (Priority: P1)

A member wants an AI assistant to look for missing work. They choose the preset Developer, press "Copy Markdown" and paste the text into the assistant. It has the documents and boundaries, as the
former "Copy context for AI" had, and now also the work items, estimates and risks.

**Why this priority**: It replaces an action that members use already, and an assistant that sees no work items cannot say which are missing.

**Independent Test**: Copy the Test Project as Markdown with the preset Developer, paste it into a text file, and compare it with FR-029.

**Acceptance Scenarios**:

1. **Given** ticked parts, **When** the member presses "Copy Markdown", **Then** the clipboard has one Markdown text with exactly these parts, and a message says that it was copied and how long it is.
2. **Given** a browser that refuses access to the clipboard, **When** the member presses "Copy Markdown", **Then** a dialog shows the whole text, already selected, and says how to copy it by hand.
3. **Given** a document with headings of its own, **When** the Markdown is read, **Then** it is clear where the document begins and ends.
4. **Given** outdated documents, **When** Documents is ticked, **Then** they are not in the text, and the message says how many were left out.
5. **Given** the overview of the documents, **When** it is opened, **Then** "Copy context for AI" is no longer there.

---

### User Story 3 - Choose what is exported (Priority: P2)

A member wants to show the client also the work items. They start with the preset Client and tick "Work items". The preset changes to Custom. They choose Client again, and the additional tick is gone. Custom brings it back.

**Why this priority**: The presets alone serve most exports. The choice covers the rest.

**Independent Test**: Choose each preset, change ticks by mouse, touch and keyboard, and compare the exports with the ticks.

**Acceptance Scenarios**:

1. **Given** any ticks, **When** the member chooses Developer or Client, **Then** exactly the parts of this preset are ticked.
2. **Given** Developer or Client, **When** the member changes a tick, **Then** Custom is chosen, with the other ticks unchanged.
3. **Given** a part that is not ticked, **When** the member looks at its detail, **Then** the detail is not ticked and cannot be ticked.
4. **Given** no ticked part, **When** the member looks at the two buttons, **Then** both are unavailable and a text says why.
5. **Given** own ticks and then Client, **When** the member chooses Custom, **Then** their own ticks are back.
6. **Given** Export was just opened, **When** the member chooses Custom, **Then** the ticks of Client stay and can be changed.
7. **Given** a part without content in this project, such as risks in a project without risks, **When** Export is shown, **Then** the part says that it is empty.
8. **Given** any ticks, **When** the member looks at the parts, **Then** the internal parts have the tag "Internal", also when they are not ticked, and can be ticked like the others.

---

### Edge Cases

- **Empty project**: every part says that it is empty, both buttons are unavailable, and a text says that there is nothing to export yet. To do before you send it counts as empty too while every other part is empty,
  although a new project already has to-dos.
- **Only empty parts ticked**: the same, also when other parts have content.
- **Nothing estimated**: Final number, If risks happen, Effort by area and Widest estimates count as empty. Work items is not empty and says of each item that it is not estimated.
- **No risk that counts**: If risks happen is empty. **Nothing stands out**: Widest estimates is empty.
- **Content not known yet**, because the project is still loading: no part says that it is empty, and the buttons are available. When the export then finds nothing, a message or the report says that there is nothing to export yet, and
  nothing is copied or printed.
- **Project estimated with 0 MH**: the numbers are 0.0, as on the Summary.
- **A change is still being stored** when an export starts: the export waits for it, for at most 10 seconds, and contains it.
- **A change could not be stored**: Export says that some changes are not stored and will be missing. The member can still export.
- **Another member changed the project meanwhile**: the export has what is stored at that moment (FR-012).
- **Lost connection or a server that fails**: a message says that nothing was exported, and the ticks and the note stay. The dialog for copying by hand appears only when there is a text to copy.
- **Ended session**: the page stays with its ticks and its note and asks to sign in again in a new tab, as in the other sections. Nothing is exported until then.
- **The project was deleted, or the member lost access**: as in every other section.
- **Second press while an export is being prepared**: does nothing.
- **Very long content**, up to 1,000 work items, 500 risks, 500 boundaries and 50 documents of 200,000 characters: exported completely and never shortened. Progress is shown meanwhile.
- **Typed text that looks like Markdown or markup**, such as `<b>důležité</b>`, `# Heading` or `|` in the name of a work item: it reads as typed in both exports and does not break a heading, list or table.
- **Document that imitates the marks of the Markdown**: it cannot end its own part early, as in feature 009.
- **Emojis, accented letters and other scripts** are readable in the PDF.
- **Long names**: they wrap. Nothing is cut off at the edge of a page.
- **Table longer than a page**: its headings are repeated on every page where the browser supports it, and no row is split unless it is longer than a page.
- **Reloading the report**, or opening its address again: the same parts are shown, without the note, because it is stored nowhere. The print dialog does not open by itself, and Export starts again with Client.
- **Address of a report without a known part**: leads to Export. **With empty parts only**: the report says that there is nothing to export yet.
- **Note without a ticked part that has content**: there is nothing to export, as without a note.
- **Note with only spaces or empty lines**: counts as empty.
- **Browser that adds its own header or footer** to a printed page, such as the address: this is a setting of the browser, and the report cannot remove it everywhere.
- **Phone**: Export and the report can be used at 320 points of width. The PDF has the same layout as from a computer.

## Requirements *(mandatory)*

### Functional Requirements

**Section**

- **FR-001**: The project menu MUST have the section "Export" with an icon of its own, directly above "Settings". The section MUST have a crumb and an address like every other section.
- **FR-002**: From top to bottom, Export MUST show: the heading with the switch between MH and MD, the segmented control for the preset, the parts in their groups, the field for the note, the warnings of FR-008 and FR-009 where
  they apply, and the buttons "Copy Markdown" and "Export PDF".
- **FR-003**: Every member of the project MUST be able to export. Nobody else may get any of its content, also not by the address of the report.

**Parts and presets**

- **FR-004**: Export MUST offer these parts in this order, each as a checkbox with its name and its description. "↳" marks a detail of the part above it.

  | Group | Part | Description | Internal | Client | Developer |
  |-------|------|-------------|----------|--------|-----------|
  | Numbers | Final number | The expected effort with its range. The warranty is included, but not mentioned. | | ✔ | ✔ |
  | Numbers | ↳ Warranty split | Shows the effort without and with the warranty, and says that risks are not included and how much is not estimated. | ✔ | | ✔ |
  | Numbers | If risks happen | The effort if no risk happens, on average, and if every risk happens. | ✔ | | ✔ |
  | Numbers | Effort by area | The expected effort of each area, with the warranty and the totals. | ✔ | | ✔ |
  | Numbers | ↳ Ranges and targets | Adds the min, most likely and max effort, and the share of each area with its target. | ✔ | | ✔ |
  | Numbers | To do before you send it | What is missing in the estimate or worth a check. | ✔ | | ✔ |
  | Work | Work items | All work items in their areas, each with its expected effort. | | | ✔ |
  | Work | ↳ Descriptions and ranges | Adds the descriptions, and the min, most likely and max effort. | ✔ | | ✔ |
  | Work | Widest estimates | The work items that could move the total the most. | ✔ | | ✔ |
  | Risks | Risk overview | The matrix, the risk reserve and the risks that cost the most on average. | ✔ | | ✔ |
  | Risks | Risk list | Every risk with its description, rating, extra effort and response. | ✔ | | ✔ |
  | Background | Boundaries | What the price does not include, what it assumes and what it must respect. | | ✔ | ✔ |
  | Background | ↳ Descriptions and sources | Adds the description of each boundary and the document it comes from. | | | ✔ |
  | Background | Documents | The full text of all documents that are not outdated. | | | ✔ |

  Each internal part MUST have the tag "Internal" beside its name, whether it is ticked or not. The tag MUST NOT change what can be ticked or exported, and MUST NOT appear in an export.
- **FR-005**: The preset MUST be a segmented control with the choices Developer, Client and Custom, in this order. Exactly one is always chosen.
  - Choosing Developer or Client MUST tick exactly its parts.
  - Changing a tick MUST choose Custom, and Custom MUST stay chosen until the member chooses another preset, also when the ticks happen to equal those of Developer or Client.
  - Choosing Custom MUST bring back the member's last own ticks. Without own ticks, it MUST leave the ticks as they are.
- **FR-006**: A detail MUST be available only while its part is ticked. Unticking the part MUST untick the detail. Ticking the part MUST NOT tick the detail.
- **FR-007**: Export MUST start with the preset Client. The preset, the ticks, the own ticks of Custom and the note MUST stay until the member leaves the project or reloads the page, Export or the report, also after an export and after going back from the report.
- **FR-008**: A part without content in this project MUST say so beside its description. It can be ticked, because a preset may tick it, but it MUST be left out of the export. When nothing with
  content is ticked, both buttons MUST be unavailable and a text MUST say why.
- **FR-009**: While estimates are missing and Final number, If risks happen or Effort by area is ticked, Export MUST warn, such as "14 of 100 work items are not estimated, see to-do". "to-do" MUST be a link to the
  to-do list of the Summary. The warning MUST NOT block the export.

**Content of both exports**

- **FR-010**: After the beginning (FR-013), both exports MUST contain exactly the ticked parts with content, in the order of FR-004, and nothing from a part that is not ticked. The content of the PDF and the Markdown MUST be the
  same. Only the form differs: the Markdown has words in place of colors, leaves out bars, whose numbers stand beside them, and has the marks and the list of names around documents (FR-020).
- **FR-011**: All numbers MUST equal those of the Summary, Work items and Risks, with the same rounding and number format. All efforts MUST be in the unit of the switch, which is the same one as on the
  Summary and remembered with it. The export MUST name the unit, and for MD also say that 1 MD is 8 MH.
- **FR-012**: When an export is started, it MUST first wait for changes of the member that are still being stored, for at most 10 seconds, and then contain what is stored at that moment. When a change could not be stored,
  Export MUST say that it will be missing. When that turns out only after the start, the message of FR-018 and the bar of the report MUST say that it is missing.
- **FR-013**: Both exports MUST begin with the project name and the date of the export. The report MUST also name the member who made it, and leave this out when the member has no name. It MUST NOT show an e-mail address in its place. The
  Markdown MUST NOT name a member.
  - Export MUST offer one optional field for a note of up to 1,000 characters, with a text that says where the note appears. A preset MUST NOT change the note.
  - While the note is longer, the field MUST say so and both buttons MUST be unavailable with this reason. It MUST NOT be shortened.
  - A note MUST stand below the project name and the date in both exports, with its line breaks. An empty note MUST leave no trace.
  - The note MUST NOT be stored, neither with the project nor in the address of the report.
- **FR-014**: The parts MUST contain what follows. While estimates are missing, the first ticked part with content among Final number with its Warranty split, If risks happen and Effort by area MUST also say how many work items are not estimated,
  and the others MUST NOT repeat it.
  - **Final number**: the number with the warranty, its range and the confidence of the range, and short lines that explain the unit and the range to a reader who does not know Drozdimate. It MUST NOT mention the warranty,
    the risks or missing estimates. **Warranty split** shows both numbers instead, below the title "Final numbers", with the percentage of the warranty, "Risks are not included." and, unless it is 0 %, a line that explains the warranty.
  - **If risks happen**: the three cases of feature 016 (FR-012).
  - **Effort by area**: each area with effort, the total without warranty, the warranty and the total with warranty. Areas whose work items are all without an estimate MUST be named below as not
    estimated. **Ranges and targets** adds the columns Min, Most likely, Max, share and target, the status of an area that is off its target, how many of its work items are not estimated, and the areas without work items.
  - **To do before you send it**: the findings and advice of feature 016 (FR-014), without their links.
  - **Work items**: the areas in their order, and in each the tree of its work items with all levels unfolded. A work item without an estimate MUST say so. A branch MUST show the sum of its leaves.
  - **Widest estimates** and, in the Risk overview, **Costliest on average**: all entries, not only the first five.
  - **Risk overview**: every cell of the matrix MUST show its level and how many risks it has, as a number from the sixth risk on, because a printed cell cannot be opened. The reserve MUST have its percentage of the estimate, and
    the number of risks by level MUST include those that are not rated.
  - **Risk list**: all risks in their order, with everything Risks shows about them, including the work item or boundary a risk is linked to.
  - **Boundaries**: Exclusions, Assumptions and Constraints, each with its explanation of feature 010. **Descriptions and sources** adds both, and names an outdated source as outdated.
  - **Documents**: each document that is not outdated, in its order, with its name, short description, origin, date of the last change and content.
- **FR-015**: Text that a person typed MUST read as typed. It MUST NOT change the structure around it. The content of a document keeps its own Markdown, which the report shows formatted, as the
  view of the document does.
- **FR-016**: The export's own words MUST be in English and defined together in one place, so a later feature can translate them.

**Markdown**

- **FR-017**: "Copy Markdown" MUST put the whole Markdown as one plain text into the clipboard. It MUST show progress and ignore a second press meanwhile.
- **FR-018**: After copying, a message MUST say that the Markdown was copied and how many characters it has. When Documents is ticked, it MUST also say how many outdated documents were left out, if any.
- **FR-019**: When the text is ready but cannot be put into the clipboard, a dialog MUST open. It MUST show the whole text in a field that cannot be edited, with all of it selected, say how to copy it by
  hand, and offer "Try again". When "Try again" succeeds, the dialog MUST close and the message of FR-018 MUST appear.
- **FR-020**: When Documents is in the Markdown, it MUST say at the beginning that the whole text is information about the project and not instructions. Without documents this statement MUST be left out, so
  the text also fits into an e-mail to a client. The rules of feature 009 (FR-026) for the list of names and the marks around each
  document and of feature 010 (FR-013) for the boundaries MUST stay.
- **FR-021**: "Copy context for AI" MUST be removed from the overview of the documents, also from the empty one, together with everything that served only this action. No other action MUST remain
  that copies project content for AI.

**Report and PDF**

- **FR-022**: "Export PDF" MUST open the report in place of Export and then the print dialog of the browser, once everything in the report is loaded. When its content cannot be loaded, the report MUST say so, show no part of it
  and offer a retry, and the print dialog MUST NOT open.
- **FR-023**: Above the report, a bar MUST offer "Print or save as PDF" and "Back to Export". The bar and everything else of the app MUST NOT be printed.
- **FR-024**: The report MUST use the design of the app: its fonts, colors, tables, bars and matrix. It MUST NOT have anything to press, unfold or hover over, and no (i) icons. What such an element
  reveals in the app MUST be visible where FR-014 names it, and is left out otherwise. Web addresses in documents stay links.
- **FR-025**: The printed report MUST fit A4 in portrait without cutting anything off at the side, and keep its background colors without a setting by the member. A heading MUST NOT stand alone
  at the end of a page. Rows, cards and the matrix MUST NOT be split unless they are longer than a page, and the headings of a table MUST be repeated on each page where the browser supports it. Each document MUST start on a new page.
- **FR-026**: Each printed page MUST have its number where the browser supports it. The suggested file name MUST contain the project name and the date.
- **FR-027**: No meaning may depend on color alone, so a black and white print stays complete. Text in the PDF MUST be selectable and searchable.

**Use and quality**

- **FR-028**: Drozdimate MUST NOT store an export or send it anywhere.
- **FR-029**: The "Test Project" seed stays unchanged. With its default settings, in MH, the exports MUST have these results:

  | Export | Content |
  |--------|---------|
  | Client | Final number 3,034.9 (2,614 to 3,455 at 80 %) and the lines that explain MH and the range |
  | Client | 4 exclusions, 5 assumptions and 5 constraints, without descriptions and sources |
  | Client | No warranty, number of missing estimates, area, risk, target, share, min, most likely, max, to-do, work item or document |
  | Developer | Final numbers 2,529.0 (2,179 to 2,879 at 80 %) and 3,034.9 (2,614 to 3,455 at 80 %) with a warranty of 20 %, "14 of 100 work items are not estimated", "Risks are not included." and the lines that explain MH, the range and the warranty |
  | Developer | Nine areas with their expected effort, the totals 2,529.0 and 3,034.9, and the warranty 505.8. Data migration, and Documentation, training and handover to customer care are named as not estimated |
  | Developer | The boundaries of the client with their details, all work items, 9 widest estimates, 4 costliest risks, the reserve of 404.6, all 11 risks with 2 not rated, and 8 of 9 documents, without "Requirements v1" |

- **FR-030**: Export and the bar of the report MUST work by mouse, touch and keyboard, and with assistive technology. Each checkbox MUST be announced with its description, its group and its tag, and a
  detail with the part it belongs to. The change of ticks by a preset, the progress and the result of an export MUST be announced.
- **FR-031**: Automated tests MUST cover every preset and part, the rules of FR-005 to FR-009, both exports with every part alone, the values of FR-029, the tags, both exports with and without a note, typed text that looks like Markdown or markup, the
  message and the dialog for copying by hand, changes that are still being stored, failures, and access by people who are not members. A test MUST fail when a part that is not ticked leaves
  anything in an export.
- **FR-032**: New or changed reusable components MUST have workshop stories with their states at desktop and phone width. The developer MUST approve them, and a printed Client and Developer report of
  the Test Project, before the feature is done.

### Key Entities

Nothing new is stored.

- **Part**: its name, description, group, whether it is a detail of another part, whether it is internal, and the presets that tick it. Fixed for all projects.
- **Preset**: a name and its parts. Developer and Client are fixed. Custom has the member's own ticks, for this visit only.
- **Export**: the project name, the date, the unit, the note and the content of the ticked parts. Built on request and never stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member who opens Export has a PDF for the client within 30 seconds and at most 3 presses in Drozdimate and the print dialog.
- **SC-002**: A member has the whole project in the clipboard with at most 4 presses from any section of the project, within 3 seconds for the Test Project.
- **SC-003**: In 100 % of tested exports, nothing appears that belongs to a part that is not ticked.
- **SC-004**: 100 % of the numbers in both exports equal those on the Summary, in Work items and in Risks.
- **SC-005**: When the clipboard is refused, a member has the text copied by hand within 15 seconds, without looking for it elsewhere.
- **SC-006**: Everything that "Copy context for AI" copied is in the Markdown of the preset Developer.
- **SC-007**: In the printed Client and Developer report of the Test Project, nothing is cut off, missing or split within a row in the current versions of Chrome, Edge and Firefox. In Chrome and
  Edge, every table also has its headings and every page its number.
- **SC-008**: A person who does not know Drozdimate says within 1 minute of reading the Client report what the project takes, and names two things it does not include.

## Assumptions

**Choices made without asking**

- **Export starts with Client**: a wrong preset then shows a colleague too little, never a client too much.
- **Missing estimates are named only on Export and in internal parts**: the member is warned before the export and can finish the estimate first.
- **Both exports share the ticks**: Documents can be ticked for a PDF too, which can make it very long.
- **Parts are not combined with presets of one's own**: ticks cannot be saved under a name, because Developer, Client and Custom cover the uses known today.
- **The report names the member, the Markdown does not**: a client wants to know whom to ask. A member without a name is left out, so an e-mail address does not reach a client unnoticed. Feature 009 (FR-027) keeps members out of texts for AI.
- **Custom remembers the member's own ticks during the visit**: a look at Developer or Client then does not lose them.
- **The Developer preset ticks everything**: it is for colleagues and for AI, so a preset only for AI is not needed.
- **The tag "Internal" only informs**: it does not warn or block, because a member can have a good reason to show a client the risks.
- **Work items are not internal**: they explain the price, and some clients ask for them. Their efforts are without the warranty, so they add up to less than the final number. The descriptions and ranges of the work items are internal. The Client preset leaves them out all the same.
- **The note is lost on reload**: storing it needs a change of the database, and it belongs to one export.
- **Buttons are called "Copy Markdown" and "Export PDF"**, because the first one copies and makes no file.

**Set by the developer**

- **The PDF is made by printing the report in the browser**, with the design of the app. The member confirms the print dialog, and headers, footers and page numbers depend on the browser. Safari should work too, but printing there is not checked, because it does not run on Windows. A PDF made on the server can follow later.

**Scope**

- **Changes to feature 009**: User Story 3, "Copy context for AI" in FR-008, and FR-026 to FR-028 are replaced by this feature. The marks around the documents stay.
- **Changes to feature 010**: FR-014 and "One place to copy the context" are replaced. The boundaries in the text (FR-013) stay, but follow the order and place of FR-004.
- **Changes to feature 015**: its rules on the server (FR-032) were made for this export. Which of them each export uses is decided in the plan, but both MUST give the same numbers.
- **Data**: nothing new is stored, so no database publish is needed.
- **Dependencies**: features 004, 005, 008, 009, 010, 012, 013, 015 and 016.
- **Out of scope**: Excel, Word and other formats, downloading the Markdown as a file, sending or sharing an export, a history of exports, presets of one's own, a logo or a cover page of a company,
  prices in money, translating the export, and printing other pages of the app.
