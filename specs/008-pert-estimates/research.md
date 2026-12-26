# Research: PERT Estimates

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Each item records a decision, why it was taken, and what else was considered. The developer took the items
marked *decided by the developer* on 2026-12-23 ([plan, Decisions](./plan.md#decisions)).

## R-01 Packages

**Decision**: no new packages. Everything needed is installed:

- MartinDrozdik.DDD 0.17: `NumberValueObject<,>` with `decimal`, `NumberRules` with `Between`, `MaxDecimals` and `Must`.
- EF Core 11: optional complex properties. The app already maps a required one (`User.Identity`).
- Base UI 1.10: `Collapsible`, `RadioGroup` and `Radio`.

## R-02 The estimate is a value object of the item

**Decision** (*decided by the developer*): `ProjectWorkItem` gains `ThreePointEstimate? Estimate` and its own version,
`EstimateConcurrencyToken`. The numbers are three nullable columns of `projects.ProjectWorkItem`.

- One value holds all three numbers, so storing a part of an estimate is impossible (FR-001).
- The estimate is loaded, moved, copied and deleted with its item. Moving needs no new code.
- An item that gets a child keeps the value. Whether it counts follows from `IsBranch`, which is derived, so nothing has
  to be switched when an item becomes a leaf again (FR-004).
- A later technique adds its own optional value object. There is no general "technique" table until a second technique
  shows what they have in common.

**Alternatives considered**: a table `WorkItemEstimate` (1:1; a join and a second entity for three numbers that are always
read with the item); one row per number or technique (the database could not check O ≤ M ≤ P).

## R-03 The estimation settings are a value object of the project

**Decision** (*decided by the developer*): `Project` gains `EstimationSettings` and `EstimationConcurrencyToken`, stored
in columns of `projects.Project`. `ProjectModel` carries the settings. One new action stores them.

- Every page of a project has already loaded `ProjectModel`, so Work items and Settings need no further request.
- The three numbers are always read and saved together.
- The own version follows `AreasConcurrencyToken`. A form that was open while someone renamed the project still saves
  (FR-021).

**Alternative considered**: a 1:1 table with its own `GET`. It avoids the race in [R-04](#r-04-versions-and-races), but
adds an entity, a request and a loading state for three numbers.

## R-04 Versions and races

EF Core compares **every** concurrency token of a row when it updates the row. Two changes of one row saved at the same
moment therefore collide, even when they concern different columns.

**Estimates**: `ChangeWorkBreakdownAsync` already repeats a change that lost such a race, at most three times, on fresh
data. The domain compares only `EstimateConcurrencyToken`, so a rename in between does not refuse the estimate (FR-006).

**A leaf that gets a child at the same moment**: both changes are stored. The result is a branch with a kept estimate,
which is a valid state.

**Settings**: the command loads, changes and saves again, at most three times, when another save of the project won. The
domain's version check then decides whether the settings themselves changed. After three attempts it answers 409
`EstimationSettingsChanged`.

**Accepted limit**: a rename that loses a race against a settings save within the same milliseconds answers 409
`ProjectChanged`, as it already does against an area save. The typed name stays in the form.

## R-05 Totals are calculated in the domain and repeated in the browser

**Decision** (*decided by the developer*, deviation 1): the domain owns the calculation. The browser repeats it to show
totals.

- The page shows the stored list with the changes that are on their way (005, R-08). Totals have to fit that list,
  for example right after a branch was moved.
- Answers contain only the affected items (005, R-07), and the list is fetched again only when the queue is empty. Totals
  from the server alone would lag behind while a member keeps typing, which breaks SC-003.
- Settings affect ranges only, so the browser recalculates them without a request.
- The same pattern exists for the tree operations: the browser repeats them, and both sides are tested.

**Keeping both equal**: the unit tests of both sides contain all nine rows of FR-018. The seed test on the server and the
unit tests of the browser both compare the totals of [seed-estimates.md](./seed-estimates.md).

**What the domain offers**: `Project.CalculateEffort()` and `Project.CalculateAreaEffort(areaId)` (FR-027). No endpoint
of this feature calls them; the first caller is the next feature that needs totals on the server. They are part of this
feature because FR-029 asks for tested rules and Principle I puts the rules into the domain. The sums of O, M and P on
branches exist only in the browser, because they are an overview of this page.

**Alternative considered**: totals only from the server. All seven item changes and the new one would return the sums of
the affected branches, areas and the project; the idempotency store would keep outdated totals and return them on a
repeat; and a branch that was just moved would show no sum until its answer arrives. The benefit is a single
implementation of about 40 lines.

## R-06 How the numbers are calculated

**Decision**: stored numbers are `decimal`; the calculation uses `double` on the server and `number` in the browser, which
are the same type.

- The combined uncertainty needs a square root, which `decimal` does not have.
- Values are rounded only for display (FR-023). The **shown** expected effort decides whether a range has decimals, so
  "10.0 MH" always stands beside whole numbers, also when the exact value is 9.96.
- From 10,000 MH on, sums and expected efforts are shown in whole man-hours. The largest possible sum, 1,000,000, then
  has 7 digits and fits the column.
- **Halves round up**: three items of 0.47 / 0.48 / 0.51 add up to 1.45, but the binary sum is 1.4499999999999997 and
  would round down. In a check of 1,600 sums, 4 were rounded wrongly. Adding 1e-9 before rounding corrected all of them.
- Totals take a list of `ItemEffort(Expected, Uncertainty)` and know nothing about O, M and P (FR-026).
- `EffortTotal` holds no numbers when nothing is estimated, so 0 cannot be shown by mistake (FR-015).
- The sums Σσ, Σσ² and ΣE are added leaf by leaf, so nesting cannot change the result (FR-016).

## R-07 One action stores and removes an estimate

**Decision**: `PUT …/work-items/{itemId}/estimate` with `estimate` (three numbers, or `null` to remove it) and `version`.
It answers with the item, as renaming does.

`ProjectWorkItemModel` gains `estimate` and `estimateVersion`. A branch also returns its kept estimate, because the page
explains it (User Story 3, scenario 2).

**Alternative considered**: `DELETE` for removing. It needs a second command, a second queue operation and the version in
the query string for the same rule.

## R-08 Typed numbers are read by an own parser

**Decision**: `parseDecimal(text, maxDecimals)` reads the inputs of rows and settings. The inputs are text inputs with
`inputmode="decimal"`.

The existing `NumberField` is not usable for decimals. Its Base UI parser depends on the language, checked on 2026-12-23
with version 1.10:

| Typed | Read in English | Read in Czech | Required |
|-------|-----------------|---------------|----------|
| 0,5 | **5** | 0.5 | 0.5 |
| 1,000 | 1000 | 1 | refused |

Rules of the parser:

- Spaces around the number are ignored. One comma or point is the decimal separator.
- It counts the **typed** decimals. "1,000" has three, so it is refused. Read by value it would become 1.
- Signs, units, inner spaces and other characters are refused.

`NumberField` stays as it is for the whole-number area shares.

## R-09 Estimates in the save queue

**Decision**: `WorkItemQueue` gains the operation `estimate`, next to `rename` and `describe`.

- The field names of `retry`, `discard` and `loadLatest` gain `'estimate'`. The rules for order, repeats, an ended session
  and leaving apply unchanged (FR-011).
- An estimate answer writes only `estimate` and `estimateVersion`. A name answer does not touch them.
- `nextVersions` works for both kinds of version, because every version is a new GUID.
- The operation and the draft hold the three typed **texts**, so incomplete numbers survive when the item is deleted by
  someone else. "Save as new item" stores them only when they form a valid estimate.
- Unlike a failed name, a failed estimate is **not** applied to the list on screen. The row shows the typed numbers from
  its status, and E is calculated from them. Totals count stored estimates and those on their way, never failed or
  incomplete ones.
- When a refreshed list shows that the edited leaf has children now, `reconcile` turns the draft into a failed change with
  the reason, as it does for deleted items. The row then shows the typed numbers as text, because its cells show sums.

## R-10 One set of inputs, placed by CSS

**Decision** (*decided by the developer*, deviation 2): `EstimateCells` holds the typed texts itself, like `InlineEdit`,
whose deviation from TanStack Form is approved (005, deviation 2).

- Closed, a leaf shows three buttons that look like inputs. Open, it shows three inputs of the same size, so no row moves.
- The inputs are the existing `InlineInput`, which gains `inputMode`.
- The page decides which leaf is open next, because only it knows the visible rows.
- **Phones use the same inputs.** Below 40rem list width, CSS places them on a line of their own under the name, with
  visible labels. Turning a tablet while typing keeps the text, because nothing is mounted again.
- **E follows the typed numbers.** The open cells calculate it from their own texts, so typing renders one row only.
- **Below 40rem**, a tap on E of a leaf opens the inputs, as "Estimate" in the row's menu does. "Done" and "Cancel" stand
  below the inputs. A press on them must not take focus out of the inputs first: Safari does not focus a tapped button, so
  the inputs would store before "Cancel" is handled. The buttons therefore keep focus where it is while they are pressed.
- `Popover`, `Tooltip` and the inputs mount only when they are needed.

**Alternatives considered**: a separate panel for phones (two components with the same rules, and typed text to carry over
when the width changes); inputs that are always there (2,400 inputs for 800 leaves).

## R-11 Columns and widths

**Decision**: the column width of feature 005 stays (`--work-item-number-width`, 4.75rem). The indent and the actions
give way.

Measured in the app's font: the widest heading, "Pessimistic", takes 65 points at `--font-size-xs`, and "1000.25" takes 56
points at 14 and 64 points at 16 points font size. Both fit into 76 points when the padding is `--space-1`. Sums keep the
small font on touch screens, because "12345.67" would need 74 points otherwise.

Calculated width of a name on level 8, which has to be at least 80 points (FR-009):

| List width | Pointer | Indent per level | Actions | Name |
|------------|---------|------------------|---------|------|
| 40rem | mouse | `--space-2` | menu | 142 |
| 40rem | touch | `--space-2` | menu | 94 |
| 48rem | mouse | `--space-4` | four buttons | 118 |
| 48rem | touch | `--space-4` | menu | 166 |
| 64rem | mouse | `--space-5` | four buttons | 318 |
| 64rem | touch | `--space-5` | four buttons | 234 |

With today's rules (from 48rem `--space-5` and four buttons), the name would get 62 points. The two changes are therefore:

- the indent of `--space-5` starts at 64rem instead of 48rem;
- on touch screens the four buttons start at 64rem.

At a screen width of 1280 points the list is about 930 points wide, so the indent there shrinks from 24 to 16 points.

**Below 40rem**, a touch row has 86 points left for a name on level 8 before E is added, and E does not fit beside a
name on level 1 either. E therefore stands on a second line in every row, aligned to the end. Which screens get this
layout follows from [R-22](#r-22-the-section-menu-moves-above-the-content-below-64rem).

**Result** (2026-12-25, the seeded project on the real page, mouse): no width scrolls sideways, and the column of expected
efforts ends at the same place in every row and area. The narrowest name cell, with its indent, measured:

| Screen width | 360 | 768 | 960 | 1024 | 1280 |
|--------------|-----|-----|-----|------|------|
| Name cell | 138 | 210 | 262 | 178 | 294 |
| Inputs in the row | no | yes | yes | yes | yes |

## R-12 The list becomes a table for assistive technology

**Decision**: `SortableTree` can expose its groups as tables. The work item tree uses that.

- A group renders `role="table"` with a heading row, an item `role="rowgroup"`, and the row's parts `rowheader` and
  `cell`. Open descriptions and messages are rows with one cell across all columns.
- A screen reader then announces "Pessimistic" when the reader moves to that column (FR-025, FR-035). Level and
  branch stay hidden text in the name cell.
- Explicit roles need `div` elements, because `ul` and `li` do not allow these roles. Two queries in
  `projectWorkItems.test.tsx` and two selectors in the stories of `SortableTree` look for list items and change.
- Every button still names its column and item, such as "Optimistic of Login: 1 man-hour", for people who move with Tab.

**Alternatives considered**: a list whose cells only repeat the column name (the heading would not be a heading of
anything); `treegrid` (expects arrow keys between cells, which conflicts with the inputs, as in 005, R-12).

## R-13 Area headings and the project total

**Decision**: `EffortSummary` shows expected effort, range and missing estimates in both places.

- **Area heading**, from 40rem: the same grid tracks as a row. E stands in the E column, and its (i) icon in the track
  of the actions, so it is directly beside E. Range and missing estimates stand before E in the tracks of O, M and P, which
  a heading does not need. The rest shares the name track and wraps. "Add work item" therefore moves from the end of the
  line to the item count.
- **Area heading**, narrower: the summary is a line under the name.
- **Project**: one line between the page heading and the areas, with the confidence: "2529.0 MH expected, 2179 to 2879 MH
  at 80 %, 14 of 100 not estimated", with gaps instead of the commas.
- A collapsed area keeps its summary, because the heading is outside the rows (FR-024).

The developer judges both at checkpoint C2.

## R-14 Notes with links

**Decision**: `Popover` accepts formatted content. Text keeps its line breaks as before.

- The notes are the texts of [settings-texts.md](./settings-texts.md), kept in `estimation/notes.tsx`.
- Links are router links to `/projects/{id}/settings#estimation` and `#calculation`. The leave guard of 005 therefore
  asks first when typed text is not stored (FR-039).
- `ProjectSettingsPage` reads the hash once when it appears, opens "How it is calculated" for `#calculation`, scrolls
  there and moves focus to the title.
- With the keyboard, Tab leads from the (i) icon into the note and on to its links. The note stays open meanwhile.
- **Branch rows**: E of a branch is a button only when there is something to say (missing or kept estimates). It opens a
  `Popover`, because a `Tooltip` does not open on tap. A filled mark stands for missing estimates, a dotted underline for
  a kept one. Both can appear together, and one note then says both.

## R-15 The settings form

**Decision** (radio group and number *decided by the developer*):

- `EstimationSettingsForm` uses `useAppForm`. Correlation and spread divisor are `TextField`s read by
  [R-08](#r-08-typed-numbers-are-read-by-an-own-parser).
- The confidence is a new `RadioGroupField`. Its four choices are visible at once and take one click.
- `RangeConfidence` is a checked number (50, 80, 90 or 95) that knows its factor k. As a `StaticEnumeration` it would
  need the first enumeration mapping of the app, an API enum and names for numbers.
- The description is linked to its field. Guidance, example and sources follow below it as normal text, because a
  screen reader would read a linked table as one long sentence.
- "Use defaults" fills the fields; "Save" stores them and confirms with a message, as `RenameProjectForm` does.
- Settings now has two forms. Two leave guards would ask twice, so the page gets one guard, and the forms report whether
  they have changes, as the Areas page does.

**Alternative considered** for the confidence: a select. It hides four short choices behind a click and needs a new
component too.

## R-16 `Collapsible` and `Prose`

**Decision**: two new shared components.

- **`Collapsible`**: title, heading level, content and `defaultOpen`. It wraps the Base UI part, which provides the
  button, `aria-expanded` and the keyboard. An arrow shows the state. With `hiddenUntilFound`, the browser's page search
  finds and opens closed content. There is no animation with reduced motion.
- **`Prose`**: the typography of `MarkdownView` (lists, tables, code, headings) as a component of its own.
  `MarkdownView` uses it without a visible change. The settings texts and the notes are its second user.

**Alternative considered**: the settings texts as Markdown in `MarkdownView`. It would load the parser for fixed texts,
show them later than the page, and open links between pages in a new tab.

## R-17 One thousand rows

**Decision**: render all rows, as in 005. The measurements below confirm it.

The page with 1,000 items opened in 1.33 seconds in feature 005; the limit is 2 seconds. Each row gains four cells, so
this is the largest risk of the feature. Rules that keep it small:

- `WorkItemRow` replaces its `cells` slot by data. A new element on every render would defeat `memo`, and one keystroke
  would render all rows.
- The sums of a branch keep their identity when their numbers do not change.
- Closed cells are plain elements without components of Base UI.
- Rows off the screen are not laid out (`content-visibility`, 005), so their placeholder height has to include the second
  line of a row on phones.
- All totals come from one walk through the tree.

**Early measurement** (2026-12-23, production build of Storybook, Chromium, 1,920 by 950 points, 8 runs each). A temporary
story added three buttons and a number to every leaf and four numbers to every branch:

| 1,000 rows | Opening, median | Opening, slowest | Key to paint in a name, median |
|------------|-----------------|------------------|--------------------------------|
| Today | 1.63 s | 1.82 s | 19 ms |
| With the four cells | 1.75 s | 1.77 s | 19 ms |

The cells add about 0.13 seconds. The times contain the start of Storybook; the page itself took 1.33 seconds in feature
005. The temporary cells had no table roles, notes or totals, so the closed cells are the first feature component to be
built, and are measured again. If the page exceeds 2 seconds, the developer decides about `@tanstack/react-virtual`, as
agreed in 005.

**Measurement of the closed cells** (2026-12-25, same conditions, 8 runs each). The story `ThousandRows` with the final
cells, table roles, signs of missing estimates, and 799 estimated leaves:

| 1,000 rows | Opening, median | Opening, slowest | Key to paint in a name, median | Key to paint in a number, median |
|------------|-----------------|------------------|--------------------------------|----------------------------------|
| Without the four cells | 1.82 s | 2.07 s | 13 ms | |
| With the four cells | 1.83 s | 1.90 s | 15 ms | 16 ms |

Both limits hold, so no virtual list is needed. Opening the inputs took about 150 ms in the story, the same as opening a
name. A profile shows that Storybook's own runtime spends about 140 ms of it; the app needs a few milliseconds.

**Result on the real page** (2026-12-25): SC-003 and SC-004 hold. Production bundle, local server and database, 1,000 items
in 6 areas and 4 levels, 799 of them estimated leaves, all expanded, headless Chromium at 1,920 by 1,080. Opening includes
the requests.

| Action | Median | Worst | Limit |
|---|---|---|---|
| Open the page (8) | 1535 ms | 1584 ms | 2000 ms |
| Type a character in a name (50) | 13 ms | 46 ms | 100 ms |
| Press a key in an estimate (18) | 19 ms | 21 ms | 100 ms |
| New project total after Enter (5) | 32 ms | 40 ms | 1000 ms |

With an area scrolled into view, 30 rows are visible below the table heading. At the top of the page, where the project
heading and the totals take space, 20 are.

## R-18 Publishing to databases with projects

**Decision**: the new required columns have no SQL default. Local projects are deleted before publishing, as in feature
005. The spec allows it, and the seed creates a new test project.

SQL Server refuses a required column without a default in a table with rows, so the publish would fail and change nothing.

**Alternative considered**: SQL defaults (0.2, 6, 80). They keep local projects, but repeat the domain's defaults in a
place that nobody updates with them.

## R-19 Seed

**Decision**: `SeedItem` gains an optional `Estimate`. `TestProjectSeed` stores it right after adding the item and
before its children, so an estimate on an item with children becomes a kept one through the normal rules.

The numbers and the expected totals are in [seed-estimates.md](./seed-estimates.md). `seed-content.md` of feature 006
links to it.

## R-20 Library suggestions (MartinDrozdik.DDD)

None blocks this feature.

- **`Empty` ignores the rules**: `NumberValueObject.Empty` is always 0. For a type that refuses 0, such as the spread
  divisor, it is an invalid instance, and dividing by it gives infinity. This app does not use it there. `Empty` could
  throw when the rules refuse 0.
- **Property name per use**: three `ManHours` in one estimate share one detail key. `Create(value, property)` could pass
  the name on to `NumberRules.WithProperty`.

## R-21 The table heading stays visible

**Decision** (*decided by the developer*): the heading row of an area is `position: sticky` at the top of the screen. It
scrolls away with the end of its group, so only one is visible at a time.

- No element between the heading and the page clips or scrolls its content, so plain CSS is enough. No script listens to
  scrolling.
- Focusable parts of a row get a `scroll-margin-block-start` of the heading's height. The browser then never scrolls a
  focused row behind the heading (WCAG 2.2, 2.4.11).
- The heading lies below popovers, the dragged row and the notice about an ended session.
- It takes about 36 points of height with a mouse and 44 on touch screens. On a 1920 by 1080 screen about 25 rows stay
  visible; SC-003 of feature 005 requires 20.

**Alternative considered**: a heading that scrolls away. The inputs have no visible labels in the row. Swapping P and M is
always refused, but a single number typed into the wrong column can pass: 1 / 2 / 6 with a new M of 3 typed into P becomes
a valid 1 / 2 / 3.

## R-22 The section menu moves above the content below 64rem

**Decision** (*decided by the developer*): `SectionLayout` shows its left column from `lg` (64rem) instead of `md`
(48rem). Below that, the existing row of tabs above the content is used. Nothing else in the component changes.

The left column takes 288 points with its gap, the page padding 64. Width of the list:

| Screen or window | Menu on the left from 48rem (today) | From 64rem |
|------------------|-------------------------------------|------------|
| 768 (tablet in portrait) | 416: inputs below the row | 704: in the row |
| 960 (half of 1920) | 608: inputs below the row | 896: in the row |
| 1024 (tablet in landscape) | 672: in the row | 672: in the row |
| 1280 | 928: in the row | 928: in the row |

Only screens narrower than about 700 points keep the layout for phones. All four sections of a project change between 768
and 1024 points, so checkpoint C2 covers them.

**Alternatives considered**: keeping the menu (tablets and half-screen windows would lose the inputs in the row); a
narrower left column (would have to shrink from 256 to 32 points at 768).

## R-23 The order optimistic, most likely, pessimistic

**Decision** (*decided by the developer* on 2026-12-26): every place uses the order O, M, P: columns, inputs, texts,
messages, contracts, factories, seed and tests.

- `estimateFields` holds the order for the browser. Columns, keyboard, phone inputs and messages follow it.
- The order of the checks stays: P below O is reported first, because no M could be right then.
- `ThreePointEstimate.Create` takes three values of one type, so the compiler does not notice swapped arguments. The rule
  O ≤ M ≤ P refuses every swap of different numbers.
- The columns of `ProjectWorkItem.sql` keep their old order. Moving them would make the next publish rebuild the table, and
  nothing reads columns by position.

## R-24 Own copies of the sources

**Decision** (*decided by the developer* on 2026-12-26): the PDFs are in `src/frontend/src/assets/sources`, imported by
`estimation/sources.ts`.

- Vite puts them into the build under a name with a hash. A missing file fails the build; in `public/` the server would
  answer with the start page instead.
- They are about 7 MB together and load only when someone opens one.
- `#page=` opens the guide of 474 pages at the named page. Its printed page 158 is page 170 of the file.
- The fonts of the app and of the sign-in page have been served by the app since feature 001.

**Alternative considered**: links to web.archive.org. They need no copies, but depend on another site.
