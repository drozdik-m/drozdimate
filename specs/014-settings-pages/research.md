# Research: Settings Pages

**Feature**: [spec.md](./spec.md) | **Date**: 2026-12-29

Sources: the code of features 003 to 013, and a trial compile of generated router links. Nothing was left as NEEDS CLARIFICATION.

## R-01: One route per settings page

- **Decision**: `settings` becomes a parent route with an `Outlet`, as `documents` is. Its children are an index route (the overview), `general`, `estimation`, `risks`,
  `warranty`, and `$`, which redirects to the overview.
- **Rationale**: each page gets an address and its crumb, and the parent crumbs follow from the route tree (feature 007, FR-017). The unsaved-changes guard compares
  paths, so it asks between settings pages without a change (FR-005).
- **Alternatives considered**: one route with a parameter for the page. It is shorter, but every page would share one component and one crumb, and an unknown name would
  need its own check.

## R-02: One definition of the pages

- **Decision**: `settingsPages.ts` holds, for each page, `path`, `icon`, `text` and `description`. The menu and the overview go through `Object.values(settingsPages)`. Each
  route uses its entry as its crumb, and each page takes its heading from it.
- **Rationale**: FR-015. The trial showed that a link whose `to` is the template `/projects/$projectId/settings/${path}` compiles over such a list without a type
  assertion, and that an address without a route is a compile error. A page in the list without a route therefore breaks the build.
- **Alternatives considered**: generating the routes from the list too. The router's types need each route written out.

| Page | Path | Icon (lucide) |
| --- | --- | --- |
| General | `general` | `SlidersHorizontal` |
| Estimation | `estimation` | `Calculator` |
| Risks | `risks` | `ShieldAlert`, as the section "Risks" |
| Warranty | `warranty` | `Wrench`, for fixing defects. `ShieldCheck` already stands for Administration |

## R-03: Folding of the submenu

- **Decision**: the folding logic moves from `ProjectSectionMenu` to a hook `useSubmenu`, used once for Documents and once for Settings.
- **Rationale**: FR-007 asks for the same rules, and Settings is the second consumer (constitution, "Code moves to a shared folder when a second consumer appears"). The
  one difference is that "New document" does not unfold the submenu, so the hook takes the addresses to leave out.
- **Alternatives considered**: a copy for Settings. The logic compares the previous address during render, which is easy to get wrong twice.

## R-04: Icons in the submenu

- **Decision**: `SectionLayout.NavSubItem` gets an optional `icon` before the name. Documents stay without one.
- **Rationale**: FR-007 wants icon and name. Today an entry can only have a `mark` after its name, which carries a meaning of its own such as "outdated".

## R-05: Cards of the overview

- **Decision**: a feature component `SettingsCards` built from the existing interactive `Card`, in a grid like that of `ProjectList`. The icon stands beside the title. The
  link is described by the text of the card (`aria-describedby`).
- **Rationale**: the interactive card already covers the whole surface with one link and has hover, pressed and focus states. The description makes a screen reader read
  the text with the link (FR-011).
- **Alternatives considered**: the text inside the link. The name of the link would then be a whole sentence.

## R-06: Links to an explanation

- **Decision**: links to a whole page ask for the focus on its heading with the navigation state `focusHeading`, which `useFocusHeading` already reads (feature 009).
  The cards do the same (FR-011). Only `settings/estimation#calculation` keeps a hash, because it leads to a part of a page and unfolds it. The page reads it as
  `ProjectSettingsPage` does today.
- **Rationale**: the heading is the first thing on its page now, so `#estimation` and `#risks` have nothing left to point to. From the menu, the focus stays in the
  menu. Opened in a new tab, such a link has no state and shows the page from its top, which is the same place.
- **Earlier addresses**: `settings#risks` opens the overview, which ignores the hash. The spec accepts this under Edge Cases.
- **Alternatives considered**: moving the focus to the heading on every page change. It would throw keyboard users out of the menu.

## R-07: Headings

- **Decision**: each page has its name as `h2`. On General, the `h2` "Name" goes away, because the field is labelled "Project name". "Delete project" becomes an `h3`. The
  headings inside the other pages are `h3` already.
- **Rationale**: the project's name is the `h1`, and the other sections have their name as `h2`.

## R-08: The frame of a settings page

- **Decision**: `SettingsPageLayout` holds the column of the page, the heading with `useFocusHeading`, the unsaved-changes guard and its dialog. A page passes
  its entry of `settingsPages` and whether it has unsaved changes.
- **Rationale**: three pages need the same guard and dialog, and later settings pages will too.

## R-09: "Use default" of the warranty

- **Decision**: as in `EstimationSettingsForm`: a secondary button before "Save" that sets the field and is disabled, but focusable, while the field holds the default.
  The number is `defaultWarranty` in `limits.ts`. `ProjectLimits` on the server gains `WarrantyDefault`.
- **Rationale**: setting the value runs the validation, so an error disappears (US3-3). `EstimationLimits` already lists its defaults for the frontend to repeat; the
  warranty does the same. A server test compares the new constant with `Warranty.Default`, so the two cannot drift apart unnoticed.
- **Alternatives considered**: sending the default with every project. It would add a field to the API for a constant. Storing the warranty as "default" instead of a
  number was not asked for: a later change of the default must not change existing projects.

## R-10: Two links named "Risks"

- **Decision**: no extra text. The entry stands in a list inside the item "Settings", which screen readers announce.
- **Rationale**: the user chose the name, and WCAG 2.4.4 accepts the enclosing list item as context.
- **Effect on tests**: once Settings is unfolded, looking up the link "Risks" in the menu finds two. Four test files have their own `go(name)` helper; they get a shared one
  in `src/test/projectMenu.ts` that tells sections from settings pages.

## R-11: A menu taller than the room for it

- **Finding**: the menu starts about 217 points below the top of the window, under the header, the breadcrumbs and a project name on one line. In a window 768 points
  high, 551 are left for it. The sections take 280 points, 5 documents 192 (10 documents 372, at most half the window), and the settings pages 156. The end of the menu is
  therefore out of sight with 5 documents and both submenus unfolded, and today already with 10 documents alone. The menu is sticky, so the rest shows only while the
  page can scroll.
- **Decision** (developer, 2026-12-29): from `lg`, the menu is at most as high as the room below its top edge and scrolls inside itself. The list of documents keeps its
  own limit.
- **How**: a hook in `SectionLayout` measures the top edge of `.Nav` in a layout effect, and again, at most once per frame, when the page is scrolled and when the window or
  the page changes its size. It sets a custom property on the element, which `max-block-size` uses from `lg`. This is a value computed at runtime, for which the
  constitution allows an inline style. Without the script the limit is the height of the window. Where the menu sticks is the smallest top edge the styles use: at the end
  of a page the menu moves up, and its height would otherwise follow it.
- **Below the menu** stays as much space as the page has padding there (`--space-6`). With less, the menu would make a short page scroll, grow with it, and make it
  scroll again.
- **Edges and the current entry**: `.Nav` gets the padding that `.SubList` has, so the focus ring and the shadow are not cut. The logic that brings the current entry into
  sight in `SubList` is also applied to the menu, after its height is set.
- **Alternatives considered**: `max-block-size` of the whole window. It is one line of styles, but at the top of the page the menu ends 200 points below the window. A
  fixed amount for what stands above: it stays unused after scrolling and is wrong for a project name on two lines. Unfolding one submenu at a time.

## R-12: Order of the work

- **Finding**: `SettingsCards` links to the settings pages, and an address without a route does not compile (R-02). The routes must exist before its stories, but the
  overview may use the cards only after the review.
- **Decision**: the four pages and their routes come first, made of the parts that are approved already. `/settings` keeps today's page until the
  cards are approved (C1b), and becomes the overview after that.
