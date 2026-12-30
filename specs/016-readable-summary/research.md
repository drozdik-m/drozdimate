# Research: Readable Summary and Numbers

**Feature**: [spec.md](./spec.md) | **Date**: 2026-12-30

Sources: the code of features 003 to 015, and two trials outside the repository: the parser of the number field, and a typed lint rule over `src/frontend/src`. No new packages. Nothing was left as NEEDS
CLARIFICATION.

## R-01: One place for the number format

- **Decision**: a new folder `src/lib/numbers`. One constant names the language, `numberLocale = 'en'`. `formatNumber` is the only function that calls `Intl.NumberFormat`. Everything else that shows a
  number calls it, directly or through a function that knows the rules of its kind, such as `effort.ts`.
- **Rationale**: the browser knows the format of every language. English gives `12,345.12` and Czech `12 345,12` with spaces that do not break; both were tried. A constant fits, because the app has
  one language (FR-003).
- **Later languages**: the constant becomes a function that reads the chosen language. The callers stay the same. A few messages are built when the app loads, so a change of the language would need a
  reload, or those messages become functions. That belongs to the feature that adds languages.
- **Alternatives considered**: a React context with a hook. Messages of forms and queues are plain functions and could not use it. A translation library: too much for one language.

## R-02: Rounding stays where it is

- **Decision**: `effort.ts` still decides about decimals, from the rules of feature 008 (FR-023), and rounds halves up with its small correction. `formatNumber` gets the rounded number and the number of
  decimals to show.
- **Rationale**: FR-004. `Intl.NumberFormat` alone would round 1.45, which the computer holds as 1.4499999999999997, down.
- **One copy of the rounding**: `riskEffort.ts` repeats the correction today. It uses the shared function from now on.

## R-03: No line break inside a number

- **Decision**: a function `withUnit(text, unit)` joins a number with "MH", "MD" or "%" by a space that does not break. Ranges break only around "to".
- **Consequence for tests**: Testing Library treats such a space like a normal one when it compares texts on the page, but not when it compares accessible names. `aria-label`s therefore use normal spaces.

## R-04: Finding numbers that go around the format

- **Decision**: a lint rule of our own, `eslint/noPlainNumbers.js`, with type information from `typescript-eslint`, which is installed. In the source code without tests and stories it reports:
  - an expression of a number type as text in JSX or in a template literal;
  - `String(n)`, `n.toString()`, `n.toFixed()`, `n.toPrecision()` and `n.toLocaleString()`;
  - `new Intl.NumberFormat` outside `src/lib/numbers`.
- **Not for readers**: heading levels, CSS values, ids and input fields use `plainNumber(n)`. The name says at the place that it is meant so.
- **What it cannot see**: digits written into a text. Fixed numbers in explanations stay as they are (FR-001). The one limit written this way, "10,000" in `riskImpactMhRangeMessage` of `schemas.ts`, is taken from its constant.
- **Rationale**: FR-002 and FR-028. In the trial the rule found 200 places in 62 files, among them many that no search for `toLocaleString` shows, such as `{missingCount}`. A type that can also be other
  content, such as `ReactNode`, has to be left out, or it reports 329. "Number or string" has to be included, except in `String()`, which often reads ids: the API describes the number of users on the
  Administration page this way. The whole run took 17 seconds.
- **Alternatives considered**: a test that searches the source for certain words. It cannot see the type of `{count}`. The ready-made rule `restrict-template-expressions` does not look at JSX.

## R-05: Refusing typed separators

- **Decision**: `parseDecimal` moves to `src/lib/numbers` and gets a fourth answer, `separators`, with the number as it should be typed. It applies when the text is a valid number with a comma or a
  space before every group of three digits, and does not start with 0 ([table](./data-model.md#reading-a-typed-number)). Each schema then says "Type the number without separators: 1000.", but only when it would accept that
  number. Otherwise its usual message follows, because "1,000" as the target of an area would be refused twice.
- **Rationale**: FR-008. "1,000" is refused today, but with a message about decimals. "0,125" starts with 0, so it can only be a decimal number, and keeps that message.
- **"1,125"** could be meant as 1.125 or as 1125. It is refused either way. An estimate up to 1,000 MH then names its limit.

## R-06: The number field of shares and warranty

- **Finding**: `NumberField` leaves the reading to Base UI, which removes the separators of a language without a word. The field for targets follows the language of the browser. The warranty is set to
  Czech in every browser (feature 013, R-05), so it refuses "2,5" but takes "1,000" for 1. Tried with the component itself:

  | Typed | Read as English | Read as Czech, always for the warranty |
  | --- | --- | --- |
  | 2,5 | 25 | 2.5 |
  | 1,50 | 150 | 1.5 |
  | 1,000 | 1000 | 1 |

  In an English browser, "2,5" as the target of an area is therefore stored as 25. The plan of feature 013 listed this as open. FR-003, FR-007 and FR-008 do not allow either any more.
- **Decision**: `NumberField` keeps its look and its steps, but holds the typed text and passes it on, as the inputs of the estimation settings and of the known impact do. The schemas of the two forms read it with
  `parseDecimal`. The buttons and the arrow keys start from the number that `parseDecimal` reads, and do nothing while there is none. The Base UI number field is no longer used.
- **Consequence**: the values of `targetWorkloadShare` and `warranty` are texts in the forms and numbers after the schema. "Use default", "unsaved changes" and the preview of the share total compare the read numbers, so "10" and
  "10 " are the same. A text that cannot be read counts as a change. "10.0" was taken as 10 until now and is refused, because `parseDecimal` counts the typed decimals.
- **Alternatives considered**: a fixed `locale` for the Base UI field. English still reads "2,5" as 25, and Czech reads "1,000" as 1. Taking over single events of the Base UI field: it reads the text again when the field
  is left.

## R-07: Messages of the server

- **Decision**: eleven messages of the domain contain a number that can be 1,000 or more: eight limits of texts, the most work items of a project, the number of work items in an area, and the efforts in "The most likely effort must be between …". They get the English format with the
  invariant culture. The messages with a fixed "1,000" and "10,000" are right already.
- **Rationale**: FR-001 names messages. The browser checks the same limits first, so people rarely see these.
- **FR-001** leaves these numbers with their text. When the app gets a second language, texts of the server have to be translated by their error codes, with their numbers.

## R-08: Sections

- **Decision**: a component `SummarySection` with a heading, an optional icon tile, note, links and the guidance background. Its heading level is 3, or 4 for "Costliest on average" inside Risks.
- **Icons**: Estimation `Layers`, as Areas in the menu, because its rows are the areas. Risks `ShieldAlert` and Boundaries `Fence` as in the menu. Widest estimates has nothing in the menu and gets `MoveHorizontal`.
- **Colors**: two new semantic tokens. `--color-guidance-surface` has the value of `--color-surface-sunken`, which stays the color of total rows. `--color-highlight-surface` is `ink-100` for the column Expected. Both join the
  contrast tests of the tokens (FR-027).

## R-09: Tables that become blocks

- **Decision**: Estimation keeps its grid with table roles (feature 015, R-09), with a new order of columns. Widest estimates and Costliest on average share one internal `StandoutTable` built the same way, which also has the loading, failed
  and empty state and the button "Show all". It replaces `StandoutList`.
- **From a container width of `md`** they have columns, below that blocks ([table](./data-model.md#columns-and-blocks)). The phone shows the same elements, so no number can be missing.
- **Expected in one color from top to bottom**: the color belongs to the cells, and the gap between the columns becomes their padding, so that the rows do not cut it.
- **Bars** of the widest estimates start at 0 and end at the largest pessimistic number of all entries that stand out, so they do not jump when the others are shown.
  The entries know only their gap today, so `StandoutWorkItem` also gets `min` and `max` from the estimate. Nothing is calculated for them.
- **Average** is a state of the table and starts hidden.

## R-10: The matrix

- **Decision**: `MatrixTable` keeps its header, explanations included (review C1h). With the new property `info` it has one (i) icon for both axes, and shows the explanations from a container width of `sm` instead of `md`. Only the Summary uses it. The matrix that picks a rating stays as it is (spec, Assumptions).
- **Explanations** of the steps also stand in the note of the matrix, because a narrow matrix hides them. They come from `riskScales.ts`, so they stand in one place.
- **Dots**: the limit goes from eight to five, and the "+" is a tile in ink. The name of the button has the exact number, and so has the opened list.
- **Paler cells** without risks mix the color of their level with the surface. The text itself is not made transparent, so it keeps its contrast, which axe checks in the stories (FR-027).
- **Impact without "about"**: `impactAxis` takes the form of the note as a parameter. The rounding stays.

## R-11: Figures beside the matrix

- **Decision**: a new component `RiskFigures` with the reserve, its percentage and the badges by level. `RiskReserveSummary` loses the two properties that feature 015 added for the Summary and is used by the section Risks only.
- **Rationale**: the two looks have nothing in common any more, and the data stays shared.

## R-12: Boundaries

- **Decision**: `Collapsible` gets an optional count beside its title. `BoundarySummary` uses it for all three groups and takes the names and explanations from `boundaryTypes.ts`. The rows are a list with the look of the rows in Boundaries, on the background of the page (review C1i).
- **Rationale**: the rows in Boundaries are made for editing and dragging. Reusing them would mean switching off nearly all they do.
- **Descriptions** are no longer needed, so `SummaryBoundary` loses them.

## R-13: Links

- **Inside the page**: the parts are `to-do`, `estimation` and `widest-estimates`. `blow-up` is gone. `PartLink` becomes a component of its own, because the warning uses it too.
- **To-do 9**: `/boundaries#assumptions` unfolds the group and puts the focus on its heading, as `#area-{id}` does in Work items.
- **The same words twice**, such as "Open Boundaries", are followed by the finding for screen readers only (FR-014).

## R-14: Testing the Czech format

- **Decision**: one test file replaces the module with the constant `numberLocale` by one that says `cs`, and renders the Summary, Work items, Risks and Settings with the Test Project. It checks known numbers, and that no other text contains a number with an English
  separator. Texts a person typed, such as "about 1,900 people" in the Test Project, and fixed numbers in explanations are left out.
- **Rationale**: it changes exactly the one place, so it proves FR-002 and SC-002.

## R-15: Texts and their approval

- **Decision**: [summary-texts.md](../015-project-summary/summary-texts.md) stays the source of the notes. Its numbers change together with `effort.ts`, and its places and names (FR-024) before the parts that use them, because a test compares it with the page. The to-do texts stand in FR-014 of the spec. A test reads that table and compares it with the page,
  as the tests of the notes do.
- **Rationale**: the developer went on with the spec as it stands, after the five texts that the mockup does not show were pointed out.

## R-16: Speed

- **Decision**: `formatNumber` keeps one formatter for each number of decimals. Nothing is memoized in addition.
- **Rationale**: building a formatter is slow, using one is not. A page of Work items shows up to 4,000 numbers. The measurement of feature 015 (SC-008) and that of Work items are repeated at the end (SC-009).
