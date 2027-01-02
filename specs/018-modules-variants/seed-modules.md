# Seed Modules and Variants: Test Project

**Feature**: [spec.md](./spec.md) (FR-035)

**Status**: approved by the developer on 2027-01-01

These are the modules and variants the "Test Project" seed creates, in this order, and the entries it assigns. They fit the work items of [seed-estimates.md](../008-pert-estimates/seed-estimates.md), the
boundaries of [seed-boundaries.md](../010-project-boundaries/seed-boundaries.md) and the risks of [seed-risks.md](../012-project-risks/seed-risks.md), none of which change. This document is binding until the feature is
implemented; afterwards the seed in the application is.

| Situation of FR-035 | Where |
|---|---|
| 1 At least 4 modules; 3 variants, one with every module | 8 modules; "Complete portal" |
| 2 Work items in 3 areas; no description; no entry | M1 and M5; M5; M8 |
| 3 A branch with an own module; a branch with items of different modules; work without a module in most areas | "Payment gateway", "Back office for customer care" and "Shared access…"; "Contracts" and "Pages"; all 11 areas with work items |
| 4 A risk with an own module; one that follows its work item; a boundary of each type | R3, R9, R10; R2; C5, A3, A4, E1 |
| 5 Exactly 60 characters; accented letters in a description | M8; M2 |

## Modules

The seed chooses no colors. The domain gives them in the order of FR-004.

| # | Name | Color | Description |
|---|------|-------|-------------|
| M1 | Online payments | Violet | Paying invoices by card, the result of a payment, a change of the payment method and the daily comparison with billing. |
| M2 | Back office for customer care | Indigo | see below |
| M3 | Meter photos | Blue | Adding a photo of the meter to a reading, and storing it. |
| M4 | Bulk readings for property managers | Cyan | Sending the readings of many meters at once in a spreadsheet. |
| M5 | Outage map and notices | Teal | – |
| M6 | Shared access for household members | Olive | Inviting other people of a household to an account by e-mail, and ending their access. |
| M7 | Moving house | Orange | Ending a contract at the old address and starting one at the new address. |
| M8 | Smart water meters that send their readings by radio network | Brown | Receiving readings from meters that send them by themselves. |

### M2 description

~~~~text
Pages for the employees of the utility: search for a customer, check unusual readings and announce outages.
The search also finds names typed without accents, such as "Dvorakova" for Dvořáková.
~~~~

## Assigned entries

Only own modules. Everything below a branch follows it.

| Module | Work items | Risks | Boundaries |
|--------|------------|-------|------------|
| M1 | Integrations → Payment gateway (branch); Backend development → Contracts → Change of payment method; Frontend development → Pages → Payment result | – (R2 follows "Payment gateway") | A3 |
| M2 | Frontend development → Back office for customer care (branch); Architecture → SSO | – | C5 |
| M3 | Architecture → Decision: how to store meter photos; Backend development → Meter readings → Accept a reading → Store the meter photo | R9 | – |
| M4 | UX and UI design → User research → Interviews with 3 property managers; Backend development → Meter readings → Bulk import for property managers | R10 | E1 |
| M5 | Integrations → Map server; Frontend development → Pages → Outage map, Outage detail; Backend development → Notifications → E-mail templates → Planned outage | R3 | A4 |
| M6 | Backend development → Accounts and sign-in → Shared access for household members (branch); Frontend development → Pages → Household members | – | – |
| M7 | Backend development → Contracts → Moving house; Frontend development → Pages → Moving house | – | – |
| M8 | – | – | – |

## Variants

| # | Name | Modules |
|---|------|---------|
| V1 | Basic portal | M3 |
| V2 | Portal with payments | M1, M2, M3, M6 |
| V3 | Complete portal | M1 to M8 |

## Expected numbers

With the default settings of the estimation and a warranty of 20 %, calculated by a script from the approved estimates. The seed test and the unit tests of the browser use them.

| Module | Leaves | Not estimated | Expected | Risks | Boundaries | In variants |
|--------|--------|---------------|----------|-------|------------|-------------|
| M1 | 5 | 1 | 87.3 | 1 | 1 | 2 |
| M2 | 5 | 1 | 99.3 | 0 | 1 | 2 |
| M3 | 2 | 0 | 39.3 | 1 | 0 | 3 |
| M4 | 2 | 1 | 19.3 | 1 | 1 | 1 |
| M5 | 4 | 3 | 8.7 | 1 | 1 | 1 |
| M6 | 3 | 0 | 62.0 | 0 | 0 | 2 |
| M7 | 2 | 0 | 110.7 | 0 | 0 | 1 |
| M8 | 0 | 0 | none | 0 | 0 | 1 |
| Work in every variant | 77 | 8 | 2102.4 | 7 | 10 | |

The exact values add up to 2529.0. The rounded ones add up to 2529.0 as well.

| | Basic portal | Portal with payments | Complete portal | All work |
|---|---|---|---|---|
| Leaves, not estimated | 79, 8 | 92, 10 | 100, 14 | 100, 14 |
| Expected effort | 2141.7 | 2390.4 | 2529.0 | 2529.0 |
| Range at 80 % | 1847 to 2437 | 2060 to 2721 | 2179 to 2879 | 2179 to 2879 |
| With warranty | 2570.1 | 2868.5 | 3034.9 | 3034.9 |
| Range with warranty | 2216 to 2924 | 2472 to 3265 | 2614 to 3455 | 2614 to 3455 |
| Risk reserve | 280.6 | 361.1 | 404.6 | 404.6 |
| Risks, not rated | 8, 2 | 9, 2 | 11, 2 | 11, 2 |
| Constraints, assumptions, exclusions | 4, 3, 3 | 5, 4, 3 | 5, 5, 4 | 5, 5, 4 |
| Areas far off their target | Testing | Testing | Testing | Testing |
| Work items that stand out | 11 | 11 | 9 | 9 |
| Risks that stand out | R4, R6, R5 | R4, R6, R2, R5 | R4, R6, R2, R5 | R4, R6, R2, R5 |
| Modules not included | M1, M2, M4 to M8 | M4, M5, M7, M8 | none | none |

"Complete portal" and "All work" are equal, because the variant contains every module. "All work" has the numbers of features 015 to 017. Its to-dos gain number 12, "**1** module has no description" (M5), which every variant shows.

## Card and dialog of the seed

> Creates a project called "Test project" with documents, boundaries, areas, over 100 work items, risks, modules and variants covering the situations the project pages handle. You become its only member. Each run creates another project.
