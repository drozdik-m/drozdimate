# Implementation Plan: Project Documents

**Branch**: `009-project-documents` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-project-documents/spec.md`

## Summary

A project holds up to 50 ordered Markdown documents instead of one description. Members reach them through an overview and a submenu, mark
old ones as outdated, and copy all current ones as one text for an AI assistant.

- **Domain**: `Project` gains `ProjectDocument` children with the rules that span them, loses its description, and composes the context.
- **Database**: two new tables, one for documents and one for their contents; `Project` loses `Description` and gains one version column
  (checkpoint C1).
- **Server**: one new controller with eight actions. The description action goes.
- **Frontend**: three new pages, a second level in the section menu, and the form of the description reworked for documents.
- **Seed**: the test project gets nine documents ([seed-documents.md](./seed-documents.md)).

## Technical Context

**Language/Version**: C# on .NET 11; TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**: as in feature 008. No new packages ([R-01](./research.md#r-01-packages)).

**Storage**: SQL Server through `db/DrozdimateDb`; two new tables, one new and one dropped column
([data-model.md](./data-model.md#database-dbdrozdimatedbprojects)).

**Testing**: xUnit v3 (domain, integration against the Tests database); Vitest with RTL and MSW; Storybook browser tests; manual checks
([quickstart §4](./quickstart.md#4-manual-check)).

**Target Platform**: Kestrel; evergreen browsers from 360 points wide; mouse, touch and keyboard.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**: a page usable within 2 seconds with 50 documents of 200,000 characters, typing within 0.1 second, other sections
unaffected (SC-005); a context of 1,000,000 characters copied within 2 seconds (SC-003).

**Constraints**: typed text is never lost (SC-006); contents load only where they are needed; no `px`; WCAG 2.2 AA; agents never publish the
database.

**Scale/Scope**: 5 value objects, 1 enumeration, 2 entities, 6 new methods on `Project`; 2 tables; 3 queries and 5 commands; 3 pages; 2 new and 1 changed shared
components, 6 new and 2 changed feature components.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | Limits, names, order, versions and the context in `Project` and `Documents/` ([data-model](./data-model.md)). The time is passed in |
| Writes are commands, reads are queries; separate contracts (II) | Pass | 5 commands, 3 queries ([http-api](./contracts/http-api.md)) |
| Schema in the SQL project; user publishes (III) | Pass | Checkpoint C1; no EF migrations |
| Unit tests for the domain; integration tests per endpoint with success, edge, failure, auth (IV) | Pass | [Test matrix](./contracts/http-api.md#test-matrix) |
| Controller actions, named policy, typed answers, OpenAPI attributes | Pass | `ApiControllerBase`; no anonymous action; no new roles |
| Database conventions | Pass | One file per table, named constraints, cascade to the children |
| Children load with their root | **Deviation 1** | Approved, see [Complexity Tracking](#complexity-tracking) |
| Concurrency tokens | Pass | One version per concern, as areas, work items and settings have ([R-04](./research.md#r-04-versions-and-races)) |
| A 401 navigates to sign-in | **Deviation 2** | Approved, see [Complexity Tracking](#complexity-tracking) |
| UI components listed, Storybook, review before pages (V) | Pass | [frontend](./contracts/frontend.md#components); checkpoint C2 |
| Relative units only | Pass | Stylelint |
| Breadcrumbs | Pass | [Routes](./contracts/frontend.md#routes) with text, icon and parent. No new `'none'` |
| Generated API types, TanStack Query, no `any`, no business rules in the client (VI) | Pass | The context is composed on the server |
| Forms use TanStack Form and `useAppForm` | Pass | `ProjectDocumentForm` |
| Accessibility, responsive design | Pass | [R-10](./research.md#r-10-the-submenu), manual check |
| "Test Project" seed extended | Pass | [seed-documents.md](./seed-documents.md), approved on 2026-12-27 |
| Open decisions asked, not assumed (VII) | Pass | See [Decisions](#decisions) |

**Gate result**: pass, before research and after design. The developer approved both deviations.

## Decisions

### Decided by the developer on 2026-12-27

1. **Data shape**: documents belong to the `Project` aggregate; contents have a table of their own
   ([R-02](./research.md#r-02-documents-belong-to-the-project-contents-have-a-table-of-their-own)).
2. **Format of the context**: Markdown only, no tags ([R-07](./research.md#r-07-format-of-the-context)).
3. **Where the context is built**: on the server, in the domain ([R-06](./research.md#r-06-the-context-is-composed-in-the-domain)).
4. **Long texts**: the text box grows, the bar with "Save" and "Close" stays visible ([R-12](./research.md#r-12-reading-and-editing)).
5. **Seed texts**: approved as written in [seed-documents.md](./seed-documents.md).
6. **Loading**: documents and contents do not load with every project. Approved as deviation 1
   ([R-03](./research.md#r-03-documents-that-are-not-loaded-are-null)).
7. **Ended session**: the page stays while a document has unsaved changes. Approved as deviation 2
   ([R-12](./research.md#r-12-reading-and-editing)).
8. **State**: current or outdated is a `StaticEnumeration` instead of a yes/no value, as in the developer's project FofrObrazy
   ([R-19](./research.md#r-19-the-state-of-a-document-is-a-static-enumeration)).

The decisions on scope are in the [spec](./spec.md#clarifications).

### Follow from the spec or from research

1. The marks between documents avoid lines that occur in a document, because plain headings cannot be told apart from a client's
   ([R-07](./research.md#r-07-format-of-the-context)).
2. Every document change starts over when it loses a race; the domain decides about real conflicts
   ([R-04](./research.md#r-04-versions-and-races)).
3. Only adding takes an idempotency key ([R-05](./research.md#r-05-adding-once-although-the-answer-was-lost)).
4. Editing is a state of the page, not an address ([R-11](./research.md#r-11-pages-addresses-and-breadcrumbs)).
5. The submenu scrolls inside itself, so the other sections stay in sight ([R-10](./research.md#r-10-the-submenu)).
6. A breadcrumb can have a fallback text, so the breadcrumbs of an open project stay when a document cannot be loaded
   ([R-11](./research.md#r-11-pages-addresses-and-breadcrumbs)).

## Checkpoints

- **C1 (after the SQL project change)**: ask *"Could you please publish the Local + Tests database?"* with **"I did it"** and **"Not now"**,
  and say that all projects in both databases have to be deleted first. On "Not now", continue without tests that need the new schema, and
  say in every later summary that the database is not published. Those are all server tests that store or read a project.
- **C2 (after the components and stories)**: the developer reviews all components listed in
  [frontend](./contracts/frontend.md#components) in Storybook at desktop, tablet and phone widths, the second menu level first (FR-022),
  together with the measured form of 200,000 characters and its bar of actions.

**Order risks**, each proven by the first task of its layer:

- Children that are `null` until they are loaded are new for a collection. They worked on SQLite; SQL Server has to confirm it
  ([R-03](./research.md#r-03-documents-that-are-not-loaded-are-null)).
- Removing `description` breaks the contract, the generated types and many tests at once. The server and the browser change in one step.

## Project Structure

### Documentation (this feature)

```text
specs/009-project-documents/
├── spec.md, seed-documents.md
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/{http-api,frontend}.md
├── checklists/{requirements,documents}.md
└── tasks.md                                     # /speckit-tasks
```

### Source Code (repository root)

```text
db/DrozdimateDb/
├── projects/Project.sql                         # - Description, + version
├── projects/{ProjectDocument,ProjectDocumentContent}.sql                # NEW
└── DrozdimateDb.sqlproj                         # + both files

src/
├── Drozdimate.Domain/Projects/
│   ├── Documents/                               # NEW: value objects, both entities, definition, ProjectContext
│   ├── Project.cs                               # + documents and 6 methods, - description
│   └── ProjectDescription.cs                    # REMOVED
├── Drozdimate.Domain.Tests/Projects/Documents/  # NEW; ProjectDescriptionTests removed
├── Drozdimate.Infrastructure/
│   ├── Configurations/Projects/                 # + two; ProjectConfiguration changed
│   ├── Conversions/EnumerationConversion.cs     # NEW, for every static enumeration
│   └── Conversions/Projects/                    # + four, - description
├── Drozdimate.Business.Api/Projects/
│   ├── Documents/                               # NEW: models, requests, limits, codes
│   └── ProjectModel.cs, ProjectLimits.cs, ProjectErrorCodes.cs          # - description
├── Drozdimate.Business/
│   ├── Projects/Documents/                      # NEW: 3 queries, 5 commands, mapping with names
│   ├── Projects/ProjectLoading.cs               # + documents; one loop for lost races
│   └── Seeds/{SeedDocument.cs,TestProject/}     # + documents
├── Drozdimate.Server/Projects/
│   ├── ProjectDocumentsController.cs            # NEW
│   └── ProjectsController.cs                    # - description
├── Drozdimate.Server.Tests/
│   ├── Projects/Documents/                      # NEW: one class per action, access, races
│   └── Admin/SeedTestProjectTests.cs            # + situations
└── frontend/src/
    ├── lib/api/schema.d.ts                      # regenerated
    ├── app/router/                              # routes, fallback text of a crumb
    ├── components/layout/SectionLayout/         # + NavGroup, NavSubItem
    ├── components/ui/Badge/                     # NEW
    ├── components/ui/MarkdownView/              # rank of headings
    ├── test/documentsServer.ts                  # NEW
    └── features/projects/
        ├── api/, limits.ts, schemas.ts, sections.ts                     # + documents, - description
        ├── documents/                           # NEW: origin, time, copying
        ├── hooks/useRestoreHandleFocus.ts       # from ProjectAreasPage
        ├── hooks/useHoldSession.ts              # from WorkItemsProvider
        ├── components/                          # 6 new, ProjectSectionMenu, SaveProblem changed
        ├── pages/{ProjectDocuments,NewProjectDocument,ProjectDocument}Page.tsx   # NEW
        └── pages/ProjectLayout.tsx              # uses ProjectSectionMenu
```

The card of the seed in `features/admin` names documents instead of a description.

**Structure Decision**: the existing layered web application. Documents belong to the Projects module and the `Project` aggregate, in a
`Documents` subfolder of each layer, as `Areas`, `WorkItems` and `Estimation`.

## Library suggestions (MartinDrozdik.DDD)

A `SingleLine()` step in `TextRules` ([R-18](./research.md#r-18-library-suggestions-martindrozdikddd)). It does not block this feature.

## Complexity Tracking

| Deviation | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| 1. Documents and their contents are not loaded with every `Project` (approved 2026-12-27) | Renaming a project or saving an area would load up to 50 documents with 20 MB of text | Always loading is wasteful; a separate root would move the rules that span documents into handlers |
| 2. A 401 does not navigate to sign-in while a document has unsaved changes (approved 2026-12-27; feature 005 has the same for work items) | Leaving the page would lose up to 80 pages of typed text | Keeping drafts in browser storage needs more code and leaves project content there |
