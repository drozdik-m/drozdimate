# Texts: Risks

**Feature**: [spec.md](./spec.md) (FR-017, FR-029)

**Status**: corrected and approved by the developer on 2026-12-28

These are the exact texts of the "Risks" part of the project's Settings and of the note beside the risk reserve. The names, percentages and explanations of
likelihoods, impacts and responses are those of FR-008, FR-009 and FR-018 and are not repeated here. "→" marks a link.

## Risks (in Settings)

**Introduction**

> A risk is something that may or may not happen. In the project's Risks, you place each one in a matrix instead of guessing hours directly.
>
> The scales are the same in every project and cannot be changed.

"Risks" is a link to the section of the project.

**Likelihood**

> How probable it is that the risk happens during this project. Pick the closest one.

Then the table of FR-008: name, percentage, explanation.

> Practically certain? Then it is not a risk. Add it to the work items.

**Impact**

> How much extra effort it would cost if it happened, as a share of the project's expected effort.

Then the table of FR-009: name, percentage, explanation, and "In this project" with the number in MH. Without an expected effort, that column is left out, and
below the table stands:

> Estimate some work items to see the impact in MH.

**The matrix**

Then the matrix of FR-010 with its headings and colors, for reading only.

> The level says how much a risk deserves your attention. It follows from likelihood × impact:
>
> - **Low**: less than 1 % of the expected effort. Keep it on the list.
> - **Medium**: 1 to 3 %. Decide on a response.
> - **High**: more than 3 %. Decide on a response before you promise a price or a date.

**From a cell to MH**

> `Expected extra effort = likelihood × impact`
>
> - A project expects 1,000 MH. A risk is Possible (40 %) and Major (10 %).
> - Impact: 10 % of 1,000 = 100 MH
> - Expected extra effort: 40 % of 100 = **40 MH**
>
> Do you know the impact in MH? Enter it below the matrix, and it is used instead of the share. With 120 MH, the same risk has 40 % of 120 = **48 MH**. The level
> stays, because it follows from the cell alone.

**Risk reserve**

> `Reserve = sum of the expected extra effort of all risks`
>
> - It is effort to keep aside. It is never added to your estimates.
> - It is an average. A single large risk that happens can cost far more than the whole reserve, so look at the largest ones by themselves.
> - Risks that are not rated do not count.

## Note beside the reserve

Opens from the (i) icon.

> The extra effort to keep aside for risks. It is not part of the expected effort of the project.
>
> `Reserve = sum of (likelihood × impact) of all risks`
>
> - It is an average. A single large risk that happens can cost far more than the whole reserve, so look at the largest ones by themselves.
> - Usual ups and downs of the work belong in the optimistic and pessimistic numbers. Counting them here too would count them twice.
> - Risks that are not rated do not count.
>
> → How risks are rated
