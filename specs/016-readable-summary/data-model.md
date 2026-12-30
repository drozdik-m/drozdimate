# Data Model: Readable Summary and Numbers

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

Nothing is stored, and no calculation changes. This document lists the rules for showing and reading numbers, and what the parts of the page show.

## Showing a number

| Kind | Decimals | From 10,000 | Example |
| --- | --- | --- | --- |
| Entered effort or a sum of them | Up to 2, no zeros at the end | Whole | 1,346.25 |
| Expected effort, average, reserve, extra effort | 1 | Whole | 2,529.0 |
| End of a range | Whole if the expected effort is shown as 10.0 or more, else 1 | Whole | 2,179 |
| Impact in the headings of the matrix | 1 below 10, else whole | Whole | 253 |
| Actual share, share of the project, points | 1 | – | 8.3 % |
| Target, warranty, confidence, likelihood, impact in percent | As stored | – | 20 % |
| Correlation, spread divisor | As stored | – | 0.2 |
| Count, limit | Whole | Whole | 1,000 |

Steps: convert to the unit, round halves up, decide about the decimals, apply the number format, add the unit. A plus stands only before an extra effort that is not shown as 0.

## Reading a typed number

`parseDecimal(text, maxDecimals)`. Spaces around the text do not count.

| Answer | When | Example with two decimals |
| --- | --- | --- |
| `value` | Digits, with at most one comma or point | "0,5" is 0.5 |
| `empty` | Nothing typed | "" |
| `separators`, with the number to type | One to three digits, the first not 0, then groups of three, each after a comma or a space, the same one each time. Decimals may follow, as many as allowed: after commas only with a point, after spaces with either | "1,000" → 1000; "1 346,25" → 1346.25; "1,346.25" → 1346.25 |
| `tooManyDecimals` | More decimals than allowed, unless `separators` applies | "0,125"; "1.125" |
| `notANumber` | Anything else | "12a"; "1,00,000"; "-1" |

A space here is any kind of space, also the one that does not break, because the Czech format uses it.

**Fields and their schemas**: O, M and P; the known impact; correlation; spread divisor; target of an area; warranty. The last two allow no decimals. Each keeps its messages for limits and decimals.

**Which message**: the one about separators, when the field would accept the number without them. Else the usual one of the field, so "1,000" as a target says "An area share must be a whole number from 0 to 100."

## Parts of the page

| Part | Heading level | Icon | Guidance background | Address | Links to |
| --- | --- | --- | --- | --- | --- |
| Final numbers, with "If risks happen" | 3 | – | – | – | Work items, Risks |
| To do before you send it | 3 | – | yes | `#to-do` | – |
| Estimation | 3 | `Layers` | – | `#estimation` | Work items |
| Widest estimates | 3 | `MoveHorizontal` | yes | `#widest-estimates` | Work items |
| Risks | 3 | `ShieldAlert` | – | – | Risks, How risks are rated |
| Costliest on average, inside Risks | 4 | – | yes | – | – |
| Boundaries | 3 | `Fence` | – | – | Boundaries |

What a part needs and says while something is loading or missing stays as in [feature 015](../015-project-summary/data-model.md#states-of-the-parts), with these additions:

| Situation | Shown |
| --- | --- |
| Nothing estimated | No table and no button for the average. "3 areas without effort: …" names all areas |
| Every area has effort | No line below the table |
| No risks | Risks says so. No matrix, figures or "Costliest on average" |
| Risks without a rating only | The matrix without dots, the badge "2 not rated", "Nothing stands out." |
| Risks loaded, work items not | The matrix without MH in its headings. The figures and "Costliest on average" offer another try |

An area is "without effort" when none of its work items is estimated, or when it has none. An area estimated with 0 MH has a row.

## Columns and blocks

From a container width of `md` on, the columns stand in this order. Below that, each entry is a block.

| Table | Columns | Block, first line | Block, then |
| --- | --- | --- | --- |
| Estimation | Area, **Expected**, Share / target, Min, Most likely, Max, (Average) | Area, with its missing estimates | Expected and Share / target; Min, Most likely, Max, (Average) |
| Widest estimates | Work item with its place, Min to max, Expected, **Gap**, Of the project | Work item with its place | Gap and Of the project; the bar; Expected |
| Costliest on average | Level, Risk with its likelihood and impact, **Extra effort**, Of the project | Level and extra effort | Risk with its likelihood and impact; Of the project |

The bar of a work item runs from `min` to `max`, its optimistic and its pessimistic number. Both are new in `StandoutWorkItem`.

"If risks happen" and the matrix keep their columns at every width from 320 points on.

## A cell of the matrix

| Risks | Shown | Name for screen readers |
| --- | --- | --- |
| 0 | The level, on a paler color. No button | "Low" |
| 1 to 5 | One dot each, and the level | "Likely, Major, High: 1 risk" |
| 6 or more | Five dots, the "+", and the level | "Unlikely, Minor, Low: 7 risks" |

The opened list starts with the number of risks, such as "7 risks", and then names all of them.
