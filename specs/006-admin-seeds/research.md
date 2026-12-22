# Research: Administration Seeds

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Read on 2026-12-22 from the code of features 002 to 005. No new package and no schema change is needed.

## R-01 Endpoint per seed

- **Decision**: each seed has its own command and its own action, starting with
  `POST /api/admin/seeds/test-project`. A new `AdminSeedsController` holds the actions.
- **Rationale**: the command and the action are a few lines each. Each seed can answer with its own type, and
  the generated client types stay exact.
- **Alternatives**: one endpoint with a seed name and a registry of seeds. It needs an interface, a registry, a
  common answer type and an "unknown seed" error, all for one seed. A list endpoint that delivers the card
  texts moves user-facing copy to the server for no gain. An action on `AdminController` works too, but that
  controller would grow with every seed.

## R-02 Building the project through the domain

- **Decision**: the seed uses the existing methods: `Project.Create`, `UpdateDescription`, `SetUpAreas`,
  `AddWorkItem`, `DescribeWorkItem`. The versions the last methods ask for come from the objects just created.
  The domain does not change.
- **Rationale**: every rule applies, so the data equals data entered by hand (FR-018). A mistake in the content
  fails the first test.
- **Cost**: each add searches the items already there. With 128 items this does not matter.
- **Alternatives**: a SQL script would bypass the domain, which the constitution forbids for administrator seeds.
  Sending the public commands one by one makes over a hundred saves and is not all or nothing.
  `RestoreWorkItems` could add a subtree at once, but using undo to create data hides the intent.

## R-03 One save

- **Decision**: build the whole project in memory, add it to the context, call `SaveChangesAsync` once.
- **Rationale**: Entity Framework Core sends large saves in several batches but wraps them in one transaction,
  which gives "all or nothing" (FR-009). `ProjectWorkItemConfiguration` already declares the parent
  relationship, so parents are inserted before their children.
- **Not used**: the retry on deadlock. The seed inserts new rows only and the administrator can try again.

## R-04 Where the content lives

- **Decision**: C# in `Drozdimate.Business/Seeds/TestProject/`. Small records describe areas and items as a
  nested tree; long texts are raw string literals. `seed-content.md` is the reviewed source; after the
  implementation the code is what counts.
- **Line breaks**: raw string literals take the line endings of the source file. The repository has no
  `.gitattributes`, so a Windows checkout can have CRLF and the Linux build LF. Every multi-line text goes
  through `ReplaceLineEndings("\n")`, which is also what a browser's text area sends. A test checks that no
  stored text contains `\r`.
- **Alternatives**: an embedded JSON or Markdown file needs a parser and its own error handling. The compiler
  checks C#.

## R-05 Repeats and lost answers

- **Decision**: no `Idempotency-Key`. The dialog blocks a second start while the request runs.
- **Rationale**: the user decided that each run creates another project, so a repeat does no harm (spec, Edge
  Cases). The key can be added later without changing the command's meaning.
- When no answer comes from the server, the client cannot know the result. Its message says so and points to the
  project list. A proxy can answer in the server's place, so the status alone does not decide: the client treats
  the result as known only when the answer carries the server's problem details.
- Aspire's proxy holds a request while the server is stopped instead of refusing it. The dialog then shows progress
  until the server is back, as the spec asks for a seed that takes unusually long.

## R-06 Access

- **Decision**: `[Authorize(Policy = Policies.Admin)]` on the controller, on top of the `user` policy of
  `ApiControllerBase`. The existing middleware checks `X-CSRF`. No configuration option (FR-012).
- **403 while the page is open**: the seed's error handler invalidates the summary query. Its refetch also
  answers 403, and `AdminPage` then shows the "no permission" page as it does today. No second mechanism.
- **401**: the API client starts the sign-in, as everywhere. Nothing is repeated afterwards.

## R-07 Frontend pieces

- **Back link**: `ProjectLayout` already has "← All projects". The Administration page is the second consumer, so
  the link moves to `components/ui/BackLink` (constitution, "Code moves to a shared folder when a second
  consumer appears"). The Administration page uses the same words.
- **Card**: the existing `Card` is the "paper". `SeedCard` composes it with the button and the dialog and
  belongs to the admin feature.
- **Dialog**: the existing `AlertDialog`, with the behaviour of `DeleteProjectAreaDialog`: no closing while
  pending, the error inside.
- **Success**: the existing toast with its action "Open project". It stays 10 seconds, as the undo message does.
  The project list is the lasting way to the project.
- **Cache**: as in `useCreateProject`: store the project under its key and invalidate the list. `projectKeys`
  is already exported by the projects feature.

## R-08 Tests

- `AccessRulesTests` gets the refused callers only (401, 403, 403). Its clean-up cannot delete a user who is a
  member of a project, so the successful call is tested in `SeedTestProjectTests`, whose `ProjectTestData`
  removes the project first.
- "Nothing remains after a failure" needs a failure after the first batch was sent. The existing
  `DeadlockInterceptor` fails the first matching command, so it gets an optional number of matching commands to
  let through. The test asserts that at least one went through, otherwise it would prove nothing.
- The 24 situations are asserted on the project read back from the database, by structure (levels, counts,
  lengths) rather than by comparing every text.
