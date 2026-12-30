# Texts: Notes on the Summary

**Feature**: [spec.md](./spec.md) (FR-029 to FR-031)

**Status**: approved by the developer on 2026-12-29, with the sentence about the bar; the notes "Without warranty" and "Possible risk range" were reworded in reviews C1b and C1c on the same day.
[Feature 016](../016-readable-summary/spec.md) (FR-024) renames notes and rewords some, as approved on 2026-12-30

These are the exact texts behind the (i) icons of the Summary. Text in {braces} is filled in from the open project; the values here are those of the Test Project.
Efforts and their unit follow the switch between MH and MD. "→" marks a link. Where a number is 1, the words around it are in the singular, such as "1 of 100 work items has no
estimate. It is missing from this number".

## Final numbers

**Without warranty**

> The expected effort of the project: the average effort, if the estimates are right.
>
> `Sum of the expected efforts of all estimated work items = {2,529.0} MH`
>
> - {14} of {100} work items have no estimate. They are missing from this number.
> - Risks are not included.
> - The range {2,179 to 2,879} MH should hold the real effort in {80} of 100 such projects.
> - Settings in use: confidence {80} %, correlation {0.2}, spread divisor {6}
>
> → Estimation settings
>
> → How it is calculated

The first point is left out when nothing is missing.

**With warranty**

> The effort without warranty, plus {20} % for fixing defects free of charge after delivery.
>
> `{2,529.0} × (1 + {20} %) = {3,034.9} MH`
>
> - Both ends of the range grow by the same percentage.
> - Risks are not included.
>
> → Warranty settings

**If risks happen**

> How much more effort it could be because of risks. It is not added to the final numbers.
>
> - **No risk**: nothing is added.
> - **On average**: the risk reserve, `sum of (likelihood × impact) = {404.6} MH`.
> - **Every risk**: `sum of all impacts = {1,460.4} MH`. All of them at once is very unlikely.
> - {2} of {11} risks are not rated and do not count.
> - A response lowers these numbers only after you lower the rating of the risk.
> - The warranty is a percentage of the estimate, so it does not grow with the risks.
>
> → How risks are rated

The fourth point is left out when every risk counts.

## To do before you send it

> This list checks the project for things that are missing or look odd. It shows only what applies:
>
> **Numbers are incomplete**
>
> - Work items without an estimate
> - Areas with a target above 0 % but no work items
> - Risks that are not rated
>
> **Worth a check**
>
> - Targets of the areas that do not total 100 %
> - Areas more than 10 points off their target
> - Work items that could blow up
> - Medium and High risks without a response
> - No risks at all
> - Assumptions nobody has confirmed yet
> - Boundaries with an outdated source
> - No exclusions at all

## Estimation

**Min**

> The effort if everything goes well: the sum of all optimistic numbers. All going well at once is unlikely, so this is not the lower end of the range.

**Most likely**

> The sum of all most likely numbers. The real effort is usually higher, because work can overrun by more than it can finish early.

**Max**

> The effort if most things go wrong: the sum of all pessimistic numbers. All going wrong at once is unlikely, so this is not the upper end of the range.

**Average**

> `(Min + Most likely + Max) ÷ 3`
>
> For comparison only. Nothing else is calculated from it.

**Expected**

> The effort to plan with. The final numbers are calculated from it.
>
> `(Min + 4 × Most likely + Max) ÷ 6`
>
> The most likely number counts four times, because it is the best guess of the three.
>
> → How it is calculated

**Share**

> How much of the project the area takes, compared with its target in Areas.
>
> `Expected effort of the area ÷ expected effort of all areas`, without the warranty
>
> The bar shows the share of the area, and the mark on it the target.
>
> - **On target**: up to 3 points off
> - **A bit off**: more than 3, up to 10 points
> - **Far off**: more than 10 points
> - Points are the plain difference: 20.4 % with a target of 8 % is 12.4 points over.
> - An area is not judged when nothing in it is estimated, or when the targets do not total 100 %.
> - While estimates are missing, the shares can still shift.
>
> These limits are our choice, not a standard. They are the same in every project.
>
> → Areas

**Warranty**

> {20} % of the total without warranty, in every column.
>
> → Warranty settings

## Widest estimates

> Work items whose estimate is so wide that it can move the whole project. The gap is the pessimistic minus the optimistic number. An item stands out when both are true:
>
> - The gap is at least 3 % of the project's expected effort: **{75.9} MH** here. Smaller ones hardly change the total.
> - The gap is at least as large as the item's own expected effort. Otherwise the item is only large, not uncertain.
>
> {9} of {86} estimated work items stand out. The list starts with the five widest gaps. Items without an estimate cannot be checked.
>
> These limits are our choice, not a standard. They are the same in every project.

## Risks

**Matrix**

> Each dot is one risk, and a + means more than five. Each risk stands in the cell picked for it in Risks.
>
> - The level and its color follow from the cell alone: likelihood × impact is less than 1 % for Low, 1 to 3 % for Medium, more than 3 % for High.
> - An impact entered in MH changes the expected extra effort, but not the cell.
> - {2} risks are not rated, so they have no dot.
>
> Likelihood, during this project:
>
> - **Likely, 70 %**: We would be surprised if it did not happen.
> - **Possible, 40 %**: Almost as likely as not.
> - **Unlikely, 20 %**: One in five projects like this one.
> - **Rare, 5 %**: It has happened somewhere, but we do not expect it.
>
> Impact, as a share of the expected effort:
>
> - **Minor, 1 %**: Lost in the noise. Nobody would change the plan.
> - **Moderate, 3 %**: Noticeable. Some work has to be moved.
> - **Major, 10 %**: The plan or the budget has to be agreed again.
> - **Severe, 25 %**: The project itself is in question.
>
> → How risks are rated

The point about risks that are not rated is left out when every risk is rated.

**Risk reserve**

The text of feature 012, [Note beside the reserve](../012-project-risks/risk-texts.md#note-beside-the-reserve), with one point more at the end of its list:

> - Here it is {404.6} ÷ {2,529.0} = {16.0} % of the expected effort.

## Costliest on average

> Risks that cost the most on average. A risk stands out when its expected extra effort is at least 1 % of the project's expected effort: **{25.3} MH** here.
>
> `Expected extra effort = likelihood × impact`
>
> {4} of {9} rated risks stand out. The list starts with the five highest. Risks that are not rated cannot be checked.
>
> The limit is our choice, not a standard. It is the same in every project.
>
> → How risks are rated

While the expected effort of the project is 0 or unknown, the notes "Widest estimates" and "Costliest on average" leave out the limit in MH and the sentence with the number of entries, and say instead:

> Nothing can stand out until the project has an expected effort.
