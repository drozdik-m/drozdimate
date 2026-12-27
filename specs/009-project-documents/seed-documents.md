# Seed Documents: Test Project

**Feature**: [spec.md](./spec.md) (FR-030)

**Status**: approved by the developer on 2026-12-27

These are the exact documents the "Test Project" seed creates, in this order. They belong to the fictional customer of
[seed-content.md](../006-admin-seeds/seed-content.md). This document is binding until the feature is implemented; afterwards the seed in the
application is.

How to read it: the short description and the content are the text between the `~~~~` lines. "–" means empty.

| # | Name | Situations of FR-030 |
|---|------|----------------------|
| 1 | Project brief | 1, 5 |
| 2 | Requirements v2 | 2, 6, 8 |
| 3 | Requirements v1 (outdated) | 2, 6 |
| 4 | Kick-off meeting | 4 (no short description), 6 |
| 5 | Billing interface: how meter readings are sent, … | 7 |
| 6 | Glossary | 4 (no origin), 10 |
| 7 | Assumptions and open questions | 10 |
| 8 | Texts in three languages | 9 |
| 9 | Accessibility statement | 3 |

## 1. Project brief

**Origin**: Tender documents, part A

**Short description**:

~~~~markdown
What the utility wants and why. **Read this first.**
~~~~

**Content**: the text under "Description" in [seed-content.md](../006-admin-seeds/seed-content.md#project), unchanged.

## 2. Requirements v2

**Origin**: https://files.example.com/portal/requirements-v2.docx, sent by customer care

**Short description**:

~~~~markdown
Agreed with customer care and finance after two rounds of review. Replaces version 1.
~~~~

**Content**:

~~~~markdown
# Requirements v2

This version contains the comments of customer care, finance and network operations. Each requirement has a number that stays the same in later versions. A requirement that is dropped keeps its number and is marked as dropped.

Priorities: **must** is needed before the October campaign, **should** is expected in the first half year, **could** is done when there is time.

## 1. Accounts and sign-in

| Number | Requirement | Priority |
|--------|-------------|----------|
| A-01 | A household registers with its customer number and the number of any invoice of the last three years. | must |
| A-02 | A company registers with its company number. Customer care confirms the first account of each company. | must |
| A-03 | A person can manage several customer numbers with one account, for example a flat and a cottage. | must |
| A-04 | The account holder can invite other people of the household by e-mail and remove them at any time. | should |
| A-05 | A forgotten password is reset by a link that is valid for one hour and works once. | must |
| A-06 | After five failed attempts, sign-in waits for 15 minutes. The person gets an e-mail about it. | must |
| A-07 | Employees of the utility sign in with their company account and never with a password of the portal. | must |
| A-08 | An account without a valid contract stays readable for 14 months, then it is deleted. | should |

The message after a failed registration must not reveal whether the customer number exists. It says that the numbers do not match and offers the phone number of customer care.

## 2. Meter readings

Readings are the reason for the project. In October about 60 % of all readings of the year arrive within three weeks.

### 2.1 Entering a reading

| Number | Requirement | Priority |
|--------|-------------|----------|
| R-01 | A customer enters a reading in at most three steps on a phone: choose the meter, enter the value, confirm. | must |
| R-02 | The page shows the last three readings with their dates before the customer enters a new one. | must |
| R-03 | A reading has up to 3 decimal places. A decimal comma and a decimal point are both accepted. | must |
| R-04 | A customer can add one photo of the meter. The photo is optional. | must |
| R-05 | A reading can be dated up to 14 days back, never into the future. | must |
| R-06 | A customer can correct a reading until billing has used it. The first value stays in the history. | should |
| R-07 | A reading that was started on a phone and interrupted is still there when the customer returns within a day. | could |

### 2.2 Checking a reading

The portal compares a reading with the usual consumption of the meter. The usual consumption comes from the readings of the last three years, adjusted to the season.

- A reading lower than the last one is refused, except after a replacement of the meter.
- A reading more than 50 % above the usual consumption needs a confirmation. The page asks *"Is the value correct?"* and shows the usual range.
- A reading more than 300 % above the usual consumption is accepted, but customer care gets a task to call the customer. It may be a leak.
- Meters for gardens and swimming pools have their own limits. They are in a table that customer care updates once a year.
- Customer care can change the limit of a single meter. The portal records who changed it, when and why.

### 2.3 Property managers

| Number | Requirement | Priority |
|--------|-------------|----------|
| R-20 | A property manager uploads a spreadsheet with up to 1,000 readings. | must |
| R-21 | The portal checks every row and shows the result before anything is stored. | must |
| R-22 | Wrong rows can be corrected in the portal without another upload. | should |
| R-23 | The result of the check can be downloaded as a file. | could |
| R-24 | A direct connection to the software of property managers. | dropped, second phase |

### 2.4 Reminders

| Number | Requirement | Priority |
|--------|-------------|----------|
| R-30 | The portal reminds customers by e-mail when the campaign starts, and again one week before it ends. | must |
| R-31 | Nobody who has already sent a reading gets a reminder for that meter. | must |
| R-32 | A property manager gets one e-mail with all missing meters instead of one per meter. | should |
| R-33 | A customer can turn reminders off. The page explains that the consumption is then estimated when no reading arrives. | should |
| R-34 | Customer care sees how many reminders were sent, how many could not be delivered, and to whom. | should |

Reminders are sent in batches between 8:00 and 18:00, so that the call centre is open when people have questions. The text of a reminder contains the number of the meter, the last reading and a link that leads directly to the page for the new one. The link does not sign the customer in.

When a customer sends no reading by the end of the campaign, billing estimates the consumption from the previous year. The portal marks such an invoice as estimated and offers to send the real value, which finance then uses for a corrected invoice.

## 3. Invoices and payments

| Number | Requirement | Priority |
|--------|-------------|----------|
| I-01 | A customer sees all invoices of the last five years with their amount, due date and state. | must |
| I-02 | Every invoice can be downloaded as the same PDF that is sent by post. | must |
| I-03 | An open invoice can be paid by card or bank transfer. The portal never stores card numbers. | must |
| I-04 | A payment appears within one minute as "being processed" and within one working day as "paid". | must |
| I-05 | A customer can switch from paper to electronic invoices, and back. | should |
| I-06 | A customer can ask for payment in instalments. The request goes to finance, who answer by e-mail. | could |

The portal shows amounts exactly as the billing system sends them. It does not add, round or convert anything.

## 4. Contracts

| Number | Requirement | Priority |
|--------|-------------|----------|
| C-01 | A customer changes the phone number, e-mail address and postal address without help. | must |
| C-02 | A customer reports a move with the date, the last reading at the old address and the new address. | should |
| C-03 | When someone else takes over the old address, both sides confirm the same reading. | should |
| C-04 | A change of the payment method takes effect with the next invoice. The page says which one that is. | should |
| C-05 | A customer can end a contract. Customer care calls back before it takes effect. | could |

A change of the contract holder, for example after an inheritance, always goes through customer care. The portal only explains which papers are needed.

## 5. Outages

| Number | Requirement | Priority |
|--------|-------------|----------|
| O-01 | A map shows current and planned outages. It is visible without signing in. | must |
| O-02 | The list next to the map contains the same outages as text, sorted by street. | must |
| O-03 | A customer gets an e-mail at least 48 hours before a planned outage at their address. | must |
| O-04 | A customer can choose text messages instead of e-mail. | should |
| O-05 | A person can report a leak with a place on the map and a photo, also without an account. | should |

Network operations enter outages in the map server. The portal reads them every five minutes and shows the time of the last update.

## 6. Work of customer care

| Number | Requirement | Priority |
|--------|-------------|----------|
| S-01 | An employee finds a customer by name, address, customer number or meter number. | must |
| S-02 | An employee sees the portal as the customer sees it, without being able to pay or change the password. | must |
| S-03 | An employee can enter a reading for a customer who calls. The history says that it came by phone. | must |
| S-04 | Tasks from unusual readings are in one list. Each has a state and an assigned employee. | must |
| S-05 | Every access to the data of a customer is recorded and kept for two years. | must |

## 7. Quality

- **Speed**: a page is usable within 2 seconds on a phone with an average mobile connection. This also holds in October with 4,000 people at the same time.
- **Availability**: 99.5 % per month, measured from 6:00 to 22:00. Maintenance takes place at night and is announced two days ahead.
- **Accessibility**: WCAG 2.2, level AA. An independent expert checks it before the launch.
- **Languages**: Czech and English. Ukrainian for the pages about registration and outages.
- **Browsers**: the two latest versions of the common browsers on phones and computers.
- **Personal data**: stored within the EU. Meter photos are deleted 90 days after billing has used the reading.
- **Traceability**: each reading can be followed from the entry to the invoice.

## 8. What changed since version 1

1. The photo of the meter is optional (R-04). In version 1 it was mandatory.
2. Property managers upload a spreadsheet (R-20 to R-23). Version 1 had no bulk entry.
3. The limit for unusual readings is 50 % instead of 30 %. With 30 %, every fourth reading of a garden meter would have needed a confirmation.
4. Leaks can be reported without an account (O-05).
5. The direct connection for property managers moved to the second phase (R-24).

## 9. How the requirements are accepted

Customer care tests every **must** requirement with real tasks in the test environment. Finance does the same for section 3, network operations for section 5. A requirement is accepted when the test succeeds twice in a row, once on a phone and once on a computer.

Errors are sorted into three groups:

- **Blocking**: a must requirement cannot be used at all. The launch waits.
- **Serious**: there is a way around it that customer care can explain on the phone. It is repaired within ten working days after the launch.
- **Minor**: everything else. It goes into the list for the first half year.

The utility and the supplier decide together which group an error belongs to. When they disagree, the head of customer care has the last word.
~~~~

## 3. Requirements v1

**Marked as outdated**

**Origin**: Attachment of the tender, printed and scanned

**Short description**:

~~~~markdown
The first version from the tender. Kept because the offer refers to it.
~~~~

**Content**:

~~~~markdown
# Requirements v1

1. Customers register with their customer number.
2. Customers enter meter readings. **A photo of the meter is mandatory.**
3. A reading more than 30 % above the usual consumption needs a confirmation.
4. Customers see and pay their invoices.
5. Customers change their contact details and report a move.
6. A map shows outages.
7. The portal is connected directly to the software of property managers.

Not decided yet: languages, text messages, access for people without an account.
~~~~

## 4. Kick-off meeting

**Origin**: Own notes from the kick-off meeting

**Short description**: –

**Content**:

~~~~markdown
Present: customer care, finance, network operations, IT of the utility, our team.

## Decided

- Customer care owns the requirements and decides when departments disagree.
- One meeting a week, 45 minutes, always with a test version to look at.
- Documents are shared as files. The current version is always the one in this project.

## Mentioned on the side

- The call centre loses two people in summer, so it has little time for tests in July and August.
- Finance changes its bank in spring. The payment gateway may change with it.
- The map server is ten years old. Network operations are not sure whether it can answer requests from outside.

## Next steps

- [x] Send the list of contacts
- [ ] Access to the test environment of the billing system
- [ ] Numbers of the last reading campaign
~~~~

## 5. Billing interface

**Name** (exactly 100 characters): `Billing interface: how meter readings are sent, corrected or refused, and how invoices are read back`

**Origin**: https://billing.example.com/docs/interface (needs an account of the utility)

**Short description**:

~~~~markdown
Summary of the 60-page manual, only the parts the portal needs.
~~~~

**Content**:

~~~~markdown
## Sending readings

Readings are sent one by one, at most 20 per second. Billing answers at once with a number, and decides within an hour.

```json
{ "meter": "WM-104482-07", "value": 1284.6, "readOn": "2026-10-04", "source": "portal" }
```

| Answer | Meaning | What the portal does |
|--------|---------|----------------------|
| `accepted` | Used for the next invoice | Shows "accepted" |
| `refused` | Lower than the last reading, or the meter was replaced | Asks the customer to check the value |
| `late` | The invoice was already created | Keeps the reading for the next period |

## Correcting readings

A correction is a new reading with the number of the first one in `replaces`. It is possible until the invoice is created.

## Reading invoices

Billing exports new and changed invoices every night at 2:00. The PDF is fetched only when a customer opens it, which takes up to 8 seconds.

## Known limits

- No connection from 1:30 to 3:00, every night.
- The test environment contains 200 made-up customers and is reset every Monday.
~~~~

## 6. Glossary

**Origin**: –

**Short description**:

~~~~markdown
Words the utility uses, and what they mean in this project.
~~~~

**Content**:

~~~~markdown
| Word | Meaning |
|------|---------|
| Campaign | The three weeks in October in which most customers send their yearly reading |
| Customer number | Identifies a contract, not a person. One person can have several |
| Garden meter | A second meter for water that does not go into the sewer |
| Late reading | A reading that arrives after the invoice was created |
| Meter number | Identifies the device. It changes when the meter is replaced |
| Property manager | A company that looks after the meters of many flats |
| Reading | The value on the meter on a certain day, in cubic metres |
| Usual consumption | The average of the last three years, adjusted to the season |
~~~~

## 7. Assumptions and open questions

**Origin**: Our team, updated after every weekly meeting

**Short description**:

~~~~markdown
What the estimate relies on. If an assumption turns out to be wrong, the affected work items have to be estimated again.
~~~~

**Content**:

~~~~markdown
## Assumptions

1. The billing system does not change during the project.
2. The utility supplies all texts of the portal, also the translations.
3. Old accounts can be moved automatically. Only those registered more than once need work by hand.
4. The payment gateway stays the same.
5. An external company does the penetration test. Our estimate covers the repairs, not the test.

## Open questions

| Question | Who answers | Affects |
|----------|-------------|---------|
| Can the map server answer requests from the internet? | Network operations | Integrations |
| How long may meter photos be kept? | Data protection officer | Backend development, Architecture |
| Do property managers need a test file before October? | Customer care | Testing |
| Who writes the help pages? | Nobody yet | Documentation |

## Answered

- *Do companies register themselves?* Yes, customer care confirms the first account.
- *Is a native mobile app expected?* No, the portal has to work well in the browser of a phone.
~~~~

## 8. Texts in three languages

**Origin**: Customer care 💧, e-mail with the subject "Texty na web – příloha č. 3"

**Short description**:

~~~~markdown
Approved wording of the most important messages in Czech, English and Ukrainian.
~~~~

**Content**:

~~~~markdown
| Place | Czech | English | Ukrainian |
|-------|-------|---------|-----------|
| Reading accepted | Děkujeme, odečet jsme přijali. | Thank you, we have received your reading. | Дякуємо, ми отримали ваші показники. |
| Unusual reading | Je hodnota správná? | Is the value correct? | Чи правильне значення? |
| Planned outage | Plánovaná odstávka vody | Planned water outage | Планове відключення води |

Test sentence for fonts: Příliš žluťoučký kůň úpěl ďábelské ódy.

The old form stored texts with markup. The portal must show such texts as they are and never run them, for example `<b>important</b>` or `<script>alert("water")</script>`.
~~~~

## 9. Accessibility statement

**Origin**: –

**Short description**: –

**Content**: –
