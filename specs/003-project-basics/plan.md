# Implementation Plan: Project Basics

**Branch**: `003-project-basics` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-project-basics/spec.md`

## Summary

Add projects: a name, a Markdown description and a many-to-many set of member users. Signed-in
users see their projects on the home page, create one by name, open its detail page with a
responsive section menu (Description, Settings), write the description with a Write / Preview
switch, rename it, and delete it through a two-step confirmation.

- **Domain**: a `Project` aggregate in a new `Projects` module.
  - It owns `ProjectMember` children (user ids) and the `ProjectName` and `ProjectDescription`
    value objects.
  - A concurrency token detects conflicting saves; the stale-version check is a domain rule.
- **Database**: schema `projects` with `Project` and `ProjectMember`, published by the developer
  (checkpoint C1).
- **Server**: `ProjectsController` under `/api/projects`, with 4 commands and 2 queries.
  - Membership filters every query, so outsiders get 404.
  - Conflicts answer 409 `ProjectChanged` through the library's `BusinessConflictExceptionHandler`
    (MartinDrozdik.DDD 0.16.1).
- **Frontend**:
  - The first forms in the app: TanStack Form, Zod and `useAppForm`.
  - New UI components: `AlertDialog`, `TextAreaField`, `Tabs`, `MarkdownView` (react-markdown,
    lazy), `Toast`, `EmptyState` and the `SectionLayout` menu (left column on desktop, top row
    on mobile).
  - Components are reviewed in Storybook (checkpoint C2), then the projects pages are built on
    TanStack Router.
  - An unsaved-changes guard protects both forms.

## Technical Context

**Language/Version**: C# on .NET 11 (`net11.0`); TypeScript ~5.9 strict, React 19.2.

**Primary Dependencies**:

- Server: unchanged. ASP.NET Core 11, MartinDrozdik.DDD / .Web / .Options / .Testing 0.15.0, EF
  Core 11 on SQL Server.
- Frontend, existing: TanStack Router 1.171, TanStack Query 5.108, Base UI 1.10 (`AlertDialog`,
  `Tabs`, `Toast`, `Field`), `openapi-fetch`, `lucide-react`.
- Frontend, new ([R-01](./research.md#r-01-package-additions)): `@tanstack/react-form` ^1.33.6,
  `zod` ^4.6.7, `react-markdown` ^10.1.0, `remark-gfm` ^4.0.1.

**Storage**: SQL Server via `db/DrozdimateDb`. New schema `projects`, tables `projects.Project`
(description `NVARCHAR(MAX)`) and `projects.ProjectMember` with foreign keys to `projects.Project`
(cascade) and `users.User` (no cascade). Details are in [data-model.md](./data-model.md).

**Testing**:

- xUnit v3: `Drozdimate.Domain.Tests/Projects` (unit) and `Drozdimate.Server.Tests/Projects`
  (integration against the Tests database, simulated sessions).
- Vitest (unit with RTL and MSW; Storybook project with a11y).
- Manual width, keyboard, screen-reader and contrast check ([quickstart §4](./quickstart.md#4-manual-check)).

**Target Platform**: Kestrel server (local through Aspire, VPS); evergreen browsers at 360 to
1,920 points wide.

**Project Type**: Web application (ASP.NET Core BFF + React SPA), orchestrated by Aspire.

**Performance Goals**:

- Home list: one query (join through `IX_ProjectMember_UserId`, project to `{ Id, Name }`).
- Detail: one primary-key read with the members.
- Save: one read and one update.
- The Markdown libraries load only when Preview first opens, so they stay out of the main bundle.
- Typing in a 50,000-character text area stays responsive, because the counter reads
  `value.length` and nothing re-parses the text while the user types in Write.

**Constraints**:

- Outsiders cannot learn that a project exists (FR-005).
- Saves never overwrite another member's change silently (FR-033).
- Description text is stored byte for byte.
- No `dangerouslySetInnerHTML`.
- No `px` in styles; WCAG 2.2 AA.
- Agents never publish the database (Principle III).

**Scale/Scope**:

- 1 aggregate (1 child entity, 2 value objects), 2 tables, 4 commands + 2 queries, 6 endpoints.
- 6 new UI components and 1 layout component (about 30 stories), 6 feature components.
- 4 routes and a redirect for unknown sections.
- Tens of projects per user, a few members per project.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | `Project` with private constructor, `Create`, `Rename`, `UpdateDescription`, `AddMember`; `ProjectName`, `ProjectDescription` value objects; the version check is a domain rule ([data-model](./data-model.md#domain)) |
| Every write a command, every read a query; separate API contracts (II) | Pass | `Create/Rename/UpdateProjectDescription/DeleteProjectCommand`, `GetProjectListQuery`, `GetProjectQuery`; contracts in `Business.Api/Projects` ([R-07](./research.md#r-07-use-cases-and-endpoints)) |
| Schema in SQL project + user publish checkpoint (III) | Pass | `Security/Schemas.sql`, `projects/Project.sql`, `projects/ProjectMember.sql`; checkpoint C1 asks with the exact wording; no EF migrations |
| Unit tests for domain; integration tests per endpoint with success, edge, failure and auth (IV) | Pass | [R-15](./research.md#r-15-tests), [test matrix](./contracts/http-api.md#test-matrix), FR-037 to FR-041 |
| Endpoints are API controller actions, not minimal APIs | Pass | `ProjectsController : ApiControllerBase` |
| Named policy or explicit `[AllowAnonymous]`; no provider-specific auth; roles in realm | Pass | Inherits `Policies.AppUser` from `ApiControllerBase`; no anonymous action; no new roles |
| Controller rules: model return types, `EndpointName`/`Summary`/`ProducesResponseType`, `Tags` | Pass | [contracts/http-api.md](./contracts/http-api.md). `POST` returns `ActionResult<ProjectModel>` for its 201 + `Location`, which is a distinct result kind ([R-07](./research.md#r-07-use-cases-and-endpoints)) |
| Error handling through MartinDrozdik.DDD.Web, problem details with codes | Pass | `BusinessNotFoundException` (404), `BusinessRuleValidationException` (400 with code), no app-side exception handler ([R-05](./research.md#r-05-optimistic-concurrency-and-the-project-changed-answer)) |
| UI components listed, Storybook, review checkpoint before pages (V) | Pass | [contracts/frontend.md](./contracts/frontend.md#components); checkpoint C2 |
| Relative units only, no `px` | Pass | New SCSS uses tokens, mixins and the `up(md)` breakpoint mixin; Stylelint enforces it |
| Generated API types, TanStack Query, no `any`, no business rules in components (VI) | Pass | `npm run generate:api`; query hooks in `features/projects/api`; Zod schemas only mirror limits for feedback |
| Forms: TanStack Form + Zod, one `useAppForm`, server errors on fields, submit disabled while pending | Pass | `src/lib/forms` created by this feature ([R-12](./research.md#r-12-forms-tanstack-form-zod-and-server-errors)) |
| Error handling and feedback: loading, error and empty states; toasts; confirmation for destructive actions | Pass | `ProjectList` states, Base UI Toast ([R-17](./research.md#r-17-toasts)), two-step delete ([R-14](./research.md#r-14-two-step-deletion-dialog)) |
| Accessibility and responsive design | Pass | `nav` + `aria-current`, real tabs for Write / Preview, focus-managed dialogs, mobile-first menu ([R-09](./research.md#r-09-section-routes-and-the-section-menu)); manual check at three widths |
| Open decisions asked, not assumed (VII) | Pass | Spec clarifications (4, answered); Markdown library and "no Markdig yet" chosen by the developer; the plan decisions below confirmed on 2026-12-20 |
| English, objective comments (VIII) | Pass | All artifacts English |

**Gate result**: pass, before research and after design. Re-checked after `/speckit-analyze`
(2026-12-20): pass. The two-step delete dialog now goes through the Storybook review (V), and
every plan decision is confirmed (VII). No deviations, so Complexity Tracking is empty.

## Decisions for the developer

These follow from the spec, the constitution or the developer's stated preferences. The developer
confirmed all of them on 2026-12-20 (Principle VII); item 5 is also recorded as FR-013 in the spec.

1. **Conflicts answer 409 `ProjectChanged`.** Planned as 400 because MartinDrozdik.DDD 0.15.0 had
   no conflict exception; moved to 409 with the library's `BusinessConflictException` in 0.16.1
   ([R-05](./research.md#r-05-optimistic-concurrency-and-the-project-changed-answer)).
2. **`AddMember` exists in the domain without an endpoint.** Tests need shared projects, and the
   member-management feature will call it ([data-model](./data-model.md#project-aggregate-root-iaggregaterootguid)).
3. **Users who are project members cannot be deleted** (no cascade from `users.User`), so a
   project never loses its last member ([R-03](./research.md#r-03-identifiers-keys-and-the-member-foreign-key)).
4. **Preview drops raw HTML and shows images as links**, so a description cannot run script or
   load from another site ([R-10](./research.md#r-10-markdown-preview-safely)).
5. **The home page loses the greeting and roles list** from feature 002; the name, sign-out and
   admin link stay ([R-16](./research.md#r-16-home-page-change)).
6. **Toasts arrive with this feature** (Base UI Toast in `providers.tsx`).
7. **No server-side Markdown processing (Markdig) yet.** Descriptions are stored as entered and
   rendered only by the browser preview. Markdig, with a stored HTML column, comes with the first
   feature that renders descriptions on the server
   ([R-18](./research.md#r-18-no-server-side-markdown-processing-markdig)).

## Library suggestions (MartinDrozdik.DDD)

No library change is made for this feature. These are candidates for a future release:

- ~~A conflict exception mapped to 409~~: shipped in 0.16.1 as `BusinessConflictException`;
  `ProjectChanged` now answers 409.
- ~~A `BuildConflictException()` on `ErrorBuilder`~~: shipped in 0.16.2; `Project.ChangedException()`
  uses it.
- Optionally, a `CurrentUserId`-style accessor for the "user id from claims" pattern. Drozdimate
  keeps it as one protected member on `ApiControllerBase` for now.

## Checkpoints

- **C1 (after the SQL project change)**: ask with `AskUserQuestion`: *"Could you please publish
  the Local + Tests database?"* with options **"I did it"** and **"Not now"**. On "Not now",
  continue with domain and code work, do not run tests that need the new tables, and state in
  every later summary that the database is not published.
- **C2 (after the new components and stories)**: ask the developer to review `AlertDialog`,
  `TextAreaField`, `Tabs`, `MarkdownView`, `Toast`, `EmptyState`, `SectionLayout` and the
  two-step `DeleteProjectDialog` in Storybook (desktop and mobile viewports) and approve them before the project pages use them.

## Project Structure

### Documentation (this feature)

```text
specs/003-project-basics/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R-01 to R-18
├── data-model.md        # Phase 1: aggregate, tables, EF mapping, contracts
├── quickstart.md        # Phase 1: run, validation scenarios, manual check, gates
├── contracts/
│   ├── http-api.md      # endpoints, statuses, error body, test matrix
│   └── frontend.md      # routes, components, API hooks, behaviour, test obligations
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
db/DrozdimateDb/
├── Security/Schemas.sql                         # + CREATE SCHEMA [projects]
└── projects/
    ├── Project.sql                              # CK_Project_Name, CK_Project_Description
    └── ProjectMember.sql                        # FKs, UX_ProjectMember_ProjectId_UserId, IX_ProjectMember_UserId

src/
├── Drozdimate.Domain/Projects/
│   ├── Project.cs
│   ├── ProjectMember.cs
│   ├── ProjectName.cs
│   └── ProjectDescription.cs
├── Drozdimate.Domain.Tests/Projects/
│   └── {ProjectTests,ProjectNameTests,ProjectDescriptionTests}.cs
├── Drozdimate.Infrastructure/
│   ├── AppDomainContext.cs                      # + DbSet<Project> Projects
│   ├── Configurations/Projects/{ProjectConfiguration,ProjectMemberConfiguration}.cs
│   └── Conversions/Projects/{ProjectNameConversion,ProjectDescriptionConversion}.cs
├── Drozdimate.Business.Api/Projects/
│   ├── ProjectLimits.cs, ProjectErrorCodes.cs
│   ├── CreateProjectRequest.cs, RenameProjectRequest.cs, UpdateProjectDescriptionRequest.cs   # + validators
│   └── ProjectModel.cs, ProjectListModel.cs
├── Drozdimate.Business/
│   ├── ServiceExtensions.cs                     # + register the Projects commands and queries
│   └── Projects/
│       ├── CreateProjectCommand.cs, RenameProjectCommand.cs
│       ├── UpdateProjectDescriptionCommand.cs, DeleteProjectCommand.cs
│       └── GetProjectListQuery.cs, GetProjectQuery.cs
├── Drozdimate.Server/
│   ├── Authentication/ApiControllerBase.cs      # + protected CurrentUserId
│   ├── Projects/ProjectsController.cs
│   └── openapi/Drozdimate.Server.json           # regenerated at build
├── Drozdimate.Server.Tests/Projects/
│   ├── ProjectTestData.cs
│   ├── {ProjectList,CreateProject,GetProject,RenameProject,UpdateProjectDescription,DeleteProject}Tests.cs
│   └── ProjectsAccessTests.cs
└── frontend/
    ├── package.json                             # + @tanstack/react-form, zod, react-markdown, remark-gfm
    └── src/
        ├── app/
        │   ├── providers.tsx                    # + ToastProvider
        │   └── router/routes.tsx                # + project routes
        ├── lib/
        │   ├── api/errors.ts                    # + ApiError.errors
        │   ├── api/schema.d.ts                  # regenerated
        │   └── forms/                           # NEW: useAppForm, SubmitButton, toFieldErrors
        ├── components/
        │   ├── ui/{AlertDialog,Tabs,MarkdownView,Toast,EmptyState}/   # NEW, with stories and tests
        │   ├── ui/Field/{TextArea,TextAreaField}.tsx                  # NEW, with stories and tests
        │   └── layout/SectionLayout/                                  # NEW, with stories and tests
        └── features/
            ├── home/pages/HomePage.tsx          # project list replaces the greeting
            └── projects/                        # NEW
                ├── api/                         # keys, queries, mutations, isProjectChanged
                ├── components/                  # ProjectList, CreateProjectDialog, ProjectDescriptionForm,
                │                                # RenameProjectForm, DeleteProjectArea/Dialog, UnsavedChangesDialog
                ├── hooks/useUnsavedChangesGuard.ts
                ├── pages/                       # ProjectLayout, ProjectDescriptionPage, ProjectSettingsPage
                ├── limits.ts, schemas.ts
                ├── projects.test.tsx
                └── index.ts
```

**Structure Decision**: The existing layered web application (constitution "Server projects" and
"Frontend structure"). This feature adds a `Projects` folder to each server layer, a `projects`
schema to the SQL project, and a `features/projects` slice plus shared UI components to the
frontend. No new projects or packages on the server.

## Complexity Tracking

No constitution violations to justify.
