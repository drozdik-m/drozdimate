# Research: Project Summary

**Feature**: [spec.md](./spec.md) | **Date**: 2026-12-29

Sources: the code of features 003 to 014. No new packages. Nothing was left as NEEDS CLARIFICATION.

## R-01: Where the rules live

- **Decision** (*by the developer*): the rules are implemented on the server now, because an export will need them later. The domain owns them, in
  `Project.CalculateSummary()`. The browser repeats them for the page.
- **Rationale**: the page has to include changes that are still being stored, and must never disagree with Work items and Risks (FR-004). An answer of the server would lag
  behind both. Features 008 (R-05) and 012 (R-09) solve the same problem the same way.
- **Keeping both equal**: the unit tests of both sides contain every row of [Cases both sides test](./data-model.md#cases-both-sides-test), and both reproduce FR-028 for the Test
  Project.
- **Alternatives considered**: the page reads the summary from an endpoint. It would show old numbers after a change, and need a new request for each. Rules in the browser
  only: the export would have to write them again.

## R-02: No endpoint yet

- **Decision**: this feature adds no query, no endpoint and no API model. The export adds the query that fits its content and calls `CalculateSummary()`.
- **Rationale**: nothing would call it, and its shape depends on the export. Everything the calculation needs belongs to the aggregate, so a later handler only includes the
  parts and maps the result.
- **Consequence**: the OpenAPI file and `schema.d.ts` do not change, and FR-025 has nothing to cover. The page uses the six existing reads (project, areas, work items, risks, boundaries, documents), which already refuse non-members
  (FR-003).

## R-03: Shape of the calculation in the domain

- **Decision**: immutable records in `Domain/Projects/Summary/`, built by one internal factory from the loaded project. They hold facts and exact numbers: no sentences, no
  rounding for display, no unit. The method throws when work items, risks, boundaries or documents are not loaded, as the other calculations do.
- **Rationale**: texts and units belong to whoever shows the summary. `EffortTotal` and `RiskReserve` are used as they are, so the expected effort, the range and the reserve
  have one source.
- **Status and to-do kinds** are C# enums like `RiskLevel`: they are calculated and never stored.
- **Order**: `WorkBreakdown.LeavesOf` returns leaves in no particular order. FR-015 needs the order of the section, so the breakdown gets a method that walks the areas and
  the tree in their order.

## R-04: Comparing with a limit

- **Decision**: both sides calculate with `double`/`number` and treat a value as "at least" a limit from `limit − 0.000001` on. The share status compares whole tenths of a
  percentage point after rounding.
- **Rationale**: sums such as 0.1 + 0.2 miss an exact limit by a tiny amount, and FR-016 row 5 lies exactly on both limits. Entered numbers have two decimals, so two values
  that really differ do so by more than 0.00001. FR-008 judges the rounded difference, so what a member reads and the status always agree.
- **Alternatives considered**: `decimal` on the server. The browser has no such type, so the two sides could disagree on a limit.

## R-05: Units

- **Decision**: all calculations stay in MH. `effortUnit.ts` converts a number and formats it with the existing functions of `effort.ts`, so the rounding rules of feature 008 apply
  after the conversion. `aboutText` and `impactAxis` get the unit as a parameter with MH as the default.
- **Memory**: `localStorage`, key `drozdimate.effort-unit`, with the guards of `useCollapsedIds` against blocked storage and unknown values.
- **Rationale**: one place decides about rounding. The other sections stay in MH without a change.

## R-06: Loading in parts

- **Decision**: the route loader starts the reads of areas, work items, risks and boundaries and waits for none. Documents and the project are loaded by the parent route. Each part
  of the page shows its own state from the reads it needs ([table](./data-model.md#states-of-the-parts)).
- **Rationale**: FR-023. A loader that waits would turn one failed read into a failed page. Reads that are on their way are shared, so nothing is fetched twice.
- **One type for the state**: `loading`, `failed` with its retry, `loaded`. `ProjectEffort` and `LinkChoices` have this shape already, so it becomes one shared type with one helper,
  taken from `useRiskLinks`. `LinkChoices` itself stands in `RiskDetailsPanel.tsx`.

## R-07: Numbers with changes on their way

- **Decision**: the page reads work items through `useWorkItemsView`. The same for boundaries is taken out of `useRiskLinks` as `useBoundariesView`, and `useRisksView` is new.
- **Rationale**: FR-004 and the edge case about changes that are still being stored. The queues live in `ProjectLayout`, so they run on this page too.
- **`WorkItemTotal`** gets the sums of the three numbers, which branches have already. The project total and the areas then come from the same walk over the items as in Work items.
- **Unknown areas**: when a work item names an area that is not loaded, Work items fetches both lists again. That effect becomes a hook that both pages use.

## R-08: Links to an entry

- **Decision**: `/risks#risk-{id}` uses the existing `useRevealFromHash`, which gets the prefix `risk-`. `/work-items#area-{id}` expands the area and focuses its heading; it does not go
  through the queue, because areas are not in it.
- **To-dos and links to a whole section** pass the state `focusHeading`. The headings of Areas, Work items, Risks and Boundaries take the focus with the existing `useFocusHeading`.
- **Links inside the page** (to-dos 5 and 6) scroll to the heading and focus it. They have a hash, so they also work in a new tab.
- **Entries that are not stored yet** have no id of the server. They are shown without a link until they do.

## R-09: The table on a phone

- **Decision**: elements with the roles of a table (`table`, `row`, `columnheader`, `cell`), placed by a grid. From a container width of `md` on it has columns, below that each row is
  a block with labels. The labels are in the page at every width and hidden where the headings are shown.
- **Rationale**: browsers drop the meaning of a `<table>` when its `display` changes, and explicit roles keep it. The list of work items does the same. There is one set of numbers,
  so none can be left out on a phone (FR-022).
- **Alternatives considered**: a second list for phones, which doubles what tests and screen readers have to cover; sideways scrolling, which FR-022 forbids.

- **Bars**: plain elements whose width and mark position are set from the numbers, as the constitution allows for values computed at runtime. The scale of a table goes from 0 to the
  largest share or target in it, so the bars can be compared. No chart library is needed.

## R-10: The matrix with dots

- **Decision**: `RiskHeatMap` renders the existing `MatrixTable` through `renderCell`. A cell with risks is one button that fills it and opens a `Popover` with the list of its risks. An empty cell is
  text. A cell shows up to 8 dots; with more, 8 dots and the number.
- **Rationale**: headings, colors, explanations and the width of 360 points are solved there. `Popover` opens on hover, focus and tap and lets the keyboard reach its links (FR-018).
- **8 dots**: two rows of four fit the narrowest cell, about 3.5 rem wide.
- **Name of the button**: likelihood, impact, level and number of risks, such as "Likely, Major, High: 1 risk".

## R-11: The switch between MH and MD

- **Decision**: a new `SegmentedControl` in `components/ui`, built on the `RadioGroup` of Base UI, with the group name "Unit of effort" and the text "1 MD = 8 MH" beside it.
- **Rationale**: it is one choice out of two that takes effect at once. The arrow keys change it, and a screen reader says which one is chosen.
- **Alternatives considered**: `Switch` has on and off, and neither unit is "on". `Tabs` promise other content. `RadioGroupField` is a form field with a label and errors, too large
  beside a heading.

## R-12: Notes and their texts

- **Decision**: the notes stand in `summary/notes.tsx` and get their numbers as properties. A test renders them with the numbers of the Test Project and compares them with
  [summary-texts.md](./summary-texts.md) through `src/test/specificationTexts.ts`, which already removes the braces.
- **Limits**: the rules and the notes read the same constants, so a note cannot name another limit (FR-030). `Limits` of the domain are repeated in `limits.ts`, as all limits are.
- **Reserve**: the note of feature 012 gets an optional last point with the percentage. Risks shows it without that point.
- **Links to settings** are written in three places now. They become one component `SettingsLink`.

## R-13: The Test Project in browser tests

- **Decision**: the six answers for the seeded Test Project are saved once from the running application as `src/test/testProject.json`, and used by the unit tests and by the stories.
- **Rationale**: FR-028 needs all areas, 100 leaves with their places, 11 risks and the boundaries. The document of the estimates has no ids and shortens names. The seed does not
  change, and a test of the server compares the seed itself with FR-028.
- **Alternatives considered**: reading the seed documents in the test. It would need a parser for three formats.

## R-14: Speed with large projects

- **Decision**: one `useMemo` for the calculation, because it walks up to 1,000 items and 500 risks. The list of boundaries gets `memo` only if the measurement at the end shows that switching the
  unit takes longer than 0.1 second (SC-008).
- **Rationale**: the constitution asks for a reason before memoizing. The unit changes texts only, so the calculation does not run again for it.
