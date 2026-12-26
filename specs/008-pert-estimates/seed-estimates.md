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
| Branch with a kept estimate | Backend development → "Invoices": 32 / 48 / 112 |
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

| Branch | O | M | P | Expected | Not estimated |
|--------|---|---|---|----------|---------------|
| Backend development → Invoices | 24 | 40 | 88 | 45.3 | 0 of 2 |
| Backend development → Meter readings | 52 | 92 | 288 | 118.0 | 2 of 7 |

## Estimates

### Analysis

| Item | O | M | P |
|------|---|---|---|
| Interviews with stakeholders → Customer care | 8 | 12 | 24 |
| Interviews with stakeholders → Finance | 4 | 8 | 16 |
| Interviews with stakeholders → Network operations | 4 | 8 | 16 |
| Map the current meter reading process | 16 | 24 | 48 |
| Requirements document → Functional requirements | 40 | 64 | 120 |
| Requirements document → Non-functional requirements | 16 | 24 | 48 |
| Requirements document → Glossary | 4 | 8 | 16 |
| GDPR assessment | 16 | 32 | 80 |
| Scope sign-off | 4 | 8 | 24 |

### UX and UI design

| Item | O | M | P |
|------|---|---|---|
| User research → Interviews with 8 households | 32 | 48 | 80 |
| User research → Interviews with 3 property managers | 12 | 16 | 40 |
| Wireframes → Sign-in and registration | 8 | 16 | 24 |
| Wireframes → Meter reading → Phone | 8 | 16 | 32 |
| Wireframes → Meter reading → Desktop | – | – | – |
| Wireframes → Invoices | 8 | 12 | 24 |
| Visual design → Design system | 40 | 64 | 120 |
| Usability test (first) | 24 | 32 | 64 |
| Usability test (second) | – | – | – |

### Architecture

| Item | O | M | P |
|------|---|---|---|
| Context and container diagrams | 8 | 16 | 32 |
| Security concept | 16 | 32 | 64 |
| Decision: how to store meter photos | 4 | 8 | 24 |
| SSO | 16 | 24 | 80 |
| Proof of concept: billing API | 0 | 0 | 0 |

### Backend development

| Item | O | M | P |
|------|---|---|---|
| Accounts and sign-in → Registration with customer number | 24 | 40 | 80 |
| Accounts and sign-in → Sign-in | 16 | 24 | 64 |
| Accounts and sign-in → Password reset | 8 | 16 | 32 |
| Accounts and sign-in → Shared access … → Invite by e-mail | 16 | 24 | 48 |
| Accounts and sign-in → Shared access … → Revoke access | 4 | 8 | 16 |
| Meter readings → … → Load limits from the yearly table (level 8) | 4 | 8 | 24 |
| Meter readings → … → Let customer care override the limit … (level 8) | – | – | – |
| Meter readings → … → Suspected leak | 8 | 24 | 120 |
| Meter readings → … → Reject readings lower than the last one | 8 | 12 | 32 |
| Meter readings → Accept a reading → Store the meter photo | 16 | 24 | 64 |
| Meter readings → Reading history | 16 | 24 | 48 |
| Meter readings → Bulk import for property managers | – | – | – |
| Invoices → Invoice list | 16 | 24 | 48 |
| Invoices → Download as PDF | 8 | 16 | 40 |
| Contracts → Change of contact details | 8 | 16 | 32 |
| Contracts → Moving house | 32 | 56 | 128 |
| Contracts → Change of payment method | 16 | 24 | 64 |
| Notifications → E-mail templates → Reminder to send a reading | 4 | 8 | 16 |
| Notifications → E-mail templates → New invoice | 4 | 8 | 16 |
| Notifications → E-mail templates → Planned outage | 4 | 8 | 16 |
| Notifications → Text messages | 16 | 32 | 72 |
| Audit log | 16 | 24 | 56 |

### Frontend development

| Item | O | M | P |
|------|---|---|---|
| Application shell → Navigation | 8 | 16 | 32 |
| Application shell → Error pages | 4 | 8 | 16 |
| Pages → Overview | 16 | 24 | 48 |
| Pages → Sign-in | 8 | 12 | 24 |
| Pages → Registration | 16 | 24 | 48 |
| Pages → Password reset | 4 | 8 | 16 |
| Pages → Send a reading | 32 | 48 | 112 |
| Pages → Reading history | 24 | 40 | 72 |
| Pages → Invoices | 12 | 20 | 40 |
| Pages → Invoice detail | 8 | 16 | 32 |
| Pages → Payment result | 4 | 8 | 16 |
| Pages → Contracts | 8 | 16 | 32 |
| Pages → Moving house | 24 | 40 | 96 |
| Pages → Outage map | – | – | – |
| Pages → Outage detail | – | – | – |
| Pages → Notification settings | 8 | 16 | 32 |
| Pages → Household members | 16 | 24 | 48 |
| Pages → Help and contact | 4 | 8 | 12 |
| Back office … → Customer search | 16 | 24 | 56 |
| Back office … → Queue … → Filter & sort | 8 | 16 | 32 |
| Back office … → Queue … → Approve or return with a comment | 12 | 20 | 40 |
| Back office … → Outage editor | – | – | – |
| Show customer texts safely … | 4 | 8 | 16 |
| Czech, English and Ukrainian (Українська) texts | 24 | 40 | 96 |

### Integrations

| Item | O | M | P |
|------|---|---|---|
| Billing system → Send accepted readings | 24 | 40 | 96 |
| Billing system → Receive invoices | 32 | 56 | 144 |
| Billing system → Retry failed transfers | 8 | 16 | 48 |
| Customer register → Read customers and meters | 24 | 40 | 96 |
| Map server | – | – | – |
| Payment gateway → Start a payment | 8 | 16 | 40 |
| Payment gateway → Process the callback | 16 | 24 | 72 |
| Payment gateway → Daily reconciliation | – | – | – |

### Data migration

| Item | O | M | P |
|------|---|---|---|
| All 4 items | – | – | – |

### Testing

| Item | O | M | P |
|------|---|---|---|
| Test plan | 8 | 16 | 32 |
| Test data | 16 | 24 | 64 |
| Automated end-to-end tests | 40 | 72 | 144 |
| Performance test | 24 | 40 | 80 |
| Penetration test | 32 | 48 | 96 |
| Accessibility audit | 16 | 24 | 48 |
| Acceptance testing with the utility | 40 | 80 | 160 |
| Bug fixing | 80 | 160 | 360 |

### DevOps and infrastructure

| Item | O | M | P |
|------|---|---|---|
| Environments → Test | 8 | 16 | 32 |
| Environments → Staging | 8 | 12 | 32 |
| Environments → Production | 16 | 24 | 64 |
| Build and release pipeline | 16 | 24 | 64 |
| Monitoring and alerts | 12 | 24 | 48 |
| Backups → Restore drill | 4 | 8 | 24 |

### Project management

| Item | O | M | P |
|------|---|---|---|
| Kick-off | 2.25 | 4 | 8 |
| Weekly status meetings | 96 | 96 | 96 |
| Risk register | 8 | 16 | 32 |
| Bug fixing | 16 | 32 | 80 |

### Documentation, training and handover to customer care

| Item | O | M | P |
|------|---|---|---|
| Training for call centre staff | – | – | – |

### Others

*(no work items)*
