# Implementation Plan: Project Export

**Branch**: `017-project-export` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/017-project-export/spec.md`

## Summary

A new section Export turns the ticked parts of a project into Markdown in the clipboard or into a report that is printed or saved as a PDF.

- **Server**: one new read returns everything an export can contain, with the numbers of `Project.CalculateSummary()`. "Copy context for AI" goes away with its endpoint and its domain code.
- **Browser**: one builder turns the answer into sections of blocks with finished texts. The Markdown and the report each draw the same blocks, so their content cannot differ.
- **PDF**: a report page made of new components for reading only, and one global print style that hides the rest of the app.

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: the existing ones, among them TanStack Router and Query, Base UI, react-markdown and lucide-react. No new packages.

**Storage**: unchanged. Nothing about an export is stored.

**Testing**: xUnit v3 for the domain, the endpoint and the seed; Vitest with RTL and MSW; Storybook browser tests; printed reports and manual checks ([quickstart](./quickstart.md)).

**Target Platform**: Kestrel; evergreen browsers from 320 points wide; mouse, touch and keyboard; A4 in portrait.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: Markdown of the Test Project in the clipboard within 3 seconds (SC-002), its Client report ready to print within 30 seconds from opening Export (SC-001). With 50 documents of 200,000 characters, the
page stays responsive and shows its progress.

**Constraints**: numbers equal those of the Summary; nothing from a part that is not ticked; the note leaves the browser only with the export; no `px`; WCAG 2.2 AA.

**Scale/Scope**: 2 pages, 2 routes, 10 new components in 9 reviews, 1 endpoint with about 15 small models, 1 new domain type, 1 endpoint removed.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Sums of branches are added to `CalculateSummary()`; the calculation changes nothing ([R-03](./research.md#r-03-what-the-domain-lacks)) |
| Writes are commands, reads are queries; separate contracts (II) | Pass | One query with its own models ([HTTP](./contracts/http-api.md)) |
| Enumerations on the API are `StaticEnumeration` with mapping tests | Pass | Three C# enums are converted before the endpoint exists ([R-03](./research.md#r-03-what-the-domain-lacks)) |
| Schema in the SQL project; user publishes (III) | Pass | No schema change, no publish checkpoint |
| Unit and integration tests (IV) | Pass | [Server tests](./contracts/http-api.md#tests), [browser tests](./contracts/frontend.md#tests) |
| API controller, named policy, no provider code | Pass | One action on `ProjectsController` with the policy of `ApiControllerBase` |
| Access guards (IX) | Pass | The membership filter limits the read. The endpoint is in the membership tests. No exception to `BannedSymbols.txt` |
| UI components listed, Storybook, review before pages (V) | Pass | [Components](./contracts/frontend.md#components); checkpoint C1 |
| Generated API types, TanStack Query, no `any` (VI) | Pass | `schema.d.ts` is generated again |
| No business rules in the client (VI) | Pass | The export formats numbers of the server. Export itself shows warnings and empty parts from the lists of the Summary, whose rules the developer approved for 015 |
| Forms use `useAppForm` | Pass, with a note | Ticks and note are no form: nothing is submitted or stored. They use the reviewed `Checkbox` and `TextAreaField` directly |
| Relative units only | Pass | Also the page margins, which the print trial confirmed ([R-07](./research.md#r-07-printing)) |
| Every new page declares its breadcrumb | Pass | "Export" (`FileOutput`) below the project, "Report" (`Printer`) below Export |
| New project settings have a page with "Use default" | Pass | No new setting. Ticks and note last for a visit |
| Shared number format | Pass | `formatNumber` through the functions of `effortUnit.ts`. No new number field |
| Accessibility, responsive design | Pass | [Properties](./contracts/frontend.md#properties-worth-fixing), manual check |
| Memoization needs a reason | Pass | None planned |
| Library first, no app-side helpers (`CLAUDE.md`) | Pass | None needed |
| React context only for UI-wide concerns | Pass | `ExportProvider` is local to one project's pages, like `WorkItemsProvider` of feature 005 |
| Open decisions asked, not assumed (VII) | Pass | All answers stand in the [clarifications](./spec.md#clarifications); the place of the calculation in [R-01](./research.md#r-01-who-calculates-the-numbers) |

**Gate result**: pass, before research and after design. No deviations.

## Decisions

1. The server calculates, with the rules of feature 015 (decided by the developer, [R-01](./research.md#r-01-who-calculates-the-numbers)).
2. One endpoint returns everything; contents of documents only on request ([R-02](./research.md#r-02-one-endpoint)).
3. One content, drawn twice ([R-04](./research.md#r-04-one-content-two-forms)).
4. The marks around documents move from C# to the browser with their tests ([R-06](./research.md#r-06-the-marks-around-documents)).
5. The report has components of its own, because those of the Summary are made for pressing and cannot repeat table headings on paper ([R-08](./research.md#r-08-report-components)).
6. The report adds one document at a time and prints when it is complete ([R-09](./research.md#r-09-when-to-print)).
7. An export waits up to 10 seconds for changes on their way, then says what is missing ([R-10](./research.md#r-10-waiting-for-changes)).
8. One function decides on both sides when a part is empty, and the to-dos of an otherwise empty project do not count ([R-13](./research.md#r-13-when-a-part-is-empty)).

## Checkpoints

- **C1 (FR-032, after each component and its stories, one question each)**: C1a `ExportParts`, C1b `CopyByHandDialog`, C1c `ReportBar`, C1d `ReportHeader` with `ReportFigures`, C1e `ReportTable`, C1f `ReportTree`,
  C1g `ReportEntries`, C1h `ReportMatrix`, C1i `ReportDocuments`. A page uses a component after its approval. The texts of the [contract](./contracts/frontend.md#wording) are approved with the components that show them.
- **C2 (FR-032, at the end)**: the developer approves the printed Client report, then the printed Developer report of the Test Project.

**Order**:

1. Domain: three enumerations of the library in place of C# enums, then the work items in `ProjectSummary`, with tests.
2. The query, its models, the endpoint and its tests; then the API types and the answer for `testProject.json`.
3. Browser logic with its tests: parts, empty parts, builder, waiting.
4. The choice, `ExportParts` and the page (User Story 3), then Markdown, marks, clipboard, `CopyByHandDialog` and "Copy Markdown" (User Story 2).
5. Removal of "Copy context for AI" in the browser, then on the server (User Story 2).
6. The report components, print style, the report page and "Export PDF" (User Story 1).
7. Measurements, printing in three browsers and the manual check.

Step 5 comes after step 4, so the text for an AI is available at any moment. Steps 1 to 5 can be released alone.

## Project Structure

### Documentation (this feature)

```text
specs/017-project-export/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,markdown,frontend}.md
├── checklists/{requirements,readiness}.md
└── tasks.md                                      # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── Drozdimate.Domain/Projects/
│   ├── Summary/{WorkItemSummary,ProjectSummary,SummaryCalculator}.cs       # + work items with their sums
│   ├── Risks/RiskLevel.cs, Summary/{ShareStatus,SummaryTodoKind}.cs        # StaticEnumeration instead of enum
│   ├── Project.cs, Boundaries/BoundaryType.cs, LineBreaks.cs               # − ComposeContext; − Heading, Explanation; − Split
│   └── Documents/ProjectContext.cs, Boundaries/BoundaryContext.cs          # REMOVED
├── Drozdimate.Business.Api/Projects/
│   ├── Export/                                                             # NEW: models and three enums
│   └── Documents/{ProjectContextModel,ProjectDocumentErrorCodes}.cs        # REMOVED; − ContextEmpty
├── Drozdimate.Business/
│   ├── Projects/Export/                                                    # NEW: query and mapping
│   ├── Projects/Documents/GetProjectContextQuery.cs                        # REMOVED
│   └── ServiceExtensions.cs
├── Drozdimate.Server/
│   ├── Projects/{ProjectsController,ProjectDocumentsController}.cs         # + export; − context
│   └── OpenApi/Drozdimate.Server.json                                      # generated
├── Drozdimate.Domain.Tests/, Drozdimate.Server.Tests/                      # see the HTTP contract
└── frontend/src/
    ├── app/router/routes.tsx, breadcrumbs.test.tsx                         # + export, + report
    ├── lib/api/schema.d.ts                                                 # generated
    ├── styles/_print.scss, index.scss                                      # NEW print style
    ├── components/ui/Field/MatrixTable.tsx, MarkdownView/                  # no explanations; load beforehand
    ├── test/{testProject.json,testProject.ts,openTestProject.ts}           # + export answer
    ├── test/documentsServer.ts                                             # − context
    └── features/projects/
        ├── sections.ts, index.ts, limits.ts                                # + export, + length of the note
        ├── api/{projectExport,projectKeys}.ts                              # NEW; + key
        ├── api/projectQueries.ts, documents/copyContext.ts                 # − context
        ├── changes/changeQueue.ts                                          # + whenIdle
        ├── export/                                                         # NEW: logic of the frontend contract
        ├── summary/                                                        # names of statuses and risk cases, taken from the components
        ├── pages/{ProjectExportPage,ProjectReportPage}.tsx                 # NEW
        ├── pages/{ProjectLayout,ProjectDocumentsPage}.tsx                  # + ExportProvider; − the button
        ├── components/ProjectSectionMenu.tsx                               # + Export
        ├── components/                                                     # NEW: ExportParts, CopyByHandDialog, ReportBar, ReportHeader, ReportFigures,
        │                                                                   #      ReportTable, ReportTree, ReportEntries, ReportMatrix, ReportDocuments
        │                                                                   # REMOVED: CopyContextButton
        └── projectExport.test.tsx, projectReport.test.tsx                  # NEW
```

**Structure Decision**: the existing structure. The export belongs to the feature `projects`, because it reads all parts of a project. The report components stay there too, until another feature prints something.

## Library suggestions (MartinDrozdik.DDD)

None.

## Complexity Tracking

No violations to justify.
