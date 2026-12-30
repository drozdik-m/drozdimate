# Frontend contract: Project Export

**Feature**: [../spec.md](../spec.md) | **Research**: [../research.md](../research.md) | **Rules**: [../data-model.md](../data-model.md) | **Markdown**: [markdown.md](./markdown.md)

Paths without a folder are below `src/frontend/src/features/projects`.

## Routes and menu

| Address | Page | Crumb |
| --- | --- | --- |
| `/projects/$projectId/export` | `ProjectExportPage` | `FileOutput` "Export", below the project |
| `/projects/$projectId/export/report?parts=…` | `ProjectReportPage` | `Printer` "Report", below Export |

- `projectSections` gets `export`. The menu shows it between Risks and Settings, and marks it as current on the report too.
- The route of Export starts the reads of areas, work items, risks and boundaries and waits for none, as the Summary does.
- `parts` holds ids separated by commas ([R-12](../research.md#r-12-ticks-note-and-address)).

## Logic: `export/`

| Module | Contract |
| --- | --- |
| `exportParts.ts` | Parts, groups and presets of FR-004 |
| `exportChoice.ts` | The [choice](../data-model.md#browser-the-choice) as pure functions |
| `ExportProvider.tsx`, `useExport()` | Choice, note, the request to print and whether everything was stored (R-10), for the visit of a project |
| `emptyParts.ts` | [When a part is empty](../data-model.md#when-a-part-is-empty), for the page and for the builder |
| `exportContent.ts` | `buildExport(answer, parts, unit, note)` → header and sections of blocks. Calculates nothing but the conversion to MD |
| `blocks.ts` | The [blocks](../data-model.md#blocks) as types |
| `exportTexts.ts` | The words of the export (FR-016) |
| `summary/summaryNames.ts` | Names of the area statuses and risk cases, taken from `AreaEffortTable` and `RiskRange` |
| `toMarkdown.ts`, `markdownText.ts`, `documentMarks.ts` | [Markdown contract](./markdown.md) |
| `copyMarkdown.ts` | `copyMarkdown(load)` → `copied`, `refused` with the text, `empty`, or `failed` with the error. Called directly in the click |
| `settleChanges.ts` | [R-10](../research.md#r-10-waiting-for-changes) → whether everything is stored |
| `api/projectExport.ts` | `projectExportQuery(projectId, withDocuments)` and the answer with plain numbers |

`ChangeQueue` gets `whenIdle(timeout)`.

## Components

Built first, with stories at desktop and phone width, and reviewed one by one at checkpoint C1.

| Component | Review | Stories |
| --- | --- | --- |
| `ExportParts` **new**: the segmented control and the checkboxes in their groups | C1a | Client; Developer; Custom; details that cannot be ticked; empty parts; every part empty; keyboard |
| `CopyByHandDialog` **new** | C1b | Open with a long text; "Try again" succeeds; refused again |
| `ReportBar` **new** | C1c | Ready; preparing documents, with the print button unavailable; loading; failed; nothing to export; some changes not stored |
| `ReportHeader` with `ReportFigures` **new** | C1d | With and without a note; one number for a client; a member without a name; a note of 1,000 characters; MD; warranty 0 %; long names; missing estimates |
| `ReportTable` **new** | C1e | Effort by area with and without ranges; risks; to-dos; widest estimates with bars; 1,000,000 MH; long names |
| `ReportTree` **new** | C1f | With and without details; 8 levels; not estimated; a description of 5,000 characters |
| `ReportEntries` **new** | C1g | Boundaries and risks, each with and without details; not rated; outdated source |
| `ReportMatrix` **new** | C1h | Test Project; 1, 5, 6 and 500 risks in a cell; nothing estimated |
| `ReportDocuments` **new** | C1i | One and several documents; wide tables and code; empty content |

`ReportSection` **new** draws the heading and the blocks of one section with the components above. It has no stories of its own, because theirs show it.

Reused without a change: `SegmentedControl`, `Checkbox`, `Badge` (`muted` for "Internal"), `TextAreaField`, `Remark`, `PartLink`, `AlertDialog`, `Button`, `InlineError`, toasts.

Changed: `MatrixTable` (`info={null}` for no explanations behind an icon; without container queries on paper, see R-07) and `MarkdownView` (loads its renderer on request; `headingLevel`, 3 unless given). Both get a story or a test for it.

Removed: `CopyContextButton`, `documents/copyContext.ts`, `fetchProjectContext`, their stories, tests and mock answers, and the read of the boundaries in `ProjectDocumentsPage`.

### Properties worth fixing

| Component | Contract |
| --- | --- |
| `ExportParts` | Each group is a `fieldset` with a legend. A detail is indented and names its part for screen readers. A tag and "Nothing here yet" belong to the description, so they are read with the checkbox. A message for screen readers says how many parts a preset ticked |
| `ProjectExportPage`, `ProjectReportPage` | Hold the session while they are open, so an ended one takes neither ticks nor note |
| `ProjectExportPage` | Order of FR-002. The buttons stay focusable while unavailable and name the reason. Only the pressed button shows progress; the other is unavailable meanwhile |
| `CopyByHandDialog` | The field has the focus and everything selected when it opens. Escape and "Close" close it; the focus returns to "Copy Markdown" |
| `ReportTable` | A real `table` with `thead`. In a column of numbers a badge stands before the number, so the numbers stay in line. On a narrow screen it scrolls inside itself, printed it never does. Totals stand out by weight and line, not by color alone |
| `ReportMatrix` | Up to five dots, from six on the number, always with the level as a word |
| `ReportDocuments` | Adds one document at a time and tells when it is done. Each starts a new page. The headings of a content start at level 5 ([R-08](../research.md#r-08-report-components)) |
| `ProjectReportPage` | `article` with `data-print`. The bar stands outside of it. The title of the page is "Test project - estimate - 2026-12-30" while the report is open |

## Print: `src/styles/_print.scss`

Rules of [R-07](../research.md#r-07-printing): hide what is not the report, remove the frame's room, named page with A4 portrait, margins in `rem`, page numbers, exact colors, smaller root font size. Breaks belong to the components. The mixin `keep-with-next` in `src/styles/mixins/_print.scss` keeps a heading with what follows it.

## Wording

**Heading**: Export. **Segmented control**: "Preset"; Developer, Client, Custom. **Names and descriptions of the parts**: FR-004.

**Note**: "Note (optional)", "Stands at the top of the PDF and the Markdown. It is not stored."

**Empty part**: "Nothing here yet."

**Warnings**

- "14 of 100 work items are not estimated, see to-do", or "1 of 100 work items is not estimated, see to-do"
- "Some changes are not stored and will be missing in the export."

**Buttons unavailable**

- "There is nothing to export yet."
- "Tick at least one part that has content."
- "The note is too long."

**While copying**, for screen readers: "Preparing the Markdown…", and while changes are stored before a report opens: "Preparing the report…"

**Field for a longer note**: "3 characters too long. A note can have at most 1,000."

**Found empty after loading**, as a message and in the report: "There is nothing to export yet."

**After copying**: "Markdown copied", "52,310 characters." and, with Documents, "1 outdated document was left out." or "2 outdated documents were left out." When a change is missing: "Some changes were not stored and are missing."

**Not copied**: "Nothing was exported", "The server could not be reached. Try again." or "The server could not put the export together. Try again." or "Your session has ended. Sign in again, then repeat the export."

**Dialog**: "Copy the Markdown by hand", "The browser refused access to the clipboard. Press Ctrl+C, or Cmd+C on a Mac, to copy the selected text." "Try again", "Close". After another refusal: "The browser refused access again."

**Report bar**: "Print or save as PDF", "Back to Export", "Preparing document 3 of 8…", "Some changes were not stored and are missing."

**Lines below the final numbers**, in both exports

- "MH are man-hours." or "MD are man-days."
- "In 80 of 100 such projects, the real effort is within the range."
- "The warranty is for fixing defects free of charge after delivery." On a line of its own. Only with Warranty split, and left out for a warranty of 0 %.

**Missing estimates**, with the first total: "14 of 100 work items are not estimated."

**Report**: one line with a dot between day and unit, "Exported on 30 Dec 2026 by Jana Nováková · Effort in MH". Its parts are "Exported on 30 Dec 2026 by Jana Nováková", or "Exported on 30 Dec 2026" for a member without a name (`displayName`, not `displayNameOf`, which falls back to the e-mail address), "Effort in MH" or "Effort in MD, 1 MD is 8 MH". **Not loaded**: "The report could not be loaded." with "Try again".

## Tests

| File | Covers |
| --- | --- |
| `export/*.test.ts(x)` | Presets and every tick (FR-005 to FR-008); every part alone and empty; the sentence about missing estimates once, with each part that can be the first; the values of FR-029 in MH and MD; the content of the server equals `summarize()` for the Test Project; waiting for queues and mutations, failed changes, the time limit; copied, refused, failed |
| `projectExport.test.tsx` | The page with a mocked API: order, warnings, unavailable buttons, notes, ticks after leaving and returning, both exports, the dialog, failures, a project that is gone, an ended session with ticks and note kept, nothing to export after loading |
| `projectReport.test.tsx` | Only ticked parts; the address with unknown parts; the note missing after a reload; `window.print` called once, after the documents, and not after a reload; retry; no button, link into the app or (i) inside the report |
| Tests of the menu, breadcrumbs and Documents | The new section and crumbs; the button for AI is gone |
| `src/test/testProject.json` | Gets the answer of the new endpoint for the seeded project |
