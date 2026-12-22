# Contract: Frontend

## Breadcrumbs

`components/ui/Breadcrumbs`. It knows nothing about routes or projects.

```ts
interface BreadcrumbItem {
  /** Stable key, such as the route's id */
  id: string;
  icon: ReactElement;
  text: ReactNode;
  href: string;
  /** Replaces the default <a>, for example with a router link */
  render?: useRender.RenderProp;
}

interface BreadcrumbsProps {
  /** From the first page to the current one; the last is shown as the current page, without a link */
  items: readonly BreadcrumbItem[];
}
```

The component decides which crumb is current, so a caller cannot produce a linked current crumb or a parent
without a link. An empty list renders nothing.

### Behaviour

| Aspect | Rule |
| --- | --- |
| Structure | `nav` labelled "Breadcrumbs" with an ordered list; the current crumb has `aria-current="page"` |
| Separator | `ChevronRight`, hidden from assistive technology |
| Current crumb | Bold and without underline; differs by more than color |
| Fits | Every crumb shows icon and text |
| Does not fit | All parents together show icons only; then the current text ends in an ellipsis |
| Icon-only crumb | Keeps its text as accessible name; `Tooltip` shows it on hover and focus, only in this state |
| Touch | Parent crumbs at least `--touch-target` in both directions with a coarse pointer |
| States | Hover, active and focus-visible as the shared `Link` |

### Stories

One crumb; two; three; four; long project name (100 characters); long name on a phone; short name on a phone (all texts
visible); hover; pressed; focus. The stories use the proposed icons, so they can be approved at C1.

## Route definition

`app/router/breadcrumb.ts`

```ts
type RouteBreadcrumb =
  | {
      icon: LucideIcon;
      text: string | ComponentType<{ params: Readonly<Record<string, string>> }>;
      opens?: string;
    }
  | 'inherited'
  | 'none';

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    /** Every route states its breadcrumb (constitution, "Breadcrumbs") */
    breadcrumb: RouteBreadcrumb;
  }
}
```

A new page adds one entry:

```ts
staticData: { breadcrumb: { icon: Users, text: 'Members' } },
```

`RouteBreadcrumbs` turns the matched routes into `items`. It renders nothing while a route with a text component has not
loaded. Values and icons per route: [data-model.md](../data-model.md#routes).

`RouteBreadcrumbs` links through its own router link, which never sets `aria-current` (R-04 in
[research.md](../research.md#r-04-links)).

## Changed components

| Component | Change |
| --- | --- |
| `AppShell`, `AuthenticatedLayout` | Optional `breadcrumbs` slot above the page; an empty slot takes no space |
| `ProjectLayout` | No back link; the menu is built from `projectSections` |
| `AdminPage` | No back link; throws a 403 of the figures |
| Areas and Work items routes | `errorComponent: SectionErrorComponent` |

## Tests

| Test | Where | Covers |
| --- | --- | --- |
| Current crumb is no link; parents are; accessible names; separator hidden; empty list | `Breadcrumbs.test.tsx` | FR-002, FR-009, FR-013 |
| One line, parents to icons, ellipsis, all texts when they fit, grows back after resizing and after a shorter name, tooltip only when shortened, keyboard, text at 200 % | Stories in the browser | FR-010 to FR-014 |
| Breadcrumbs of all six pages, with `href` of each parent | `breadcrumbs.test.tsx` | FR-003, FR-004, FR-020 |
| Only the current crumb has `aria-current`, also on Description, where the project crumb has the current address | `breadcrumbs.test.tsx` | FR-013 |
| Breadcrumbs keep showing the previous page until the next one appears | `breadcrumbs.test.tsx` | FR-022 |
| Same breadcrumbs after arriving by address and through the application | `breadcrumbs.test.tsx` | FR-005 |
| New name after a rename, without reload | `breadcrumbs.test.tsx` | FR-004 |
| Project crumb with unsaved text in Description does not ask and keeps the text; "Projects" does | `breadcrumbs.test.tsx` | Edge case |
| None on not found, no permission (guard and 403 from the server), server error, service unavailable, no access, sign-in failed | `breadcrumbs.test.tsx` | FR-001 |
| None while the project loads; kept while a section loads | `breadcrumbs.test.tsx` | Edge cases |
| Failed section: breadcrumbs, heading and menu stay; retry works; reference code; deleted project without retry; 403 and 503 replace the page | `breadcrumbs.test.tsx` | FR-021 |
| Every route of the tree has a value; `'none'` only on the two listed routes; `'inherited'` only on index and redirecting routes; the message names the route | `breadcrumbs.test.tsx` | FR-018 |

The last test repeats the compiler's check on purpose: Vitest does not check types, and the compiler cannot tell a
justified exemption from a convenient one.
