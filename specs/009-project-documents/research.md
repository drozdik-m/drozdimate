# Research: Project Documents

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Each item records a decision, why it was taken, and what else was considered. The developer took the items marked *decided by
the developer* on 2026-12-27 ([plan, Decisions](./plan.md#decisions)).

## R-01 Packages

**Decision**: no new packages. EF Core, dnd-kit (`SortableList`), `react-markdown`, Base UI `Collapsible` and TanStack Form are
installed. The clipboard is a browser API.

## R-02 Documents belong to the project, contents have a table of their own

**Decision** (*decided by the developer*): `Project` owns `ProjectDocument` children in `projects.ProjectDocument`. The text is a child
of the document, `ProjectDocumentContent`, in `projects.ProjectDocumentContent` (1:1).

- Unique names, the limit of 50 and the order span documents, so `Project` checks them (Principle I), as it does for areas.
- 50 contents of 200,000 characters are 20 MB in memory. The list, the menu, marking, moving, deleting and every other project
  request never read a content. Adding writes one, saving reads and writes one, only copying the context reads all.

**Alternatives considered**: one table (either loads all contents, or two EF entities share a table and its version column); an
aggregate per document (the rules that span documents would leave the domain).

## R-03 Documents that are not loaded are `null`

**Decision**: `Project.Documents` and `ProjectDocument.Content` are `null` when they were not loaded, like `Project.WorkBreakdown`. Methods
that need them throw `InvalidOperationException`. A list that only looks empty would pass the limit and the name check.

The backing field is `List<ProjectDocument>?`. `Project.Create` sets an empty list; EF Core leaves the field alone unless the query
includes it. Checked on 2026-12-27 with EF Core 11.0.1 on SQLite:

| Case | Result |
|------|--------|
| Project loaded without `Include` | `Documents` is `null`; saving a rename keeps the stored documents |
| `Include`, project without documents, split and single query, tracked or not | Empty list, not `null` |
| `Include` of documents only | Every `Content` is `null`, the SQL does not mention the content table |
| `Entry(document).Reference(e => e.Content).LoadAsync()` | Loads this one content; saving updates one row |
| Removing a document whose content is not loaded | One `DELETE`; the database cascade removes the content |

The first infrastructure task repeats these cases against SQL Server.

**Alternative considered**: an entity such as `WorkBreakdown` that owns the collection. It needs a third table for one version column.

## R-04 Versions and races

| Version | Changes with | Protects |
|---------|--------------|----------|
| `Project.DocumentsConcurrencyToken` | Add, delete, move | Moves based on an old list; the limit and the order against two changes at once |
| `ProjectDocument.ConcurrencyToken` | Saving the texts | Saves and deletes based on an old text (FR-015, FR-016) |

EF Core compares the versions of every row it writes, so changes also collide that do not concern each other, such as a mark and a
save of one document. Every document change therefore starts over on fresh data when it lost a race, at most three times, as work
items do (feature 008, R-04). The domain then decides whether it is a real conflict:

- **Mark or move during a save of the texts**: both are stored. EF Core updates only changed columns, so neither undoes the other.
- **Two documents get the same name at once**: the unique index refuses the second. A violation of this index counts as a lost
  race, and the next attempt answers "name taken" from the domain.
- **Save of a document that was just deleted**: the next attempt answers 404.
- After three attempts: 409 `ProjectDocumentsBusy`. If the last attempt still violated the index of names, the answer is
  `ProjectDocumentNameTaken` instead. The database takes a few names for equal that the domain does not, such as "Strasse" and "Straße"
  (checked on 2026-12-27 with the collation of the database; different emojis are different in both). "Busy" would never go away.

`ProjectLoading` has this loop twice already. The third use moves it into one private method for all three.

**Accepted limit**: adding, deleting and moving write the project's row. A rename of the project saved in the same milliseconds can
answer 409 `ProjectChanged`, as it can next to an area change.

## R-05 Adding once, although the answer was lost

**Decision**: adding takes an `Idempotency-Key` like work items (feature 005, R-07). The browser repeats it through
`repeatUntilAnswered`.

- The stored answer is the list row without the content, so no text is stored twice.
- The form keeps its key while the texts stay the same. Changed texts are another request and get a new key; the old one would answer
  `IdempotencyKeyReused`.
- The other changes need no key. Marking twice sets the same value, moving twice is caught by the list version, deleting twice answers
  404, which the browser treats as done.

**Accepted limit**: the add was stored, three answers in a row were lost, and the member changes the texts before trying again. The name is
then taken. The message says so, and the refreshed menu shows the stored document.

## R-06 The context is composed in the domain

**Decision** (*decided by the developer*): `Project.ComposeContext()` returns a `ProjectContext` with the text, the number of documents and the
number of outdated ones. `GET /api/projects/{projectId}/documents/context` returns it.

- What belongs in the context and what must not (FR-027) is a business rule with unit tests.
- One request reads what is stored now. Later direct access for AI tools can use the same query.
- The query loads the contents of outdated documents too and leaves them out in memory. Leaving them out in SQL would hide them from the
  count and make a partly loaded project look complete. SC-003 has room for it.

## R-07 Format of the context

**Decision** (*decided by the developer*): Markdown only. The exact text is in
[http-api.md](./contracts/http-api.md#text-of-the-context).

Headings and rules inside a client's document look like any other Markdown, so a plain heading cannot be a boundary (FR-026). The
boundaries are therefore whole lines that occur in no document:

- Every document stands between `# Document 1 of 2 begins: Brief` and `# Document 1 of 2 ends`. The introduction explains these lines.
- If a line of any included text starts like such a mark, all marks of this context use the next free label: "Project
  document", then "Project document (2)", "Project document (3)" and so on. The brackets keep the label apart from the number after it. The texts themselves are never changed (SC-004).

**Alternative considered**: tags such as `<document index="1">`, which
[Anthropic's prompting guide](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices)
recommends for several documents. The developer preferred Markdown, because people read the text too. The format is one class, so
changing it later is cheap.

**Accepted limit**: a code block that a document opens and never closes swallows the following marks when the context is *rendered* as
Markdown. As text, which is what an AI reads, the marks stay intact.

## R-08 Copying after a request

**Decision**: `navigator.clipboard.write` is called in the click itself, with a `ClipboardItem` whose value is the promise of the
request.

Browsers allow clipboard access only for a short time after a click, and Safari not at all once a request was awaited. A promise in the
`ClipboardItem` is the form all current browsers accept. The success message waits for both the request and the clipboard, so it is
never shown too early (User Story 3, scenario 6). Without `navigator.clipboard` (a page without HTTPS), the failure message appears.

The number of characters in the message is the length of the copied text.

## R-09 Last change

**Decision**: a value object `DocumentChange(At, UserId)` in two columns of the document. The API returns the time and the name to show.

- The handlers pass the time from `TimeProvider` and the signed-in user into the domain, which reads no clock.
- Queries and commands look the names up in `Users`: display name, else e-mail. A renamed user therefore appears under the new name.
- The foreign key to `users.User` exists in SQL only, without cascade, like the one of `ProjectMember`.
- The browser shows local time as "27 Dec 2026, 14:05".

The audit columns are not usable: they exist for aggregate roots only and know no user.

## R-10 The submenu

**Decision**: `SectionLayout` gains `NavGroup` and `NavSubItem`. A group is a link and, beside it, a button that folds and unfolds the
list below. It is built on Base UI `Collapsible`, controlled by the caller.

- Link and button are separate controls, because one opens a page and the other does not (FR-019). The button is named "Show documents" or
  "Hide documents" and has `aria-expanded`.
- **Marks**: `aria-current="true"` stands on the link whenever one of its documents is open, because below 1024 points the document's own
  entry is never displayed. The visible mark of the link appears only where the entry does not.
- **Unfolding**: a small component `ProjectSectionMenu`, keyed by project, holds the state. It starts unfolded inside `/documents`. It
  unfolds when the address moves into `/documents` or to another document, and when the "Documents" link is clicked, also on the
  overview itself. The button alone folds it.
- **Current page**: the "Documents" link is current only on the overview (`activeOptions: { exact: true }`). While a document is open and
  the group is folded, the link gets a mark of its own.
- **Long lists**: the submenu scrolls inside itself above half of the window height, so Areas, Work items and Settings stay in sight.
- **Below 1024 points** the button and the list are not displayed, which also hides them from assistive technology.
- The menu reads the list with `useQuery` and never waits for it. Other sections open as fast as before (SC-005). Until the list is
  known, or if it cannot be loaded, there is no arrow; the overview reports the error.

**Alternative considered**: `Menu` or a tree widget. They are for commands and need arrow keys; navigation is a list of links.

## R-11 Pages, addresses and breadcrumbs

| Address below `/projects/$projectId` | Page |
|---|---|
| `documents` | Overview |
| `documents/new` | New document |
| `documents/$documentId` | One document, for reading and editing |

- Editing is a state of the document's page and not an address, so a link always opens the document for reading (FR-010).
- `description` has no route any more and falls into the "unknown section" route, which opens the overview.
- An unknown document (404) is an ordinary state of the page, not a route error: heading, menu and breadcrumbs stay (spec, Edge
  cases).
- `RouteBreadcrumbs` shows nothing while a name from data is unknown. That is right for a project, but inside an open project the
  breadcrumbs have to stay (feature 007). A route can therefore name a `fallbackText`; the document's is "Document".

## R-12 Reading and editing

**Decision**: one component per state, `ProjectDocumentView` and `ProjectDocumentForm`. The form serves adding and editing with
`useAppForm`.

- The starting texts and the version come from the document when editing begins and from its own saves, never from a refetch, as in the
  description form.
- Write / Preview of the description form becomes `MarkdownTabs`, used for both Markdown fields.
- "Close" with unsaved changes opens the existing dialog. Leaving the page uses `useUnsavedChangesGuard`; a switch between documents
  changes the path, so it is covered.
- **Actions of a long form** (*decided by the developer*): the text box grows with its text. The bar with "Save", "Close" and the save problem
  is `position: sticky` at the bottom of the form, so it stands at the end of a short form and at the window's edge of a long one. A scroll
  padding of its height keeps focused fields clear of it. *Checked* on 2026-12-27 in Chromium 1280 x 800 and 375 x 360 with real keys in a
  text of 12,000 characters (typing in the middle and at the end, line breaks, arrow keys, Ctrl+End): the scroll padding also keeps the
  line being typed above the bar, so the page needs no scrolling of its own. Firefox, Safari and a screen keyboard need a person. The height
  of the bar is the custom property `--bottom-bar-size` on the root element; toasts use it too and stand above the bar. *Rejected*: a text box that scrolls inside itself (two scrollbars), buttons only below the text.
- **Session ended** (*decided by the developer*): while the form has unsaved changes, the page holds the session as `WorkItemsProvider` does
  (feature 005, R-18). `SessionNotice` in `ProjectLayout` already shows the notice in every section. The hold becomes the hook
  `useHoldSession`, because this is its second user. A failed refetch during that time must not replace the form.
- After adding, the page moves to the new document with `ignoreBlocker`, because the form still counts as changed at that moment.
- **Deleted by someone else while editing**: a 404 on saving has two causes. The page fetches the list to tell them apart, as areas do. If only
  the document is gone, the texts stay with "Save as new document" and "Discard".
- **Deleted while reading**: the background refetch answers 404 while the old text is still shown. The page adds the note and the link to
  the overview.
- **Offline**: TanStack Query holds a change back while the browser knows that it is offline and sends it when the connection returns. "Save" then
  showed progress without an end, and a delete could have gone out long after the click. Found on 2026-12-27 with scenario D14. The query client
  now sends every change of the application at once (`networkMode: 'always'`), so it fails with its message. Reads still wait.
- The scenarios D3 to D7a and D14a passed on 2026-12-27 in Chromium against the local server.

## R-13 Origin

**Decision**: a plain text field. `originParts(text)` splits it into text and addresses that start with `http://` or `https://`; those
become external `Link`s. Closing punctuation at the end of an address belongs to the text. Name and origin must be one line, because a line
break in them would break the context (R-07).

## R-14 Large contents

Measured on 2026-12-27 in Chromium on the developer's desktop with 200,000 characters of mixed Markdown:

| Action | Time | Goal (SC-005) |
|--------|------|---------------|
| Format and lay out the text | 0.42 seconds (50,000 characters: 0.13) | Usable within 2 seconds |
| One key in a text box that grows with its content | One frame, about 17 ms | 0.1 second |

The test had a bare text box and no form. The stories "Longest content" of the form and the view repeat it with the real components
(2026-12-27, Chromium, development build of Storybook, 1280 x 800, 25 keys each):

| Action | Time | Goal (SC-005) |
|--------|------|---------------|
| Open the document for reading | Median of five 0.76 seconds, slowest 0.94 | Usable within 2 seconds |
| Open the form | 0.4 to 0.7 seconds | Usable within 2 seconds |
| One key in the middle or at the end | Median 20 ms, slowest 119 ms | 0.1 second |

The real pages, measured on 2026-12-27 in headless Chromium on the developer's desktop with the local server, 1280 x 800. One project had 50 documents
of 200,000 characters (about 870 short sections, each with a list and a table, which is denser than the text above), another one 1,000,000
characters in 10 documents. Each time is the median of five attempts, in milliseconds.

| Action | Production build | Development server | Goal |
|--------|------------------|--------------------|------|
| Open the overview by click / by loading the page | 61 / 161 | 173 / 696 | 2,000 |
| Open a document for reading | 1,031 | 2,023 | 2,000 |
| Open the form | 1,517 | 1,597 | 2,000 |
| One key in the form (slowest of 50) | 20 (67) | 22 (72) | 100 |
| Areas by click, 50 documents / no documents | 23 / 22 | 40 / 38 | 200 slower at most |
| Areas by loading the page, 50 documents / no documents | 84 / 84 | 348 / 328 | 200 slower at most |
| "Copy context for AI", 1,000,000 characters (SC-003) | 148 | 197 | 2,000 |

Work items and Settings behave like Areas. Every goal is met in the production build, which is what members use. The development server runs React's
slower development build and reaches the limit when it opens such a document.

**Known limit**: closing and opening the form of such a document again within a few seconds takes longer each time, 3.4 to 9 seconds in five
attempts without a pause. A plain `<textarea>` of a fixed height behaves the same: Chromium becomes slow while discarded text boxes with
thousands of lines wait for its memory cleaning. With the memory cleaned, every attempt takes the time of the first. It depends on the number of
lines: 50,000 characters with short lines need 0.1 to 0.6 seconds, 200,000 characters with lines of 300 characters less than 0.1.

A request of this size is below 1 MB, so the limits of the server and of common reverse proxies do not matter.

## R-15 Reordering

**Decision**: `SortableList` on the overview; `MoveProjectDocument` follows `MoveProjectArea` with the list version, an optimistic order and
a toast on failure. Unlike areas, the list version ignores changed texts, as the spec asks.

Giving focus back to the handle that moved is code of the areas page. Documents are its second user, so it becomes a hook of the projects
feature.

## R-16 The description disappears without a trace

Removed: `ProjectDescription`, `UpdateProjectDescriptionCommand`, its request, action, limit, error code and tests; the column; the page, form,
hook, schema and limit in the browser; `description` in `ProjectModel`. Tests that used the description for something else (unsaved changes,
conflicts, sections) move to documents or to the name.

**Publishing**: the publish drops a column with data and adds a required one, so it fails while projects exist. Local and Tests projects are
deleted first, as in feature 008 (R-18).

## R-17 Seed

The texts are in [seed-documents.md](./seed-documents.md); the developer approved them on 2026-12-27 (FR-030). `TestProjectSeed.Create` gains the
current time as a parameter, because documents record it. The card of the seed mentions documents instead of a description.

## R-18 Library suggestions (MartinDrozdik.DDD)

`TextRules` has no rule for "one line". Name and origin use `Must` with an own check, which other apps are likely to repeat. A `SingleLine()`
step would replace it. It does not block this feature.

## R-19 The state of a document is a static enumeration

**Decision** (*decided by the developer* on 2026-12-27, before the first publish): `ProjectDocumentState` is a `StaticEnumeration` with the two
members `current` and `outdated`. It replaces a yes/no value.

- It follows the constitution and FofrObrazy (`AdminNotificationState`): name keys in kebab case, `NVARCHAR(32)` with a check of the allowed
  names, the generic `EnumerationConversion<T>`, a plain `enum ProjectDocumentStateModel` in the contract, and one
  `EnumerationStructMappingTests` class.
- In JSON the state is its name, `"current"` or `"outdated"` (*decided by the developer*). It is the first enum of the API, so later ones
  follow it. A number or an unknown name answers 400. `KebabCaseEnumConverter<T>` in `Drozdimate.Business.Api` does this for one enum by attribute.
- A third state, such as a draft, would need no new column and no new property of the API.
