# Seed Risks: Test Project

**Feature**: [spec.md](./spec.md) (FR-024)

**Status**: approved by the developer on 2026-12-28

These are the exact risks the "Test Project" seed creates, in this order. They fit the fictional customer of
[seed-content.md](../006-admin-seeds/seed-content.md), the work items there and the boundaries of
[seed-boundaries.md](../010-project-boundaries/seed-boundaries.md). This document is binding until the feature is implemented; afterwards the seed in the
application is.

"–" means empty. A text that does not fit into the table is between the `~~~~` lines under its number.

| Situation of FR-024 | Risks |
|---|---|
| 1 Every likelihood, impact, level and response | R2 to R8, R10, R11 |
| 2 Only a text; every detail | R1; R2 |
| 3 Without own impact; with; of 0; with own impact but no rating | R3; R2; R8; R9 |
| 4 Linked to a work item; an assumption; both; two to the same item | R6; R3, R7; R2; R4 and R5 |
| 5 Exactly 500 characters; at most 40 | R10; R11 |
| 6 A description that scrolls in its popover | R2 |
| 7 Accented letters, an emoji, text that looks like markup | R11 |

## Risks

| # | Text | Rating | Own impact | Response | Work item | Boundary |
|---|------|--------|------------|----------|-----------|----------|
| R1 | Because the call centre loses two people in summer, nobody may have time for our tests, which means mistakes are found late. | – | – | – | – | – |
| R2 | Because finance changes its bank in spring, the payment gateway may change too, which means writing the integration again. | Possible, Moderate | 120 | Reduce | Integrations → Payment gateway | A3 |
| R3 | Because the map server is ten years old, it may refuse requests from the internet, which means we have to put a server of our own in front of it. | Possible, Minor | – | Avoid | – | A4 |
| R4 | Because we still have no access to the test environment of billing, we may build against its description only, which means a second round of changes. | Likely, Major | – | Reduce | Integrations → Billing system | – |
| R5 | Because billing accepts readings only one by one, the queue may not empty in time during the campaign, which means a new way of sending them. | Rare, Severe | – | Accept | Integrations → Billing system | – |
| R6 | Because about 1,900 people registered more than once, the clean-up may take much longer, which means the production migration has to wait. | Possible, Major | – | Transfer | Data migration → Clean up duplicate accounts | – |
| R7 | Because nobody has started the translations, they may arrive late, which means testing the Ukrainian pages twice. | Likely, Minor | – | Accept | – | A1 |
| R8 | Because the launch date is fixed, any delay may push us past October, which means the call centre retypes the readings for another year. | Unlikely, Severe | 0 | Reduce | – | – |
| R9 | Because nobody has said how long meter photos may be kept, we may have to delete old ones, which means another nightly job. | – | 40 | – | – | – |
| R10 | see below | Unlikely, Moderate | – | – | – | – |
| R11 | Výpadek <b>SMS</b> brány 💧 | Rare, Moderate | – | Accept | – | – |

### R2 description

~~~~text
Finance mentioned the new bank at the kick-off meeting. Nobody has decided yet whether the payment gateway changes with it.

What would have to be done again:

- The redirect to the payment page and the callback with the result, because every provider has its own format and signature.
- The states of a payment. The current gateway knows six, and the portal shows three of them.
- The nightly comparison of payments with billing.
- The tests with real cards, and the test cards have to be ordered in advance.

What stays the same: the list of invoices, the way a customer chooses what to pay, and the rule that the portal never stores card numbers.

Where the 120 MH come from: we changed a payment gateway in an earlier project, and it took three weeks.

How we find out: finance expects the decision of the bank at the end of February. The project manager asks about it in every weekly meeting until then.
~~~~

### Notes about the response

| # | Note |
|---|------|
| R2 | Keep everything that knows the provider in one place, and build payments last. |
| R3 | Network operations test the server from outside before we start with the outage map. |
| R4 | Ask for the access every week. Until then, we test against a copy of the interface that we build ourselves. |
| R6 | The utility cleans up the duplicates. We deliver the list and the rules. |

R5, R7, R8 and R11 have a response without a note.

### R10 text

~~~~text
Because property managers send their spreadsheets in many different forms, the import may refuse a large part although the readings are correct, which means that customer care must answer the same questions again and again, that we have to add a step in which a manager says what each column contains, that this step has to be designed, translated into three languages and tested with real sheets, and that the managers who tried it in the first week and gave up have to be asked to try it once more.
~~~~

## Expected numbers

The project expects 2529.0 MH ([seed-estimates.md](../008-pert-estimates/seed-estimates.md#expected-totals)). The seed test and the unit tests of the browser
use these numbers. The impact is given with one decimal for the tests; the matrix shows whole numbers from 10 MH on (FR-016).

| # | Level | Impact (MH) | Expected extra effort (MH) |
|---|-------|-------------|----------------------------|
| R2 | Medium | 120.0 | 48.0 |
| R3 | Low | 25.3 | 10.1 |
| R4 | High | 252.9 | 177.0 |
| R5 | Medium | 632.3 | 31.6 |
| R6 | High | 252.9 | 101.2 |
| R7 | Low | 25.3 | 17.7 |
| R8 | High | 0.0 | 0.0 |
| R10 | Low | 75.9 | 15.2 |
| R11 | Low | 75.9 | 3.8 |
| **Reserve** | | | **404.6** |

2 of 11 are not rated (R1 and R9).
