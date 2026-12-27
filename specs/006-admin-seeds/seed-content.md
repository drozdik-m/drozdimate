# Seed Content: Test Project

**Feature**: [spec.md](./spec.md) (FR-013 to FR-019)

This is the exact content the "Test Project" seed creates. The customer is fictional.

How to read it:

- Nesting of the bullets is the nesting of the work items. The order is the stored order.
- The bold text is the item's name. Text after " — " is its description. No text means no description.
- The estimates of the items are in [Seed Estimates](../008-pert-estimates/seed-estimates.md) of feature 008.
- The description of the project below became the first of its documents. All of them are in [Seed Documents](../009-project-documents/seed-documents.md) of feature 009.
- "→ D1" means the description is the text under that heading in [Long descriptions](#long-descriptions).

## Project

**Name**: Test project

**Description** (Markdown):

```markdown
# Customer portal for a regional water utility

The utility supplies drinking water to about **84,000 households** and 3,200 companies. Customers now send meter readings by phone, e-mail or paper card, and call centre staff retype them. The portal lets customers handle the common requests themselves.

## Goals

- Cut calls about readings and invoices by *at least 40 %* within a year.
- Bill from readings that are no older than 5 days.
- Give customers one place for invoices, contracts and outage notices.

## Scope

1. Sign-in for households and companies
2. Meter readings, including a photo of the meter
3. Invoices and online payment
4. Contract changes and moving house
5. Planned and unplanned outages on a map

> The billing system stays the source of truth. The portal never calculates an invoice.

## Systems involved

| System | Owner | Connection |
|--------|-------|------------|
| Billing | Finance | REST API, nightly export |
| Customer register | Customer care | Database views, read only |
| Map server | Network operations | WMS layers |
| Payment gateway | External provider | Redirect and callback |

## Constraints

- Accessibility according to [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/).
- Personal data stays within the EU.
- Launch before the yearly meter reading campaign in October.

Meter numbers use the format `WM-000000-00`. A reading sent to billing looks like this:

    { "meter": "WM-104482-07", "value": 1284.6, "readOn": "2026-10-04" }
```

## Areas

| Order | Name | Description | Share |
|-------|------|-------------|-------|
| 1 | Analysis | Gathering and refining requirements, mapping the current processes of customer care, and agreeing the scope with the utility. | 10 % |
| 2 | UX and UI design | User research, wireframes, visual design and usability tests with real customers. | 8 % |
| 3 | Architecture | Solution architecture, security concept and technical decisions. | 5 % |
| 4 | Backend development | Business logic, data storage and the API used by the portal. | 25 % |
| 5 | Frontend development | The web portal for customers and the back office for customer care. | 20 % |
| 6 | Integrations | Connections to other systems:⏎- billing⏎- customer register⏎- map server⏎- payment gateway | 8 % |
| 7 | Data migration | Moving accounts and reading history from the old web form. | 4 % |
| 8 | Testing | Functional, performance, security and accessibility testing. | 8 % |
| 9 | DevOps and infrastructure | Environments, build and release pipeline, monitoring and backups. | 4 % |
| 10 | Project management | Planning, coordination, reporting and risk management. | 5 % |
| 11 | Documentation, training and handover to customer care | User guides, administrator manual and training of the call centre. | 3 % |
| 12 | Others | *(empty)* | 0 % |

"⏎" stands for a line break. The shares total 100 %.

## Work items

### Analysis

- **Interviews with stakeholders**
  - **Customer care** — Two sessions: one with call centre staff, one with the branch office.
  - **Finance**
  - **Network operations**
- **Map the current meter reading process** — Include the paper card and the phone line. Ask for the numbers of the last campaign.
- **Requirements document** — Reviewed by the utility in two rounds.
  - **Functional requirements**
  - **Non-functional requirements** — Response times, availability, accessibility and data retention.
  - **Glossary**
- **GDPR assessment** → D1
- **Scope sign-off**

### UX and UI design

- **User research**
  - **Interviews with 8 households**
  - **Interviews with 3 property managers** — They look after up to 400 meters each, so they need bulk entry.
- **Wireframes**
  - **Sign-in and registration**
  - **Meter reading**
    - **Phone**
    - **Desktop**
  - **Invoices**
- **Visual design**
  - **Design system**
- **Usability test**
- **Usability test** — Second round, after the changes from the first one are in the prototype.

### Architecture

- **Context and container diagrams**
- **Security concept** — Threat model, roles, session handling and audit log.
- **Decision: how to store meter photos**
- **SSO**
- **Proof of concept: billing API**

### Backend development

- **Accounts and sign-in**
  - **Registration with customer number** — The customer number and the number of any past invoice must match.
  - **Sign-in**
  - **Password reset**
  - **Shared access for household members**
    - **Invite by e-mail**
    - **Revoke access**
- **Meter readings** — The core of the portal. Everything here must work before the October campaign.
  - **Accept a reading**
    - **Validate a reading**
      - **Compare with previous readings**
        - **Detect unusual consumption**
          - **Seasonal limits**
            - **Limits for gardens and swimming pools**
              - **Load limits from the yearly table**
              - **Let customer care override the limit for a single meter and record who changed it and why** — The override ends with the next accepted reading.
          - **Suspected leak**
      - **Reject readings lower than the last one** — Except after a meter replacement.
    - **Store the meter photo**
  - **Reading history**
  - **Bulk import for property managers** → D2
- **Invoices**
  - **Invoice list**
  - **Download as PDF**
- **Contracts**
  - **Change of contact details**
  - **Moving house** — Closes the contract at the old address and opens one at the new address.
  - **Change of payment method**
- **Notifications**
  - **E-mail templates**
    - **Reminder to send a reading**
    - **New invoice**
    - **Planned outage**
  - **Text messages**
- **Audit log**

### Frontend development

- **Application shell**
  - **Navigation**
  - **Error pages**
- **Pages** — One item per page. Loading, empty and error states are part of each.
  - **Overview**
  - **Sign-in**
  - **Registration**
  - **Password reset**
  - **Send a reading**
  - **Reading history** — Chart and table. The table is the accessible alternative.
  - **Invoices**
  - **Invoice detail**
  - **Payment result**
  - **Contracts**
  - **Moving house**
  - **Outage map**
  - **Outage detail**
  - **Notification settings**
  - **Household members**
  - **Help and contact**
- **Back office for customer care**
  - **Customer search**
  - **Queue of rejected readings**
    - **Filter & sort**
    - **Approve or return with a comment**
  - **Outage editor**
- **Show customer texts safely, e.g. "<b>Novák & Sons</b>"** — A name such as <script>alert('hi')</script> must appear as text.
- **Czech, English and Ukrainian (Українська) texts** — Příliš žluťoučký kůň úpěl ďábelské ódy. Use this sentence to check fonts. 💧

### Integrations

- **Billing system**
  - **Send accepted readings**
  - **Receive invoices** — Nightly export at 02:00. Late files must not block the portal.
  - **Retry failed transfers**
- **Customer register**
  - **Read customers and meters**
- **Map server**
- **Payment gateway** — Test environment: https://payments.example.com/sandbox
  - **Start a payment**
  - **Process the callback**
  - **Daily reconciliation**

### Data migration

- **Migrate accounts and seven years of meter reading history from the old web form, including duplicate registrations, closed contracts and readings that were corrected by hand in customer care last year** → D3
- **Clean up duplicate accounts**
- **Trial migration**
- **Production migration**

### Testing

- **Test plan**
- **Test data**
- **Automated end-to-end tests** — Sign-in, sending a reading and paying an invoice.
- **Performance test** — 2,000 people sending a reading within 10 minutes, as on the last day of the campaign.
- **Penetration test**
- **Accessibility audit**
- **Acceptance testing with the utility**
- **Bug fixing**

### DevOps and infrastructure

- **Environments**
  - **Test**
  - **Staging**
  - **Production**
- **Build and release pipeline**
- **Monitoring and alerts**
- **Backups**
  - **Restore drill** — A backup counts only after it was restored once.

### Project management

- **Kick-off**
- **Weekly status meetings**
- **Risk register**
- **Bug fixing** — Reserve for coordination of fixes after launch.

### Documentation, training and handover to customer care

- **Training for call centre staff** — Two groups, half a day each.

### Others

*(no work items)*

## Long descriptions

### D1

Check what personal data the portal processes and on what legal basis.

Questions to answer:
- How long are meter photos kept?
- Who can see the consumption of a household?
- What happens to an account after the contract ends?

Output: a record of processing activities, approved by the utility's data protection officer.

### D2

Property managers look after tens to hundreds of meters and will not type readings one by one. They upload a spreadsheet instead.

Expected columns:
1. Meter number (WM-000000-00)
2. Date of the reading
3. Value in cubic metres, up to 3 decimal places
4. Note (optional)

Steps:
1. The manager uploads the file.
2. The portal checks every row and shows the result before anything is stored.
3. The manager fixes the rows in the portal or uploads a corrected file.
4. The manager confirms and the valid rows are stored.

Rules:
- A file has at most 1,000 rows.
- A meter that the manager does not look after is reported as unknown. The message must not reveal whether the meter exists.
- Two rows for the same meter and day are an error, even if the values are equal.
- A reading far above the usual consumption is a warning. The manager can confirm it.
- Dates are accepted as 4.10.2026 and 2026-10-04.
- Both a decimal comma and a decimal point are accepted.

Open questions:
- Do managers want to download the result of the check as a file?
- Should the portal remember the order of columns from the last upload?
- Two managers asked for photos in bulk. Customer care thinks the photo can stay optional for them, because their readings have been reliable so far.

Not included: a direct connection to the managers' own software. Three of them asked for it, and it is planned for the second phase.

### D3

The old form stored each reading as free text, so values need parsing.

Known problems:
- about 1,900 people registered more than once
- readings before 2023 have no time, only a date
- closed contracts are marked by the word "ENDED" in the name
