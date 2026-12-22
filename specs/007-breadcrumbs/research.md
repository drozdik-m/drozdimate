# Research: Breadcrumbs

The statements about the router were tried on 2026-12-22 in a temporary test with the installed version
(TanStack Router 1.171.0). The test was deleted afterwards.

## R-01 Where a crumb is defined

**Decision**: in each route's `staticData`, under the key `breadcrumb`. The router's `StaticDataRouteOption`
interface is extended with this key as required.

**Rationale**:

- The router then makes `staticData` mandatory on every route, the root included. A route without it fails
  `tsc`, and the error points at that route. This gives FR-018 while the developer types.
- Matched routes come in order from the root, so parents follow from the tree (FR-017).

The projects home and Administration are siblings in the tree, both under the pathless `_authenticated` route, whose
address is `/`. "Projects" is therefore the crumb of `_authenticated`, and the home route adds none of its own.

**Alternatives considered**:

- Each page renders its own breadcrumbs: every page repeats its parents, and a page can forget them.
- A separate map from address to crumb: a second list that drifts from the routes.
- The loader or route context returns the crumb: not mandatory, and a renamed project would keep its old name.

## R-02 Where the breadcrumbs are rendered

**Decision**: once, in the application shell above the page. `RouteBreadcrumbs` reads the matched routes.
`AppShell` and `AuthenticatedLayout` receive it as a slot.

**Rationale**: the same position everywhere without work in the pages. The root route handles "not found" and errors
and replaces the shell, so error pages have no breadcrumbs without a special case.

One exception exists: `AdminPage` renders `ForbiddenPage` inside the shell when the server answers 403. It will
throw the error instead. The root then shows the same page without the shell, as it already does when the route guard
refuses.

**Alternatives considered**: a shared page layout with heading and breadcrumbs, which each page must remember to use.

## R-03 Project name

**Decision**: a crumb's text is a string or a small component that receives the route's parameters. `ProjectName` reads
the project query.

**Rationale**: the rename updates that query, and the heading reads it too. Both change together (FR-004).

**Alternatives considered**: loader data, which stays old after a rename until the route loads again.

## R-04 Links

**Decision**: a parent crumb links to the address of its matched route, through a router link that never
sets `aria-current`: `createLink` around a plain `<a>` that drops the attribute. The project crumb adds
`/description` through the optional field `opens`.

**Rationale**:

- By default the router link sets `aria-current="page"` on every ancestor of the current address. Parent
  crumbs would be announced as the current page. Exact matching is not enough: on Description, the project crumb has
  the current address. The router sets the attribute after all props given to its link, so only the rendered
  element can drop it (tried in a temporary test).
- `/projects/{id}` only redirects to Description. With unsaved text in Description, following it would ask "Leave
  without saving?" although the person stays. The guard ignores a link to the same address, so the crumb names
  Description directly.

## R-05 Shortening on one line

**Decision**: the component measures itself. It lays out all texts, and when the line is wider than its
container it sets a `data-compact` attribute on the list. Styles then hide the parents' texts visually and let the
current text end in an ellipsis. A `ResizeObserver` on the list and a `MutationObserver` on its content repeat the
measurement; both run before the browser paints.

**Rationale**: whether crumbs fit depends on the project's name, so a fixed breakpoint or container query would shorten
too early or too late (FR-011). The attribute is set on the element rather than in React state, so measuring causes
no second render. Hidden texts stay in the accessibility tree (FR-013).

jsdom has no layout and no `ResizeObserver`, so the component skips measuring where it is missing. Storybook tests
check the shortening in a real browser.

**Alternatives considered**:

- Styles only, with parents that shrink gradually: long names would be cut to a few letters before becoming icons,
  which is not what the developer chose.
- Rendering a long and a short copy: every link would exist twice for assistive technology.

## R-06 Errors and loading

**Findings**:

- While a section loads, the project's route is ready and the shell stays.
- While the project loads, the section's route can already report success. The project's own status must be checked.
- A section that fails to load has no error component today, so the error reaches the root and replaces the whole
  application. The spec wants the breadcrumbs to stay.

**Decision**:

- `RouteBreadcrumbs` renders nothing until every route whose text comes from data has loaded.
- Section routes with a loader (Areas, Work items) get `SectionErrorComponent`: an `InlineError` with "Try again" and
  the reference code, when there is one. A 404 means the project is gone or the membership was lost; it shows the text
  of feature 003 without "Try again". The component passes "no permission" and "service unavailable" on to the root, because
  they concern more than the section. The existing `isForbidden` and `isServiceUnavailable` decide; the latter includes
  502, 504 and a failed connection.

## R-07 BackLink

**Decision**: delete it with its stories and tests.

**Rationale**: its two uses are replaced (FR-008). Dead components in the workshop invite use against the new rule.

## R-08 Size and position

**Decision**: small text on a line 1.5rem high, then `--space-4` to the page. With a coarse pointer, an invisible
extension enlarges each parent crumb to `--touch-target` in height, and its minimum width grows to the same size.
At 320 points, 18rem are left for the line. Three parent icons of 2.75rem and three separators of about 1rem leave
roughly 6.5rem for the current text, so four crumbs fit (FR-010).

**Rationale**: today a line of small text and `--space-5` precede the heading. The new line is slightly higher, the
gap 0.5rem smaller, so the heading moves up a little (SC-004). The line meets the 24 by 24 points of feature 001, and
touch gets the 44 points used elsewhere. The extension fits into the gaps above and below and covers no other control.
