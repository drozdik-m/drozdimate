# Seed Estimates: Test Project

**Feature**: [spec.md](./spec.md) (FR-028) | **Items**: [seed content of feature 006](../006-admin-seeds/seed-content.md)

These are the exact estimates the "Test Project" seed adds to its work items, in man-hours. "→" separates an item from the
items above it, "…" shortens a long name. "–" means not estimated. The estimation settings stay at their defaults.

## Situations of FR-028

| Situation | Where |
|-----------|-------|
| Area with all leaves estimated | Analysis, Architecture, Testing, DevOps and infrastructure, Project management |
| Area with some | UX and UI design, Backend development, Frontend development, Integrations |
| Area with none | Data migration; Documentation, training and handover to customer care |
| Branch with missing estimates below it | "Meter readings", "Wireframes", "Payment gateway" |
| Branch with a kept estimate | Backend development → "Invoices": 32 / 112 / 48 |
| 0 / 0 / 0 | "Proof of concept: billing API" |
| Three equal numbers | "Weekly status meetings" |
| Two decimals | "Kick-off" |
| P at least five times M | "Suspected leak" |
| Estimated leaf on level 8 | "Load limits from the yearly table" |

## Expected totals

At correlation 0.2, spread divisor 6 and confidence 80 %. The seed test and the unit tests of the browser use these numbers.

| Area | Leaves | Not estimated | Expected | Range |
|------|--------|---------------|----------|-------|
| Analysis | 9 | 0 | 209.3 | 174 to 244 |
| UX and UI design | 9 | 2 | 222.0 | 190 to 254 |
| Architecture | 5 | 0 | 94.0 | 72 to 116 |
| Backend development | 22 | 2 | 490.0 | 406 to 574 |
| Frontend development | 24 | 3 | 486.7 | 416 to 557 |
| Integrations | 8 | 2 | 229.3 | 180 to 278 |
| Data migration | 4 | 4 | nothing estimated | |
| Testing | 8 | 0 | 516.0 | 421 to 611 |
| DevOps and infrastructure | 6 | 0 | 126.7 | 101 to 152 |
| Project management | 4 | 0 | 155.0 | 139 to 171 |
| Documentation, training and handover to customer care | 1 | 1 | nothing estimated | |
| **Project** | **100** | **14** | **2529.0** | **2179 to 2879** |

"Others" has no items. Two branches to compare by hand:

| Branch | O | P | M | Expected | Not estimated |
|--------|---|---|---|----------|---------------|
| Backend development → Invoices | 24 | 88 | 40 | 45.3 | 0 of 2 |
| Backend development → Meter readings | 52 | 288 | 92 | 118.0 | 2 of 7 |

## Estimates

### Analysis

| Item | O | P | M |
|------|---|---|---|
| Interviews with stakeholders → Customer care | 8 | 24 | 12 |
| Interviews with stakeholders → Finance | 4 | 16 | 8 |
| Interviews with stakeholders → Network operations | 4 | 16 | 8 |
| Map the current meter reading process | 16 | 48 | 24 |
| Requirements document → Functional requirements | 40 | 120 | 64 |
| Requirements document → Non-functional requirements | 16 | 48 | 24 |
| Requirements document → Glossary | 4 | 16 | 8 |
| GDPR assessment | 16 | 80 | 32 |
| Scope sign-off | 4 | 24 | 8 |

### UX and UI design

| Item | O | P | M |
|------|---|---|---|
| User research → Interviews with 8 households | 32 | 80 | 48 |
| User research → Interviews with 3 property managers | 12 | 40 | 16 |
| Wireframes → Sign-in and registration | 8 | 24 | 16 |
| Wireframes → Meter reading → Phone | 8 | 32 | 16 |
| Wireframes → Meter reading → Desktop | – | – | – |
| Wireframes → Invoices | 8 | 24 | 12 |
| Visual design → Design system | 40 | 120 | 64 |
| Usability test (first) | 24 | 64 | 32 |
| Usability test (second) | – | – | – |

### Architecture

| Item | O | P | M |
|------|---|---|---|
| Context and container diagrams | 8 | 32 | 16 |
| Security concept | 16 | 64 | 32 |
| Decision: how to store meter photos | 4 | 24 | 8 |
| SSO | 16 | 80 | 24 |
| Proof of concept: billing API | 0 | 0 | 0 |

### Backend development

| Item | O | P | M |
|------|---|---|---|
| Accounts and sign-in → Registration with customer number | 24 | 80 | 40 |
| Accounts and sign-in → Sign-in | 16 | 64 | 24 |
| Accounts and sign-in → Password reset | 8 | 32 | 16 |
| Accounts and sign-in → Shared access … → Invite by e-mail | 16 | 48 | 24 |
| Accounts and sign-in → Shared access … → Revoke access | 4 | 16 | 8 |
| Meter readings → … → Load limits from the yearly table (level 8) | 4 | 24 | 8 |
| Meter readings → … → Let customer care override the limit … (level 8) | – | – | – |
| Meter readings → … → Suspected leak | 8 | 120 | 24 |
| Meter readings → … → Reject readings lower than the last one | 8 | 32 | 12 |
| Meter readings → Accept a reading → Store the meter photo | 16 | 64 | 24 |
| Meter readings → Reading history | 16 | 48 | 24 |
| Meter readings → Bulk import for property managers | – | – | – |
| Invoices → Invoice list | 16 | 48 | 24 |
| Invoices → Download as PDF | 8 | 40 | 16 |
| Contracts → Change of contact details | 8 | 32 | 16 |
| Contracts → Moving house | 32 | 128 | 56 |
| Contracts → Change of payment method | 16 | 64 | 24 |
| Notifications → E-mail templates → Reminder to send a reading | 4 | 16 | 8 |
| Notifications → E-mail templates → New invoice | 4 | 16 | 8 |
| Notifications → E-mail templates → Planned outage | 4 | 16 | 8 |
| Notifications → Text messages | 16 | 72 | 32 |
| Audit log | 16 | 56 | 24 |

### Frontend development

| Item | O | P | M |
|------|---|---|---|
| Application shell → Navigation | 8 | 32 | 16 |
| Application shell → Error pages | 4 | 16 | 8 |
| Pages → Overview | 16 | 48 | 24 |
| Pages → Sign-in | 8 | 24 | 12 |
| Pages → Registration | 16 | 48 | 24 |
| Pages → Password reset | 4 | 16 | 8 |
| Pages → Send a reading | 32 | 112 | 48 |
| Pages → Reading history | 24 | 72 | 40 |
| Pages → Invoices | 12 | 40 | 20 |
| Pages → Invoice detail | 8 | 32 | 16 |
| Pages → Payment result | 4 | 16 | 8 |
| Pages → Contracts | 8 | 32 | 16 |
| Pages → Moving house | 24 | 96 | 40 |
| Pages → Outage map | – | – | – |
| Pages → Outage detail | – | – | – |
| Pages → Notification settings | 8 | 32 | 16 |
| Pages → Household members | 16 | 48 | 24 |
| Pages → Help and contact | 4 | 12 | 8 |
| Back office … → Customer search | 16 | 56 | 24 |
| Back office … → Queue … → Filter & sort | 8 | 32 | 16 |
| Back office … → Queue … → Approve or return with a comment | 12 | 40 | 20 |
| Back office … → Outage editor | – | – | – |
| Show customer texts safely … | 4 | 16 | 8 |
| Czech, English and Ukrainian (Українська) texts | 24 | 96 | 40 |

### Integrations

| Item | O | P | M |
|------|---|---|---|
| Billing system → Send accepted readings | 24 | 96 | 40 |
| Billing system → Receive invoices | 32 | 144 | 56 |
| Billing system → Retry failed transfers | 8 | 48 | 16 |
| Customer register → Read customers and meters | 24 | 96 | 40 |
| Map server | – | – | – |
| Payment gateway → Start a payment | 8 | 40 | 16 |
| Payment gateway → Process the callback | 16 | 72 | 24 |
| Payment gateway → Daily reconciliation | – | – | – |

### Data migration

| Item | O | P | M |
|------|---|---|---|
| All 4 items | – | – | – |

### Testing

| Item | O | P | M |
|------|---|---|---|
| Test plan | 8 | 32 | 16 |
| Test data | 16 | 64 | 24 |
| Automated end-to-end tests | 40 | 144 | 72 |
| Performance test | 24 | 80 | 40 |
| Penetration test | 32 | 96 | 48 |
| Accessibility audit | 16 | 48 | 24 |
| Acceptance testing with the utility | 40 | 160 | 80 |
| Bug fixing | 80 | 360 | 160 |

### DevOps and infrastructure

| Item | O | P | M |
|------|---|---|---|
| Environments → Test | 8 | 32 | 16 |
| Environments → Staging | 8 | 32 | 12 |
| Environments → Production | 16 | 64 | 24 |
| Build and release pipeline | 16 | 64 | 24 |
| Monitoring and alerts | 12 | 48 | 24 |
| Backups → Restore drill | 4 | 24 | 8 |

### Project management

| Item | O | P | M |
|------|---|---|---|
| Kick-off | 2.25 | 8 | 4 |
| Weekly status meetings | 96 | 96 | 96 |
| Risk register | 8 | 32 | 16 |
| Bug fixing | 16 | 80 | 32 |

### Documentation, training and handover to customer care

| Item | O | P | M |
|------|---|---|---|
| Training for call centre staff | – | – | – |

### Others

*(no work items)*
