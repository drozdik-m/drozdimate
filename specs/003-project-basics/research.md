# Research: Project Basics

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-20

Each entry records a decision, why it was taken, and what else was considered. The Technical
Context of the plan has no open unknowns left after this file.

## R-01 Package additions

**Decision**: Add four frontend packages and no server packages.

| Package | Version | Why |
| --- | --- | --- |
| `@tanstack/react-form` | ^1.33.6 | Forms library the constitution names; first forms in the app |
| `zod` | ^4.6.7 | Form schemas, passed directly as TanStack Form validators (Standard Schema) |
| `react-markdown` | ^10.1.0 | Markdown preview (developer's choice, 2026-12-20) |
| `remark-gfm` | ^4.0.1 | Tables, strikethrough, task lists and autolinks in the preview |

**Rationale**: TanStack Form and Zod are mandated by the constitution ("Forms and client
validation") and were not installed yet because feature 002 had no forms. The Markdown renderer
was chosen by the developer from three options (Principle VII).

**Alternatives considered**: `marked` + `DOMPurify`, and `markdown-it` with `html: false`. Both
produce an HTML string that must go through `dangerouslySetInnerHTML`; `react-markdown` builds
React elements and never needs it (R-10).

## R-02 Module, schema and aggregate shape

**Decision**: A new `Projects` module with one aggregate root `Project` owning a child collection
of `ProjectMember` entities. Database schema `projects` with tables `projects.Project` and
`projects.ProjectMember`.

- `ProjectMember` holds only `UserId`: a reference by id to the `User` aggregate of the `Users`
  module. The domain does not navigate to `User`.
- The membership is part of the `Project` aggregate because the "at least one member" invariant
  and "who may touch this project" are project rules, and the members are always loaded with it
  (they are few).

**Rationale**: The constitution groups code by module, then by aggregate, and requires child
collections to be owned by the root. A many-to-many join table without its own aggregate is the
smallest model that later features can extend with rights (a role column on `ProjectMember`).

**Alternatives considered**:

- A `ProjectMembership` aggregate of its own: it would split the "at least one member" rule
  across two aggregates and need a domain service for creation.
- A `Projects` collection on `User`: it couples the `Users` module to projects and loads
  memberships on every sign-in.
- EF skip navigations (implicit many-to-many): they hide the join entity that later rights need.

## R-03 Identifiers, keys and the member foreign key

**Decision**:

- `Project.Id` and `ProjectMember.Id` are `Guid.CreateVersion7()` from the domain
  (constitution).
- `UX_ProjectMember_ProjectId_UserId` makes a user a member at most once per project and serves
  the membership check of every project request.
- `IX_ProjectMember_UserId` (including `ProjectId`) serves the home page list.
- `FK_ProjectMember_Project_ProjectId` uses `ON DELETE CASCADE` (child of the root).
- `FK_ProjectMember_User_UserId` uses `NO ACTION`. A user cannot be deleted while they are a
  member. Deleting users is out of scope; when it arrives, it decides what happens to projects
  whose last member leaves.

**Rationale**: Cascading user deletion into memberships could leave a project with no members,
which the domain forbids.

**Consequence for tests**: `UserTestData` deletes users by issuer at the end of a test class. Test
classes that create projects delete their projects first (R-15).

## R-04 Value objects and limits

**Decision**:

| Value object | Rule | Error codes |
| --- | --- | --- |
| `ProjectName` | Trimmed; 1 to 100 characters after trimming | `ProjectNameEmpty`, `ProjectNameTooLong` |
| `ProjectDescription` | Stored exactly as given; 0 to 50,000 characters; `null` becomes empty | `ProjectDescriptionTooLong` |

- "Characters" means UTF-16 code units: .NET `string.Length`, JavaScript `string.length`,
  `NVARCHAR(n)` and `DATALENGTH(x) / 2` all count the same way. An emoji counts as 2 everywhere,
  so the server, the database check and the client counter always agree.
- `ProjectName.ValueMaxLength = 100` and `ProjectDescription.ValueMaxLength = 50_000` are the
  single source. `ProjectLimits` in Business.Api, the EF configuration and the SQL columns use the
  same numbers. The frontend copies them into `features/projects/limits.ts`. A frontend test
  checks them against the `maxLength` values in the generated OpenAPI schema if the document
  carries them; otherwise a comment points to `ProjectLimits`.
- The description column is `NVARCHAR(MAX)` (more than 4,000 characters), checked by
  `CK_Project_Description` `DATALENGTH([Description]) <= 100000`.
- Line endings are stored as sent. Browsers normalise text area values to `\n`, so descriptions
  written in the app contain `\n` only.

**Rationale**: Counting the same unit on every layer avoids a text that the client allows and the
server rejects.

**Alternatives considered**: Counting grapheme clusters (what a person sees as one character).
Rejected: neither SQL Server nor FluentValidation counts them, so the three layers would disagree.

## R-05 Optimistic concurrency and the "project changed" answer

**Decision**:

- `Project.ConcurrencyToken` (a `Guid`) is regenerated on every mutation and mapped with
  `IsConcurrencyToken()`. The API exposes it as `version` on `ProjectModel`.
- Rename and description requests carry the `version` the client loaded. The domain methods
  `Rename(name, expectedVersion)` and `UpdateDescription(description, expectedVersion)` throw a
  `BusinessConflictException` with code `ProjectChanged` when it differs. The check is a
  domain rule, so it is unit tested.
- The race between that check and `SaveChangesAsync` is closed by EF: a
  `DbUpdateConcurrencyException` is caught in the handler and rethrown as the same `ProjectChanged`
  error.
- The answer is **409** with code `ProjectChanged`, produced by MartinDrozdik.DDD.Web's
  `BusinessConflictExceptionHandler` (0.16.1). The client recognises the code, not the status.
  The library would answer a bare `DbUpdateConcurrencyException` with 409 too, but under the
  generic `Conflict` code, so the handler still rethrows it as `ProjectChanged`.
- PUT responses return the updated `ProjectModel`, so the client holds the new `version` at once.
- Delete takes no version: after a two-step confirmation the user means to delete the project
  whatever its current content.

**One token for two forms**: the name (Settings) and the description (Description) share one
token. A user cannot have both dirty at once, because leaving a section with unsaved changes asks
first (FR-034). Each form takes the token from the cached project when it initialises and after
each successful save, so a user's own rename never makes their next description save conflict.

**Rationale**: The developer prefers the library's error primitives to app-side handlers
(memory: prefer library over app extensions). MartinDrozdik.DDD 0.15.0 had no conflict
exception, so the answer was 400 until the library shipped one in 0.16.1.

**Library suggestion** (shipped in 0.16.1): a `BusinessConflictException` that
`UseAppMiddlewares()` maps to 409, and a mapping of `DbUpdateConcurrencyException` to it.
`ProjectChanged` moved to 409 and the client keeps matching on the code.

**Alternatives considered**: `If-Match` / `ETag` headers (standard HTTP, but the generated
`openapi-fetch` types do not cover headers well and the library has no precondition support);
last write wins (forbidden by the spec, FR-033); per-field tokens (needless with FR-034).

## R-06 Membership as access control, and "not found" for outsiders

**Decision**: Every project query and command takes the current user's id from the session
(`drozdimate:user_id` claim). Handlers load the project with
`Where(p => p.Id == id && p.Members.Any(m => m.UserId == userId))` and throw
`BusinessNotFoundException` when nothing matches. Unknown project and "not a member" are the same
404.

- `ApiControllerBase` gets one protected member, `CurrentUserId`, that reads the claim and throws
  `BusinessNotFoundException` when the session carries none (the same rule `AuthController` already
  applies to `/api/auth/me`).
- The domain also exposes `Project.IsMember(userId)`; handlers use the query filter, and unit
  tests cover the method that later rights will build on.

**Rationale**: FR-005 requires outsiders to see "not found". Filtering in the query keeps it one
round trip and makes it impossible to load a project without the check.

**Alternatives considered**: An authorization handler with a resource policy (`IAuthorizationService`
per request). It moves a business rule into the web layer and needs a second load; it may be
worth it when per-member rights arrive.

## R-07 Use cases and endpoints

**Decision**: Four commands and two queries, one controller.

| Use case | Mediator request | Endpoint |
| --- | --- | --- |
| List my projects | `GetProjectListQuery(UserId)` | `GET /api/projects` |
| Create | `CreateProjectCommand(UserId, CreateProjectRequest)` → `ProjectModel` | `POST /api/projects` (201) |
| Read one | `GetProjectQuery(Id, UserId)` | `GET /api/projects/{id}` |
| Rename | `RenameProjectCommand(Id, UserId, RenameProjectRequest)` | `PUT /api/projects/{id}/name` |
| Edit description | `UpdateProjectDescriptionCommand(Id, UserId, UpdateProjectDescriptionRequest)` | `PUT /api/projects/{id}/description` |
| Delete | `DeleteProjectCommand(Id, UserId)` | `DELETE /api/projects/{id}` (204) |

- Create, rename and description commands return the `ProjectModel`, mapped from the aggregate
  they just saved, and the action returns it. The action makes one mediator call and holds no
  logic ([R-19](#r-19-deviations-found-during-implementation)).
- `POST` answers **201 Created** with a `Location` header and the model, so it returns
  `ActionResult<ProjectModel>`. The constitution allows `ActionResult<T>` when an action needs a
  result kind beyond the plain model; a 201 with a `Location` header is that case.
- Rename and description are separate endpoints because they are separate forms with separate
  saves. A `PATCH` with optional fields would need "absent vs empty" handling for the description.

Full contract: [contracts/http-api.md](./contracts/http-api.md).

## R-08 Listing order

**Decision**: `ORDER BY Name, Id`. The column uses the database default collation
`Czech_100_CI_AS_KS_SC_UTF8`, which is case-insensitive, so the order ignores letter case
(FR-009) and follows Czech alphabet rules (`ch` after `h`). `Id` breaks ties between equal names
so the order is stable. The client keeps the server order.

**Alternatives considered**: Sorting in the browser with `Intl.Collator`. That would give two
sources of order; the server order is enough.

## R-09 Section routes and the section menu

**Decision**:

- Routes under the existing `_authenticated` layout:
  - `/projects/$projectId`: project layout route. Its loader calls
    `ensureQueryData(projectQuery(id))`. A 404 throws `notFound()`, which renders the existing
    "page not found" page (FR-005, spec edge case "unknown project address"). A malformed id is
    caught in `params.parse` and also becomes `notFound()`.
  - `/projects/$projectId/` (index) redirects to `description`.
  - `/projects/$projectId/description` and `/projects/$projectId/settings`.
  - `/projects/$projectId/$` (splat) redirects to `description` (unknown section, FR-018).
- The section menu is a `<nav aria-label="Project sections">` with a list of links, the current
  one carrying `aria-current="page"`. It is not an ARIA `tablist`: each item is a separate address
  (bookmark, back and forward, FR-018), which is navigation, not tabs.
- Layout (`SectionLayout` in `components/layout`):
  - mobile first: the menu is a horizontal row above the content, `overflow-x: auto` inside
    itself, with a visible focus ring. It opens with the current section in sight
    (feature 015; `scroll-snap` pulled the row away from it and is gone);
  - from the `md` breakpoint (48rem) up: a two-column grid, the menu a vertical list on the left
    (`minmax(12rem, 16rem)`) and the content in `1fr`;
  - the current item is marked by a heavier border and background **and** weight, so it does not
    rely on colour alone.
- The component is router-agnostic: items take a `render` element (the TanStack `Link`), as
  `ButtonLink` already does.

**Alternatives considered**: Base UI `Tabs` with URL sync (wrong semantics for addresses); a
container query instead of a media query (the menu sits in the page grid, whose width follows
the viewport, so a media query through the breakpoint mixin is simpler and matches the
constitution).

## R-10 Markdown preview, safely

**Decision**:

- `MarkdownView` in `components/ui` renders `react-markdown` with `remark-gfm`.
- Raw HTML stays escaped: no `rehype-raw`. `skipHtml` is set, so HTML in the source is dropped
  rather than shown as text, which is the cleaner of the two options FR-025a allows.
- `react-markdown`'s default `urlTransform` already removes `javascript:` and other unsafe
  protocols. Links render through a custom `a` component with `target="_blank"` and
  `rel="noopener noreferrer"` (FR-025a, US2 scenario 13).
- Images: rendered as links with their alt text instead of `<img>`. An image in a description
  would fetch from another site on preview (spec US2 scenario 12: "causes no request to another
  site").
- The component is loaded with `React.lazy` when the user first opens Preview, so the Markdown
  libraries stay out of the main bundle. While it loads, `LoadingState` shows.
- Typography uses design-system tokens through `MarkdownView.module.scss` (headings, lists,
  quotes, code, tables with a horizontal scroll container on small screens).

**Rationale**: React elements cannot execute markup, so no sanitiser is needed. Lazy loading keeps
the home page light.

## R-11 Write / Preview switch

**Decision**: Base UI `Tabs` wrapped as `Tabs` in `components/ui`, with two panels: Write (the text
area) and Preview (`MarkdownView`). These are real tabs (same address, switching views of one
thing), so the ARIA tab pattern fits. The text area stays mounted while Preview shows
(`keepMounted`), so the browser keeps its scroll position and undo history.

**Alternatives considered**: A toggle button group (no tab semantics for the panels); routing
Write and Preview as addresses (preview state is not worth a bookmark).

## R-12 Forms: TanStack Form, Zod and server errors

**Decision**:

- `src/lib/forms` gets the app's single `useAppForm`, built with `createFormHook`, binding
  `TextField`, the new `TextAreaField` and a `SubmitButton` (disabled and showing progress while
  submitting, FR-035).
- Each form has a Zod schema in `features/projects/schemas.ts`; limits come from
  `features/projects/limits.ts` (R-04). The name schema trims before checking, as the domain does.
- Submission runs the mutation in the form's `onSubmit`. A problem-details answer becomes field
  errors: `ApiError` gains an `errors` map read from the problem details `errors` object
  (`{ "Data.Name": ["..."] }`), and `toFieldErrors` in `lib/forms` matches the last path segment to
  a field name, case-insensitively. Unknown keys and the top-level `code` become a form-level
  message. `ProjectChanged` is handled by the feature (R-13), not as a field error.
- "Nothing to save" (FR-024): the save button is disabled while `form.state.isDefaultValue` is
  true. After each successful save the form resets its default values to the saved ones.

**Rationale**: The constitution fixes TanStack Form, Zod and one `useAppForm` hook. This feature
creates them because it has the first forms.

## R-13 Unsaved changes, conflicts and deleted projects in the UI

**Decision**:

- `useUnsavedChangesGuard(isDirty)` in `features/projects/hooks` wraps TanStack Router's
  `useBlocker({ shouldBlockFn, withResolver: true, enableBeforeUnload })`. In-app navigation
  (section switch, home link, back and forward) opens a confirmation dialog with "Stay" and "Leave
  without saving". Closing or reloading the tab uses the browser's own prompt, the only option
  browsers allow.
- The forced sign-in after a 401 is a full-page navigation started by the API client. It bypasses
  the blocker on purpose (spec edge case "session expired while typing").
- `ProjectChanged`: the form shows an inline error "Someone changed this project since you opened
  it" with "Load latest version". The typed text stays until the user chooses that action, which
  asks for confirmation and then resets the form to the fresh server value and version.
- A 404 while saving (project deleted, or membership removed) shows "This project no longer
  exists" with a link home, and removes the project from the cached list.
- Background refetches never reset a form. `projectQuery` refetches on window focus (`staleTime`
  0), so the forms read the project data once when they mount and again only after their own
  successful save. A newer version from another member stays in the cache, and the user's next
  save reports `ProjectChanged` instead of losing their text.

## R-14 Two-step deletion dialog

**Decision**: One Base UI `AlertDialog` with two steps held in local state, as the feature
component `DeleteProjectDialog`. A generic `AlertDialog` in `components/ui` provides the styled
parts (popup, title, description, actions).

`DeleteProjectDialog` is presentational (`projectName`, `open`, `onOpenChange`, `onConfirm`,
`pending`, `error`). It gets Storybook stories and goes through the C2 review with the shared
components, because spec FR-040 names the two-step confirmation. `DeleteProjectArea` connects it
to the delete mutation later.

- Step 1: title "Delete <name>?", text "This permanently deletes the project for every member. It
  cannot be undone.", buttons "Cancel" and "Continue" (danger).
- Step 2: a text field "Type the project name to confirm", and "Delete project" (danger), enabled
  only when the typed text equals the name exactly (ordinal, no trimming, spec edge case).
- Escape, the close button and "Cancel" close the dialog at either step and reset it to step 1
  (FR-030). Focus moves to the step's first control when a step opens.
- While the request runs, the button shows progress and the dialog cannot be dismissed. Success
  navigates home and shows the "Project deleted" toast (FR-032). Failure shows an inline error in
  the dialog and keeps it open (US4 scenario 7).

**Alternatives considered**: Two separate dialogs (focus jumps and a flash between them);
typing the name only (one step; the spec asks for two).

## R-15 Tests

**Decision**:

- **Domain** (`Drozdimate.Domain.Tests/Projects`): `ProjectNameTests`, `ProjectDescriptionTests`
  (accepted, rejected, trimming or exact storage, equality), `ProjectTests` (create with creator
  as member, rename, description update, stale version rejected for both, `AddMember` adds and
  rejects a duplicate, `IsMember`, token regenerated on every mutation).
- **Server** (`Drozdimate.Server.Tests/Projects`), one class per endpoint plus access, following
  the matrix in [contracts/http-api.md](./contracts/http-api.md#test-matrix).
  - `ProjectTestData` creates users through `UserTestData.SignInAsync` and projects through the
    mediator. It adds extra members through the domain's `AddMember` and saves them directly
    through `AppDomainContext`, since no endpoint adds members (FR-007). It deletes its projects
    before `UserTestData` deletes its users (R-03).
  - Sessions use `ServerAppBuilder.WithSession([AppRoles.User], userId)` so the session carries
    the record id.
  - `ProjectsAccessTests`: a theory over every action (method and path) with no session (401)
    and with a session without `user` (403), in the pattern of `AccessRulesTests`. A request
    without `X-CSRF` is rejected ([R-19](#r-19-deviations-found-during-implementation)).
- **Frontend** (Vitest + RTL + MSW): `features/projects/projects.test.tsx` and component tests for
  the new `components/ui` parts, as listed in [contracts/frontend.md](./contracts/frontend.md#test-obligations).
- **Storybook**: stories for every new reusable component, both `SectionLayout` layouts through
  viewport parameters, and the a11y addon on all of them.

## R-16 Home page change

**Decision**: `HomePage` becomes the projects home: heading "Projects", a "New project" button,
and the project list with loading, error and empty states. The greeting and the roles list from
feature 002 go; the person's name and "Sign out" stay in the `AppShell` header, and the
"Administration" link stays for admins (FR-013).

- `features/home` imports `ProjectList` and `CreateProjectDialog` from `features/projects`
  through its `index.ts`.
- The feature-002 frontend tests that assert the greeting and the roles list are updated to the
  new content. The admin-link visibility test keeps its meaning.

## R-17 Toasts

**Decision**: A `Toast` component set in `components/ui` on Base UI Toast (constitution: "a toast
(Base UI Toast) for background or global actions"). `ToastProvider` and the viewport are added to
`src/app/providers.tsx`; features call `useToast()`. Used for "Description saved", "Name saved"
and "Project deleted". Toasts are announced politely to screen readers and respect
`prefers-reduced-motion`. Every toast uses Base UI's `low` priority: `high` copies the text into a
second live region and hides the toast from assistive technology, which axe reports.

## R-18 No server-side Markdown processing (Markdig)

**Decision**: The server does not parse, validate or sanitise descriptions in this feature
(developer's choice, 2026-12-20). The only description rules are the length limit and exact
storage.

**Rationale**:

- Every string is valid Markdown, so a parser has nothing to reject unless the app invents rules
  (for example "no raw HTML"), and such rules would reject harmless text.
- Sanitising the stored source would break FR-003 ("stored exactly as entered") and the
  round-trip tests.
- The safety boundary is the renderer. The only renderer is the browser preview, and it drops HTML
  and unsafe links (R-10).

**When to revisit**: the first feature that renders a description outside the browser preview
(e-mail, PDF export, plain-text search, another API consumer). Then follow the constitution's
`FaqAnswer` pattern: a multi-value value object holding the Markdown and HTML rendered on save by
Markdig with `DisableHtml()` and a safe link policy, stored in a `DescriptionHtml` column. Markdig's
`ToPlainText` can feed search.

**Alternatives considered**: Markdig validation that rejects raw HTML and `javascript:` links
(gives users errors for text the preview already handles safely); Markdig rendering plus a stored
HTML column now (no consumer yet, and two renderers whose output would differ).

## R-19 Deviations found during implementation

Recorded on 2026-12-20, while implementing tasks.md.

- **Request validators check shape only.** A FluentValidation failure in MartinDrozdik.DDD 0.15
  answers with the code `InvalidObject`, whatever rule failed. The API promises
  `ProjectNameEmpty`, `ProjectNameTooLong` and `ProjectDescriptionTooLong`, so the validators check
  only that values are present and the version is not empty; the domain checks the rules and
  throws with the specific code (data-model.md "Business.Api contracts").
- **Commands return `ProjectModel`.** Create, rename and description commands map the aggregate
  they saved, instead of the action sending `GetProjectQuery` afterwards. It saves a round trip
  and the model carries the version the save produced. T038 and T056 describe the earlier plan.
- **`ProjectsAccessTests` is a method-and-path theory**, not `EndpointSmokeTester`: the tester
  checks that an endpoint answers, while these tests assert exactly 401 and 403 (T044).
- **A save conflict is thrown from one place.** `Project.ChangedException()` builds the
  `ProjectChanged` error; both the version check in the domain and a `DbUpdateConcurrencyException`
  on save (a write between load and save) use it.
- **The deleted project leaves the cache after the page does.** `useDeleteProject` returns a
  `forget` step that the danger area calls after navigating home. Dropping the cached project
  while its page still shows makes the page fetch the deleted project again. The navigation
  passes `ignoreBlocker`, so a confirmed delete does not ask about an edited name.
- **"All projects" link.** The project page starts with a link back to the list. The app shell has
  no link home, and the spec has people return to the list after visiting a project.
