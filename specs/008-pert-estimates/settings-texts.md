# Settings Texts and Notes: Estimation

**Feature**: [spec.md](./spec.md) (FR-019, FR-020, FR-033, FR-036, FR-038, FR-039)

These are the exact texts of the "Estimation" part of the project's Settings. "Source" lines are links that open in a
new tab. The numbers in the examples follow the calculation rules of the spec, with the other two settings at their
defaults. Estimates are written in the order optimistic / most likely / pessimistic.

The notes behind the (i) icons in the Work items section are at the [end of the texts](#notes-in-work-items).

## Introduction

> These numbers control how wide the ranges are. They never change your estimates or the expected effort.
>
> - Not sure? Keep the defaults.
> - Examples are written as optimistic / most likely / pessimistic, such as 1 / 2 / 6.

## Correlation between items

**Description**

> How much your items tend to overrun together. If one turns out harder than expected, others probably will too.
>
> - **0**: every item has its own luck. Good and bad surprises cancel out.
> - **1**: everything goes well or badly at once.
> - Higher number, wider ranges.

**How to choose**

> | Use | When |
> |-----|------|
> | 0 | Better not. Large projects look far more certain than they are |
> | 0.2 (default) | You want the common rule of thumb |
> | 0.3 | You want the default of a handbook used by the US Department of Defense and NASA |
> | 0.63 | You know nothing else. Christian Smart's advice, who finds 0.2 too low |
>
> These values come from space and defence projects. There is no established value for software.

**Example**

> 100 items of 1 / 2 / 6, 250 MH expected:
>
> - **0**: 239 to 261 MH
> - **0.2**: 201 to 299 MH
> - **0.3**: 191 to 309 MH
> - **0.63**: 165 to 335 MH

**Sources**: S1, S2 (page 158)

## Spread divisor

**Description**

> How much you trust your optimistic and pessimistic numbers. Lower number, wider ranges.
>
> It turns the gap between these two numbers into the uncertainty of an item. Ranges are calculated from that:
>
> `Uncertainty of an item = (pessimistic − optimistic) ÷ spread divisor`
>
> - Example 1 / 2 / 6 with 6: (6 − 1) ÷ 6 = 0.83 MH
> - The same item with 2.6: (6 − 1) ÷ 2.6 = 1.92 MH
> - The PERT formula has another 6, in the expected effort. That one never changes.

**How to choose**

> Think of finished work. How often did the actual effort land between the two numbers?
>
> | Use | When it landed between them |
> |-----|-----------------------------|
> | 6 (default) | Practically always. The classic PERT value |
> | 3.3 | 9 times out of 10 |
> | 2.6 | 8 times out of 10 |
> | 2.1 | 7 times out of 10 |
> | 1.4 | Half of the time |
>
> Most people are too optimistic here. In software projects, ranges that people were 90 % sure of were right only 60 to
> 70 % of the time. That is about 2.

**Example**

> 100 items of 1 / 2 / 6, 250 MH expected:
>
> - **6**: 201 to 299 MH
> - **2.6**: 138 to 362 MH

**Sources**: S3, S4

## Range confidence

**Description**

> How sure you want to be that the actual effort ends inside the range. Higher number, wider ranges.
>
> At 80 %, if the estimates are good, out of 10 projects like this one:
>
> - 8 end inside the range
> - 1 ends below it
> - 1 ends above it

**How to choose**

> | Use | When |
> |-----|------|
> | 50 % | You compare options. The range is missed every second time |
> | 80 % (default) | You do everyday planning |
> | 90 or 95 % | An overrun would be expensive |
>
> No level is right for every project. It depends on how much risk you accept.

**Example**

> 100 items of 1 / 2 / 6, 250 MH expected:
>
> - **50 %**: 224 to 276 MH
> - **80 %**: 201 to 299 MH
> - **95 %**: 176 to 324 MH

**Sources**: S2 (page 159)

## How it is calculated

Collapsed until the member opens it. "How it is calculated" is the title that opens and closes it. Formulas stand on their
own lines.

> **1. One item**
>
> `Expected = (optimistic + 4 × most likely + pessimistic) ÷ 6`
>
> - The classic PERT formula. Its 6 is fixed and is not the spread divisor.
> - Example 1 / 2 / 6: (1 + 4 × 2 + 6) ÷ 6 = **2.5 MH**
>
> **2. Many items**
>
> `Total = sum of the expected numbers`
>
> - Ten such items: 10 × 2.5 = **25 MH**
>
> **3. The uncertainty of an item**
>
> `Uncertainty of an item = (pessimistic − optimistic) ÷ spread divisor`
>
> - Your spread divisor goes in here. Classic PERT always divides by 6, the default.
> - Example 1 / 2 / 6 with 6: (6 − 1) ÷ 6 = **0.83 MH**
> - The same item with 2.6: (6 − 1) ÷ 2.6 = **1.92 MH**
>
> **4. The range**
>
> `Range = total ± factor × combined uncertainty`
>
> - The factor follows from the range confidence: 0.67 for 50 %, 1.28 for 80 %, 1.65 for 90 % and 1.96 for 95 %
> - Ten such items combined, with a spread divisor of 6 and a correlation of 0.2: 4.4 MH
> - Range at 80 %: 25 ± 1.28 × 4.4 = **19 to 31 MH**
> - The same ten items with a spread divisor of 2.6: **12 to 38 MH**
> - Never below 0. With only a few items, it is a rough guide.
>
> **How uncertainties are combined**
>
> `√( (1 − correlation) × sum of the squared uncertainties + correlation × (sum of the uncertainties)² )`
>
> - Correlation 0: they partly cancel out.
> - Correlation 1: they add up in full.

## Further reading

> The book behind this way of estimating:

**Sources**: S5

## Notes in Work items

Each note opens from an (i) icon (FR-038). Text in braces is replaced by the project's own values. "→" marks a link to
the place in Settings.

**Optimistic** (table heading)

> The effort if everything goes well.
>
> - On a branch: the sum of its items. All going well at once is unlikely.

**Most likely** (table heading)

> The effort you consider the most probable, within your range.
>
> - On a branch: the sum of its items.

**Pessimistic** (table heading)

> The effort if most things go wrong, short of a disaster.
>
> - On a branch: the sum of its items. All going wrong at once is unlikely.

**Expected** (table heading)

> The effort to plan with, calculated from your three numbers.
>
> `(optimistic + 4 × most likely + pessimistic) ÷ 6`
>
> - On a branch: the sum of its items.
>
> → How it is calculated

**Total of an area**

> The expected effort of this area, and the target range.
>
> - Only items without children are estimated and counted.
> - Items without an estimate are not included.
> - In use: confidence {80 %}, correlation {0.2}, spread divisor {6}
>
> → Estimation settings
> → How it is calculated

**Total of the project**

> The expected effort of the project, and the target range.
>
> - Only items without children are estimated and counted.
> - Items without an estimate are not included.
> - Do not add up the ranges of areas. Surprises in different areas partly cancel out.
> - In use: confidence {80 %}, correlation {0.2}, spread divisor {6}
>
> → Estimation settings
> → How it is calculated

## Sources

The title opens the app's own copy, in `src/frontend/src/assets/sources`, and "Original" beside it opens the address. Without
a copy, the title opens the address. A page number leads to that page of the copy.

| # | Shown as | Address | Copy |
|---|----------|---------|------|
| S1 | Christian Smart: Robust Default Correlation for Cost Risk Analysis (2013) | https://www.iceaaonline.com/wp-content/uploads/2014/10/Smart-RobustDefaultCorrelation.pdf | smart-robust-default-correlation-2013.pdf |
| S2 | US Government Accountability Office: Cost Estimating and Assessment Guide (2020) | https://www.gao.gov/products/gao-20-195g | gao-20-195g-cost-estimating-guide-2020.pdf |
| S3 | Magne Jørgensen: The Ignorance of Confidence Levels in Minimum-Maximum Software Development Effort Intervals (2014) | https://cms.simula.no/sites/default/files/publications/Simula.simula.2500.pdf | jorgensen-ignorance-of-confidence-levels-2014.pdf |
| S4 | Malcolm, Roseboom, Clark, Fazar: Application of a Technique for Research and Development Program Evaluation (1959), the origin of PERT | https://doi.org/10.1287/opre.7.5.646 | none: sold by its publisher |
| S5 | Steve McConnell: Software Estimation: Demystifying the Black Art (2006) | https://www.oreilly.com/library/view/software-estimation-demystifying/0735605351/ | none: a book on sale |

## What was checked

Checked on 2026-12-23:

- **S1**: read. The document supplied by the user is the same file as the one at the address. It calls 0.2 "a commonly
  used value", finds it too low and recommends 0.63.
- **S2**: pages 157 to 159 read in the copy published by the US Department of Energy. Footnote 36 on page 158 gives the
  0.3 of the Joint Agency Cost and Schedule Risk Handbook. Page 159 says that no specific confidence level is considered
  a best practice.
- **S3**: read. The 60 to 70 % are quoted there from an earlier study by the same author.
- **S4**: its text was not accessible. A later study confirms what the texts above say about it: PERT was first proposed
  there, and PERT assumes a standard deviation of one sixth of the range (Roos, den Hertog: [A distributionally robust
  analysis of the program evaluation and review technique](https://pure.uva.nl/ws/files/67449995/1_s2.0_S0377221720308316_main.pdf),
  2021).
- **S5**: not read. It is listed as further reading, and no text above relies on it.
- The addresses of S2, S4 and S5 refuse automated requests, so a person has to open them once before release.
- **Copies** (2026-12-26): S2 is the copy of the US Department of Energy, with the pages 158 and 159 as pages 170 and 171 of
  the file. Origin and rights of each copy are in `src/frontend/src/assets/sources/README.md`.
- The divisors follow from the normal distribution: twice the k of FR-017 for the same percentage.
