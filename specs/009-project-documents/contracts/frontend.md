# Frontend contract: Project Documents

**Feature**: [../spec.md](../spec.md) | **API**: [http-api.md](./http-api.md) | **Research**: [../research.md](../research.md)

## Routes

All below `/projects/$projectId`. `documents` is a route with an `Outlet`; the three pages are its children.

| Path | Crumb (icon, text) | Parent crumb | Loader | Page |
| --- | --- | --- | --- | --- |
| `documents` (index) | `Files`, "Documents" (declared by `documents`; the index is `'inherited'`) | Project | List | `ProjectDocumentsPage` |
| `documents/new` | `FilePlus`, "New document" | Documents | List, for the limit | `NewProjectDocumentPage` |
| `documents/$documentId` | `FileText`, name of the document, `fallbackText` "Document" | Documents | Document; a 404 is not an error | `ProjectDocumentPage` |

- `projectSections.documents` replaces `projectSections.description`. The project's crumb gets `opens: 'documents'`.
- The project's index route and the unknown section redirect to `documents`.
- `errorComponent: SectionErrorComponent` on `documents` and `documents/$documentId`.
- The project's loader starts loading the list for the menu and does not wait for it.
- Opening any of the three pages, and returning to the window, loads the list again, and the open document too. The menu therefore shows
  changes by other members also while a document is open.
- A malformed `documentId` shows the same as an unknown one.

## Components

Built first, with stories, and reviewed at checkpoint C2 (Principle V).

### Shared

| Component | Stories | Notes |
| --- | --- | --- |
| `SectionLayout.NavGroup`, `SectionLayout.NavSubItem` (in `components/layout`, new) | folded; unfolded; group current; sub-item current; sub-item current while folded; long names; 50 entries; entry with a mark; focus on link, button and entry; at 960 points and on a phone (no second level) | [R-10](../research.md#r-10-the-submenu). `NavGroup`: the properties of `NavItem`, `expanded`, `onExpandedChange`, `toggleLabel`, `containsCurrent`; without children there is no button. `NavSubItem`: the properties of `NavItem` and `mark` (an icon with a hidden text) |
| `Badge` (in `components/ui`, new) | neutral; muted; long text; in a heading | A short label such as "Outdated". Text and border, never color alone |
| `MarkdownView` (in `components/ui`, changed) | headings below a page heading | Headings of the text rank from level 3 on for assistive technology and keep their look. Applies to every use |

### `features/projects/components`

| Component | Stories | Notes |
| --- | --- | --- |
| `ProjectDocumentRow` (new) | complete; name only; outdated; long name; formatted short description; short description of 1,000 characters; dragging; phone width | Handle, name as a link, badge, the whole short description, last change |
| `ProjectDocumentView` (new) | complete; name only; outdated; origin with and without address; long content; deleted by someone else; marking; phone width | Heading, badge, last change, origin, short description, content and the three actions |
| `ProjectDocumentForm` (new) | new; editing; invalid; near and over the limits; saving; changed by someone else; deleted by someone else; taller than the window; **200,000 characters** (measured, [R-14](../research.md#r-14-large-contents)); phone width | [R-12](../research.md#r-12-reading-and-editing) |
| `MarkdownTabs` (new, taken from `ProjectDescriptionForm`) | write; preview; empty preview | Write / Preview around one field |
| `DeleteProjectDocumentDialog` (new) | open; deleting; failed | Like `DeleteProjectAreaDialog` |
| `CopyContextButton` (new) | ready; copying; no current document; failed | [R-08](../research.md#r-08-copying-after-a-request) |
| `SaveProblemMessage`, `LoadLatestDialog` (changed) | document changed; document gone | New subject `document`; new kind `documentGone` with "Save as new document" and "Discard" |

`ProjectSectionMenu` is part of the page layout, not a component for C2: it only fills the reviewed `NavGroup` and `NavItem` with the
project's sections and documents ([R-10](../research.md#r-10-the-submenu)). Its tests are below.

`EmptyState`, `SortableList`, `InlineError`, `UnsavedChangesDialog` and the form fields are used as they are.

## Logic without rendering

| Module | Content |
| --- | --- |
| `documents/originParts.ts` | Text to text and addresses ([R-13](../research.md#r-13-origin)) |
| `documents/formatLastChange.ts` | "27 Dec 2026, 14:05" in local time |
| `documents/copyContext.ts` | The request, the clipboard and the two possible failures |
| `hooks/useHoldSession.ts` | Taken from `WorkItemsProvider` ([R-12](../research.md#r-12-reading-and-editing)) |
| `hooks/useStoreNewDocument.ts` | Adding with a key that is kept while the texts stay the same; used by the new page and by "Save as new document" |
| `hooks/useFocusHeading.ts` | Focus on the heading of a page when the navigation asked for it |
| `hooks/useRestoreHandleFocus.ts` | Taken from `ProjectAreasPage` ([R-15](../research.md#r-15-reordering)) |

## API layer

- Keys below `projectKeys.detail(id)`: `documents` covers both, `documentList` and `document(documentId)`. A saved text can so be stored
  without loading the list again.
- Queries: `projectDocumentsQuery`, `projectDocumentQuery`. The context is not cached: `fetchProjectContext` runs per click.
- Changes: `useAddProjectDocument` (key and `repeatUntilAnswered`, [R-05](../research.md#r-05-adding-once-although-the-answer-was-lost)),
  `useUpdateProjectDocument`, `useMarkProjectDocument`, `useMoveProjectDocument`, `useDeleteProjectDocument`.
- An answer with one row replaces it in the list and, together with the sent content, in the document. An answer with the list replaces the
  list. Running reads are cancelled first, as in `storeProjectAreas`.
- After a delete the page moves to the overview first, then the document leaves the cache. The other order would load it again and get a
  404.
- `limits.ts`, `schemas.ts`: the limits of `ProjectDocumentLimits`; the name is checked against the other names like an area's.

## Behaviour rules

### Overview

- Heading "Documents", then "Add document" and "Copy context for AI". Below the list no further actions.
- **Empty**: the heading "No documents yet" and "Documents hold the background of the project for people and AI. Typical ones are a brief, requirements, technical constraints, a
  glossary, and assumptions with open questions." with "Add document". "Copy context for AI" is not shown.
- **At the limit**: "Add document" is unavailable, focusable, and says "A project can have at most 50 documents."
- **Only outdated documents**: "Copy context for AI" is unavailable, focusable, and says "All documents are marked as outdated."
- **Copied**: "Context copied", "5 documents, 84,300 characters. 2 outdated documents were left out." The last sentence only when there are
  some.
- **Not copied**: "The context was not copied", with the reason: the browser refused access to the clipboard, or the server could not be
  reached. The button is the other try.

### Reading

- The document's name is the page's second-level heading and gets focus after adding. Texts are read-only.
- "Mark as outdated" acts at once and shows progress in the button. The note reads "This document is outdated and disregarded in
  contexts."
- Empty content: "This document has no content yet."
- After deleting, focus goes to the heading of the overview. The navigation asks for it with the history state `focusHeading`, as after adding
  and after "Close" on the new page. When someone changed the texts meanwhile, the dialog closes, the page shows the
  latest texts, and a message says that nothing was deleted.
- After marking, focus stays on the button, whose label has changed, and the new state is announced.
- Opening another document starts at its top. The menu stays in sight while scrolling, so this is the usual case.

### Editing and adding

- Order: Name, Short description, Origin, Content. "Edit" and "Add document" focus the name.
- "Save" is unavailable while nothing changed, but keeps focus. After saving, the form stays, and the toast says "Document saved".
- "Close" returns to reading, with focus on "Edit"; on the new page it returns to the overview. With unsaved changes it asks first.
- "Save", "Close" and the save problem are in a bar at the end of the form that sticks to the bottom of the window
  ([R-12](../research.md#r-12-reading-and-editing)).
- Mark, delete and copy are not offered while editing.
- **No connection**: a change fails at once with "The server could not be reached. Your changes are still here; try again.", also when the browser
  knows that it is offline ([R-12](../research.md#r-12-reading-and-editing)).
- **New page of a full project**: "A project can have at most 50 documents." with a link to the overview. A form that is already open stays.
- When the session ends with unsaved changes, the form stays with its text below the notice. After signing in again, "Save" works, and an add
  still creates one document.
- A name conflict is checked against the known list while typing, and by the server.

### Menu

- As in [R-10](../research.md#r-10-the-submenu). When a document opens, its entry is scrolled into sight inside the submenu; the page itself
  does not move. Entries show the name on one line; the full name is the entry's tooltip and its accessible
  name. The mark of an outdated document is an icon with the hidden text "outdated". On touch input the button and the entries are
  44 points high, and the button as wide.

## Test obligations

| File | Covers |
| --- | --- |
| `SectionLayout.test.tsx` | Group: button name and state, current marks, no button without entries |
| `projectDocuments.test.tsx` | Overview (empty, filled, at the limit, failed), adding (also after a lost answer: one document), reading, editing, "Close", conflict, name taken, deleted by someone else while reading and while editing, deleting, marking, moving by keyboard and a refused move, a refused delete, unsaved changes when switching documents, a session that ends while editing and while adding, copying and both failures |
| `projectSectionMenu.test.tsx` | Folded in another section, unfolds by link, by address and by document, stays as chosen between sections, follows every change of the list, no arrow when the list fails |
| `originParts.test.ts`, `formatLastChange.test.ts`, `schemas.test.ts` | Addresses with punctuation, `javascript:` stays text; limits |
| `breadcrumbs.test.tsx` | The three pages, an unknown document, a document that fails to load, the old address `description` |
| `projects.test.tsx` | Loses the description; its tests for sections, conflicts and unsaved changes move to documents or the name |
| `src/test/documentsServer.ts` | A small fake server with the refusals of the API |
