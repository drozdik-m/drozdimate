# Research: Project Export

**Feature**: [spec.md](./spec.md) | **Date**: 2026-12-30

Sources: the code of features 003 to 016, two print trials and one measurement (R-07, R-09). No new packages. Nothing is left as NEEDS CLARIFICATION.

## R-01: Who calculates the numbers

- **Decision** (*by the developer*): the server. A new query calls `Project.CalculateSummary()` and returns its numbers together with the stored content. The browser formats them and builds both forms.
- **Rationale**: feature 015 put the rules on the server for this export, and the constitution gives business rules to the server (VI). `CalculateSummary()` gets its first caller outside tests.
- **What stays in the browser**: rounding, MH or MD, texts, and the effort beside each impact in the header of the matrix, which `impactAxis` derives from the expected effort already.
- **Equal numbers (FR-011)**: the Summary still calculates in the browser. A test runs `summarize()` on the lists of the Test Project and compares it with the answer of the new endpoint for the same project.
- **Alternatives considered**: the browser runs the functions of the Summary on stored lists (least code, but the server rules stay unused); the server writes the Markdown (content, texts and number format would exist twice).

## R-02: One endpoint

- **Decision**: `GET /api/projects/{id}/export?documents=true|false` returns everything that a member can tick. Contents of documents are loaded only with `documents=true`, and only current documents have one in the answer.
  Names of outdated documents are always there, because a boundary can name one as its source.
- **Rationale**: one answer cannot fail in parts, so the report is complete or says that it could not be loaded (FR-022). Which parts are ticked is presentation, so the server does not know the parts. Documents are
  the exception because of their size, up to 10 million characters.
- **At one moment (FR-012)**: EF loads the lists with split queries, as the context of feature 010 does. A change by another member within these few milliseconds can be in one list and not in another. A link whose target is
  missing therefore becomes no link instead of an error. A transaction with snapshot isolation would need a banned member of `AppDomainContext` and a database setting, which this gap does not justify.
- **Alternatives considered**: the six existing reads and one read per document. Up to 56 requests, each with its own moment and its own failure.

## R-03: What the domain lacks

- **Decision**: `ProjectSummary` gets `WorkItems`: every work item in reading order with its level, its number of leaves with and without an estimate, and its sums. Everything else exists: `ProjectRisk.EffortIn` and
  `RiskRating.Level` are public.
- **Enumerations** (*by the developer*): `ShareStatus`, `RiskLevel` and `SummaryTodoKind` become `StaticEnumeration`. They were C# enums because they were neither stored nor part of the API, which no longer holds. An exception to the
  constitution with a mapping test of our own was the alternative.
- **Rationale**: FR-014 shows the sum of each branch. The server has sums only by area and project. One walk from the leaves upwards keeps 1,000 items on 8 levels cheap.

## R-04: One content, two forms

- **Decision**: `buildExport(answer, parts, unit, note)` turns the answer into sections made of a few kinds of blocks with finished texts. `toMarkdown` and the report each draw these blocks and know nothing about parts.
- **Rationale**: FR-010 asks for the same content in both forms. With one builder, a part that is not ticked cannot leak into one of them, and a new part needs no new drawing code. Tests of the content run once.
- **Block kinds**: [data model](./data-model.md#blocks). Values in a block tell typed text from the app's own words, so each form can protect typed text in its own way (R-05).
- **Texts (FR-016)**: `exportTexts.ts`. Texts that the Summary has already, such as those of the to-dos, area statuses and risk cases, are imported from one place and not copied. The status and case names move out of
  `AreaEffortTable` and `RiskRange` for that.
- **Alternatives considered**: a component and a Markdown writer per part. Twelve pairs that must stay equal by hand.

## R-05: Typed text in Markdown

- **Decision**: one function escapes typed text on one line, and typed text with several lines becomes a quote, line by line. Rules: [contract](./contracts/markdown.md#typed-text). The contents and short descriptions of documents
  are Markdown and stay unchanged.
- **Web addresses**: GitHub Markdown makes a link of an address and shows a backslash in it, so `https://x.cz/~user` would read `\~user`. A word with special characters is therefore written so that it does not become a link. Tried with the
  renderer of the app and 6,000 random texts, also in a table: all read as typed.
- **Check**: tests write a text, render the Markdown with the renderer of the app and compare what a person reads with what was typed.
- **In the report**, React shows typed text as it is. Only contents and short descriptions go through `MarkdownView`, whose safety rules of feature 003 apply.

## R-06: The marks around documents

- **Decision**: the marks and the search for a free label move from C# (`ProjectContext`) to `export/documentMarks.ts`, with the same words and the same pattern. The search covers every document text in the export.
- **Rationale**: FR-020 keeps the rules of 009 (FR-026) and 010 (FR-013). Other typed text needs no search, because it never starts a line (R-05).
- **Removed on the server**: `ProjectContext`, `BoundaryContext`, `Project.ComposeContext`, its error code, the query, the model, the action, and `Heading` and `Explanation` of `BoundaryType`, which only the context
  used. Their test cases move to the browser tests before the code is deleted.

## R-07: Printing

A page with the frame of the app, a table of 90 rows and a second section was printed with Chromium 161.

| Question | Result |
| --- | --- |
| Hide the app without changing its components | One global rule hides everything that is not the report, inside it or around it: `body:has([data-print]) :not(:has([data-print]), [data-print], [data-print] *)`. Nothing of the frame was in the PDF. Dialogs and messages are covered too |
| Other pages | Not affected, because the rule needs a report on the screen |
| Room of the frame | A second rule removes padding, grid and minimum height from the elements around the report |
| Colors with "Background graphics" off | Kept by `print-color-adjust: exact` |
| Headings of a table on each page | Repeated, with a real `table` and `thead`. The tables of the Summary are grids with roles, which cannot do that |
| Rows cut by a page | None, with `break-inside: avoid` |
| Page numbers | Printed by `@bottom-right` with `counter(page)` |
| Margins without absolute units | `@page` accepts `rem`. A named page (`page: report`) limits the rules to the report and adds no empty page |
| File name | The title of the page becomes the title of the PDF. Browsers suggest it as the file name |

- **Decision**: as in the table, in `src/styles/_print.scss`. A smaller root font size while printing scales all tokens at once.
- **Checked at the end** with the Test Project: Chrome, Edge and Chromium print the same text on the same pages (Client 1, Developer 26). Firefox 162 prints 1 and 25 pages. It repeats the headings of tables and keeps the colors, but prints no page numbers, which FR-026 allows.
- **Firefox needed three changes**
  - It measures containers wrongly while it prints and cut the risk matrix off. `MatrixTable` therefore uses no container queries inside `[data-print]`.
  - It ignores `break-after: avoid`. The mixin `keep-with-next` gives a heading empty room below it, where the next lines go, and that works in every browser.
  - It added an empty page after the report, until the named page was set on `body` instead of on the report.
- **Not tested**: Safari. The developer decided that it is not checked, because it does not run on Windows.
- **No automatic test of the paper**: stories and unit tests cannot print. The developer approves printed reports before the feature is done (FR-032, checkpoint C2).

## R-08: Report components

- **Decision**: new components for reading only, with the tokens, badges and colors of the app: `ReportHeader`, `ReportFigures`, `ReportTable`, `ReportTree`, `ReportEntries`, `ReportMatrix`, `ReportDocuments`. `MatrixTable`, `Badge` and
  `MarkdownView` are reused.
- **Rationale**: the components of the Summary have links, (i) icons, "Show all", folded groups and states for loading, and their tables cannot repeat headings (R-07). A `print` property on each would mean a switch at
  every such place, and FR-024 would depend on none being forgotten.
- **Changed**: `MatrixTable` always offers explanations behind an (i). `info={null}` leaves them out. `MarkdownView` needs a way to load its renderer beforehand, so nothing prints "Loading preview". It also needs the level at which the headings of a text start, which is 3 today.
- **Headings**: the report stands below the name of the project (level 1). Its own heading has level 2, a part 3, a section in it and the name of a document 4, and the headings of a document start at 5.

## R-09: When to print

- **Measurement**: formatting one document of 200,000 characters takes about 0.65 seconds in Node and makes 14,000 elements. Fifty of them at once would block the page for half a minute.
- **Decision**: the report shows everything but the documents at once and then adds one document at a time, so the page stays responsive and the bar can say "Preparing document 3 of 8". It calls `window.print()` after the last one
  and after `document.fonts.ready`.
- **Once per press**: the request to print is a flag in memory that the report takes. Reloading the report or going back in the history opens no dialog. The bar prints again at any time.
- **No change under the reader**: the answer is not loaded again when the window gets the focus back, which happens after every print dialog. Every press of "Export PDF" loads a new one.

- **Result with the production build**: the Test Project takes 0.2 seconds from the press to the print dialog for a client and 0.3 seconds for a developer, and 0.16 seconds for the Markdown.
- **Result with a large project** (1,000 work items, 500 risks, 500 boundaries, 50 documents of 200,000 characters): the Markdown is complete after 1.3 seconds with 10.6 million characters. The report is complete after 35 to 37 seconds.
  Each document blocks the page for 0.6 to 1 second. Documents are added in a transition, so going back in between takes 0.7 to 1.6 seconds instead of 6.8.

## R-10: Waiting for changes

- **Decision**: `settleChanges` waits until no change of the three queues can go on by itself and no other request that changes the project is running, for at most 10 seconds. It returns whether everything is stored.
- **Queues**: `ChangeQueue.settle` waits only for typed text. A second method, `whenIdle`, waits for moves and deletes too. A failed change does not go on by itself, so it does not hold up the export.
- **Other changes**, such as areas and the warranty, are mutations of TanStack Query. Its mutation cache tells whether one is running.
- **Not stored**: Export shows it as a warning before the press (FR-012). When a change fails or takes too long after the press, the message after copying and the bar of the report say it.

## R-11: The clipboard

- **Decision**: `copyContext.ts` becomes `export/copyMarkdown.ts`. The clipboard still gets the promise of the text directly in the click, because browsers allow it only then. That promise now also covers waiting (R-10).
- **Refused**: the text is loaded all the same and returned, so the dialog of FR-019 opens with it. "Try again" has the text already and writes it directly.
- **The dialog**: `AlertDialog` of the app, because a click beside it must not close it. The field is a read-only text area that gets the focus with everything selected.

## R-12: Ticks, note and address

- **Decision**: an `ExportProvider` in `ProjectLayout`, keyed by project, holds the preset, the ticks, the member's own ticks and the note, and for the report that opens next the request to print and whether everything was stored. Leaving the project or reloading forgets them (FR-007).
- **Address of the report**: `/projects/{id}/export/report?parts=final-numbers,effort-by-area,boundaries`. Unknown parts and details without their part are ignored. Without any part, it leads to Export.
- **Note**: never in the address, where it would stay in the history and in logs (FR-013). The same link opened by another member shows the project as that member may see it, or "page not found".
- **Ended session**: Export and the report hold the session with `useHoldSession`, as pages with typed text do. Without it, a 401 opens the sign-in page and the note and ticks are lost. The notice in `ProjectLayout` says how to go on.
- **Reload of the report**: Export starts again with Client. Taking the ticks from the address would show a choice that the member did not make in this visit.
- **Too long a note**: the field says so and both buttons are unavailable with the reason. Nothing is cut off silently.

## R-13: When a part is empty

- **Decision**: [table](./data-model.md#when-a-part-is-empty). Export decides it from the lists on screen, the builder from the answer, with the same function.
- **To do before you send it** would never be empty: a new project has the to-dos "0 areas are set up", "0 risks" and "0 exclusions". It counts as empty while every other part is empty, so an empty project has nothing to export (edge case
  in the spec).
- **Lists not loaded yet**: the part says nothing, and the buttons stay available. The export itself then finds out, and says that there is nothing to export yet.

## R-14: Dates

- **Decision**: the date of the export comes from the server's clock and is shown as the day in the member's time zone. The last change of a document stays a day in UTC (009 FR-026).
- **Format**: "30 Dec 2026" in the text, "2026-12-30" in the file name and for the last change of a document in the Markdown (009 FR-026).
