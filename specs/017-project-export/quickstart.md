# Quickstart: Project Export

**Feature**: [spec.md](./spec.md) | **Contracts**: [HTTP](./contracts/http-api.md), [Markdown](./contracts/markdown.md), [frontend](./contracts/frontend.md) | **Rules**: [data-model.md](./data-model.md)

## 1. Prerequisites

- Docker Desktop runs.
- No database publish and no new packages.

## 2. Run

```powershell
cd src
aspire run
```

Sign in at <http://localhost:5173/> as `admin` / `admin`, and seed the "Test Project".

## 3. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| K1 | Open Export from the menu | Between Risks and Settings; Client is chosen with its two parts; the warning about 14 of 100 work items | US1-1, US1-2, US1-6, FR-001, FR-002, FR-009 |
| K2 | Press "Export PDF", save as a PDF | The report, then the print dialog. The file name has the project and the date. The PDF equals the Client rows of FR-029 and has nothing of the app around it | US1-3, US1-4, FR-022 to FR-026, SC-001 |
| K3 | Close the dialog, print again from the bar, go back | The report stays; the dialog opens again; ticks and note are unchanged | US1-5, FR-007, FR-023 |
| K4 | Reload the report | The same parts, without the note; no print dialog | Edge case, FR-013 |
| K5 | Write a note with two lines, export both ways, then empty it | The note below name and date in both; then no trace of it | US1-7, US1-8, FR-013 |
| K6 | Choose Developer, press "Copy Markdown" twice quickly, paste into an editor | The Developer rows of FR-029; the message names the characters and 1 outdated document | US2-1, US2-4, FR-017, FR-018, FR-029, SC-002 |
| K7 | Give the text to an AI assistant and ask what is missing | It names work items without estimates and knows where each document ends | US2-3, SC-006 |
| K8 | Block the clipboard for the site in the browser, press "Copy Markdown" | The dialog with the whole text selected; Ctrl+C copies it. Allow it, "Try again": copied, the dialog closes | US2-2, FR-019, SC-005 |
| K9 | Choose Custom right after opening Export; choose Developer; change ticks, choose Client, then Custom | The ticks of Client stay; then exactly the parts of each preset; Custom after the first change; the own ticks come back | US3-1, US3-2, US3-5, US3-6, FR-005 |
| K10 | Untick "Work items" and tick it again; untick everything | Its detail is unticked, unavailable, then available but not ticked. Without a tick, both buttons are unavailable with the reason | US3-3, US3-4, FR-006, FR-008 |
| K11 | Look at the tags | "Internal" on nine parts, in no export | US3-8, FR-004 |
| K12 | Open Export in a new project; add one boundary | Every part empty, both buttons unavailable with the reason; then only Boundaries and To do before you send it have content | US3-7, Edge cases, FR-008 |
| K13 | Name a work item `<b>důležité</b> \| # 1`, export both ways | It reads as typed, and the list and tables around it are whole | FR-015 |
| K14 | Slow the network down, rename a work item and export at once | The new name is in the export | FR-012 |
| K15 | Go offline, rename a work item, open Export at once and choose "Leave without saving" while the change is still on its way; wait until it fails, go online and press | The warning about changes that are not stored before the press; the export has the old name and says that a change is missing | FR-012 |
| K16 | Go offline and press each button | "Nothing was exported", or the report with "Try again"; no print dialog; ticks and note stay | FR-022 |
| K17 | Switch to MD, export both ways, open the Summary | Efforts in MD, the sentence about 8 MH; the Summary shows MD too | FR-011 |
| K18 | Open the address of a report as another user who is not a member | "Page not found" | FR-003 |
| K19 | Look at Documents, with and without documents | "Copy context for AI" is gone | US2-5, FR-021 |
| K20 | Print the Summary | As before this feature | Out of scope |
| K21 | Write a note, sign out in another tab, press "Copy Markdown"; sign in again in a new tab, press "Continue" and copy | The notice about the ended session, with ticks and note kept; then the export | Edge case |
| K22 | Write a note of 1,001 characters | The field says that it is too long, both buttons are unavailable with the reason, and the note is not shortened | FR-013 |
| K23 | Choose Developer, untick Final number, then also If risks happen, and export both ways | "14 of 100 work items are not estimated" once each time, with the first total; the warning on Export stays until no part with a total is ticked | FR-009, FR-014 |
| K24 | Export as a user without a name | "Exported on …" without a member and without an e-mail address | FR-013 |
| K25 | Watch the requests in the browser while exporting both ways | Only reads to Drozdimate; the note is in none of them | FR-013, FR-028 |

## 4. Manual check

1. **Print** the Client and the Developer report in Chrome, Edge and Firefox (SC-007): nothing cut off, no split row, colors with "Background graphics" off. Page numbers and repeated headings in Chrome and Edge.
   Then ask the developer for each report (C2).
2. **Black and white**: every level and status can still be read (FR-027).
3. **Widths** 320, 360, 768 and 1280 for Export and the report.
4. **Keyboard** only: K1, K2, K8, K9 and K10. **Screen reader**: a group, a detail, a tag, an empty part, the change of a preset, the progress of the report (FR-030).
5. **axe** on Export, the dialog and the report at 360 and 1280.
6. **Large project** (1,000 work items, 500 risks, 500 boundaries, 50 documents of 200,000 characters, production build): the page answers to clicks while the report is prepared, and the Markdown is complete.
7. **First use** (SC-008): someone who does not know Drozdimate reads the Client report for a minute, then says the number and two things the project does not include.

## 5. Automated gates

As in [feature 004](../004-project-areas/quickstart.md#5-automated-gates). The tests of FR-031 cover SC-003 and SC-004. The OpenAPI file and `schema.d.ts` change: one endpoint is new, one is gone.
