# Seed Boundaries: Test Project

**Feature**: [spec.md](./spec.md) (FR-009)

**Status**: approved by the developer on 2026-12-27

These are the exact boundaries the "Test Project" seed creates, in this order. They fit the fictional customer of
[seed-content.md](../006-admin-seeds/seed-content.md) and name the documents of [seed-documents.md](../009-project-documents/seed-documents.md).
This document is binding until the feature is implemented; afterwards the seed in the application is.

How to read it: "–" means empty. A description that does not fit into the table is the text between the `~~~~` lines under its number.

| Situation of FR-009 | Boundaries |
|---|---|
| 1 At least 4 of each type | 5 constraints, 5 assumptions, 4 exclusions |
| 2 No details; only a description; only a source; both | A4, E2; A2, A5; C1, C3 to C5, A1, E3, E4; C2, A3, E1 |
| 3 A current and an outdated source | C1; E1 |
| 4 One document as the source of several | "Requirements v2": C1, C4, C5 |
| 5 Exactly 500 characters; at most 20 | C3; C4 |
| 6 A description that scrolls in its popover | A3 |
| 7 Accented letters, an emoji, text that looks like markup | E4 |

## Constraints

| # | Text | Description | Source |
|---|------|-------------|--------|
| C1 | Personal data must be stored within the EU. | – | Requirements v2 |
| C2 | The portal must be in use before the meter reading campaign in October. | see below | Project brief |
| C3 | see below | – | Billing interface: how meter readings are sent, corrected or refused, and how invoices are read back |
| C4 | WCAG 2.2, level AA | – | Requirements v2 |
| C5 | Employees of the utility sign in with their company account, never with a password of the portal. | – | Requirements v2 |

### C2 description

~~~~text
About 60 % of all readings of the year arrive within three weeks of October.
If the launch is late, the call centre retypes them by hand for another year.
~~~~

### C3 text

~~~~text
Billing accepts readings only one by one, at most 20 per second, and has no connection from 1:30 to 3:00 every night. The portal must therefore keep readings in a queue, send them again after an interruption, and show the customer that a reading is being processed instead of an error. In the campaign the queue must not lose a single reading, and customer care must be able to see how many readings are waiting, which ones were refused and for what reason, without asking the people who run billing.
~~~~

## Assumptions

| # | Text | Description | Source |
|---|------|-------------|--------|
| A1 | The utility supplies all texts of the portal, also the translations. | – | Assumptions and open questions |
| A2 | Old accounts can be moved automatically. | Only accounts that were registered more than once need work by hand. | – |
| A3 | The payment gateway stays the same during the project. | see below | Kick-off meeting |
| A4 | The map server can answer requests from the internet. | – | – |
| A5 | An external company does the penetration test. | Our estimate covers the repairs, not the test. | – |

### A3 description

~~~~text
Finance changes its bank in spring. They mentioned at the kick-off meeting that the payment gateway may change with it, but nobody has decided anything yet.

The estimate counts on the current gateway. It covers one redirect to the payment page, one callback with the result, and the nightly comparison of payments with billing.

What a change would mean:

- The redirect and the callback have to be written again, because every provider has its own format and its own signature.
- The states of a payment have to be mapped again. The current gateway knows six, and the portal shows three of them.
- Refunds work differently with each provider. Some of them send no message when a refund is finished, so the portal would have to ask for it.
- The tests with real cards have to be repeated, and the test cards of the new provider have to be ordered in advance.
- Finance has to sign a new contract. The last time this took them eleven weeks.

What stays the same: the list of invoices, the way a customer chooses what to pay, and the rule that the portal never stores card numbers.

How we find out: finance expects the decision of the bank at the end of February. The project manager asks about it in every weekly meeting until then.

If the gateway changes before we start with payments, only the estimate of the integration has to be made again. If it changes later, the finished work is lost and the launch before October is at risk. In that case we suggest launching with the old gateway and changing it after the campaign.
~~~~

## Exclusions

| # | Text | Description | Source |
|---|------|-------------|--------|
| E1 | A direct connection to the software of property managers. | see below | Requirements v1 (outdated) |
| E2 | A native mobile app. | – | – |
| E3 | Calculating or correcting invoices. The billing system stays the source of truth. | – | Project brief |
| E4 | Cleaning up old texts with markup, such as `<b>důležité</b>` 💧. The portal shows them exactly as they are stored. | – | Texts in three languages |

The backticks in E4 only protect the markup in this table. They are not part of the text.

### E1 description

~~~~text
Version 1 of the requirements asked for it. It was moved to the second phase.
Until then, property managers upload a spreadsheet.
~~~~
