# Feature Specification: Sign-In, Roles and Error Pages

**Feature Branch**: `002-oidc-auth-error-pages`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "I would like to do basic role-based auth setup using Keycloak locally - but allow other providers like Microsoft. The current goal is to do the basics, where I can manually create users in keycloak and via a login screen do a login and see some authorized hello world page. The entire website should be authorized. While we are at it, make basic 404, 500 pages and possibly other required error pages. This project uses dotnet with keycloak, you can see the setup and leverage the knowhow there - J:\Stažené soubory\dotnet-backend-blueprint-v-10. Preferably use Aspire for all orchestration. Each user that logs in should have basic DB table, nothing fancy for now, we will develop that later - name, email, maybe roles if required (but that will be saved in Keycloak no?). I dont understand oidc much, would be nice if you described stuff."

## Clarifications

### Session 2026-12-20

- Q: Should any account that can sign in at the identity provider get into Drozdimate, or only
  accounts holding an application-access role? → A: Only accounts holding the `user` role. Keycloak
  assigns `user` to every new account by default, so accounts created by hand get in without an
  extra step; an account stripped of the role sees the "no access" page.
- Q: Should the identity provider's sign-in page match the Drozdimate look? → A: Yes, give the
  Keycloak sign-in page a light Neo-Brutalist restyle (brand colors, typeface, thick borders, hard
  shadows) using the design-system values. Nothing elaborate: restyle the existing page, do not
  redesign it.
- Q: What test coverage is expected? → A: Full coverage per the constitution: unit tests for the
  user record rules, integration tests for sign-in completion, access rules and error responses,
  frontend tests for routing guards and error pages, an automated check of the committed Keycloak
  configuration, and a short manual check for what needs a real Keycloak (FR-036 to FR-044).
- Q: Is e-mail the main identifier of users? → A: E-mail is the identifier people and later
  features use: every user record has one, and no two records share it. Sign-in still recognises
  the person by the provider's permanent identifier (issuer plus subject), as the constitution
  requires, so an e-mail change at the provider updates the record instead of creating a new one,
  and nobody can take over an account by getting a provider to send someone else's e-mail. Switching
  to another provider therefore creates new user records; moving existing records across is out of
  scope.

## Terms Used in This Spec

- **Identity provider**: the separate service that owns user accounts, passwords and role
  assignments and shows the sign-in form. Locally this is Keycloak. A corporate deployment can use
  Microsoft Entra ID instead. Drozdimate never sees or stores passwords.
- **Sign-in**: the visitor is sent to the identity provider, proves who they are there, and is sent
  back to Drozdimate, which then trusts the provider's statement about who the person is and which
  roles they hold.
- **Session**: after a successful sign-in, Drozdimate remembers the person in the browser until
  they sign out or stay inactive too long.
- **Role**: a named permission (for example `admin`) assigned to a person in the identity provider.
  Drozdimate reads roles at sign-in and uses them to decide what the person may open.
- **User record**: Drozdimate's own small entry about a person who has signed in at least once.

## User Scenarios & Testing *(mandatory)*

The people served by this feature are the developer (who runs everything locally, creates test
accounts and verifies access rules) and every future user of Drozdimate (who must sign in before
seeing anything).

### User Story 1 - Sign in and see the protected home page (Priority: P1)

A person opens any Drozdimate address. They are not signed in, so instead of application content
they get the identity provider's sign-in form. They enter the credentials of an account the
developer created in the identity provider and land on a "Hello, <name>" home page that shows their
name, e-mail and roles. They can sign out, after which the application is closed to them again.

**Why this priority**: This is the whole point of the feature. Without a working sign-in, nothing
else (roles, user records, error pages for signed-in users) can be shown or tested.

**Independent Test**: Start the local environment, create a user in the identity provider's admin
console, open the application in a fresh browser, sign in with that user, see the hello page with
their details, then sign out and confirm the application asks for sign-in again.

**Acceptance Scenarios**:

1. **Given** a visitor who is not signed in, **When** they open the application's home address,
   **Then** they see the identity provider's sign-in form and no application content.
2. **Given** a visitor who is not signed in, **When** they open a deep link such as
   `/some/page?tab=2`, **Then** after a successful sign-in they land on exactly that address.
3. **Given** a user created manually in the identity provider, **When** they sign in with correct
   credentials, **Then** the home page greets them by name and lists their e-mail and roles.
4. **Given** a visitor on the sign-in form, **When** they enter wrong credentials, **Then** the
   identity provider rejects them and Drozdimate shows no content.
5. **Given** a signed-in user, **When** they choose "Sign out", **Then** both the Drozdimate session
   and the identity provider session end, and opening any application address asks for sign-in
   again without auto-signing them back in.
6. **Given** a signed-in user, **When** they stay inactive longer than the session idle limit,
   **Then** their next navigation or action sends them through sign-in and returns them to where
   they were.

---

### User Story 2 - Role-based access (Priority: P2)

Access depends on roles assigned in the identity provider. An application-access role gates the
whole application, and an `admin` role gates an administrator-only area. The developer assigns or
removes roles in the identity provider's admin console; Drozdimate picks the change up at the
person's next sign-in. A small administrator-only page proves the rule works end to end.

**Why this priority**: Role-based access is part of the requested foundation, and every later
feature will put its pages behind a role. It depends on sign-in (Story 1) working first.

**Independent Test**: With two accounts, one holding `admin` and one not, open the
administrator-only page with each. The admin sees it; the other sees the "no permission" page.
Assign `admin` to the second account, sign it out and in again, and it now sees the page.

**Acceptance Scenarios**:

1. **Given** a signed-in user with the `admin` role, **When** they open the administrator-only
   page, **Then** it loads.
2. **Given** a signed-in user without the `admin` role, **When** they open the administrator-only
   page, **Then** they see the "no permission" page, and the page's data request is refused by the
   server as well (hiding a link is not the only protection).
3. **Given** a user whose roles were changed in the identity provider, **When** they sign in again,
   **Then** Drozdimate applies the new roles.
4. **Given** a signed-in user without the `admin` role, **When** they view the home page, **Then**
   no link or control leading to the administrator-only page is shown.
5. **Given** a person who signs in successfully at the identity provider but does not hold the
   application-access role, **When** they return to Drozdimate, **Then** they see the "no access"
   page explaining that their account is not allowed to use the application, with a sign-out
   option, and no application content.
6. **Given** a new account created by hand in the local identity provider, **When** the developer
   assigns no roles to it, **Then** it holds the `user` role by default and can sign in to
   Drozdimate.

---

### User Story 3 - A user record for everyone who signs in (Priority: P2)

The first time a person signs in, Drozdimate creates a user record for them. On every later
sign-in it refreshes the record's name and e-mail from the identity provider and stamps the last
sign-in time. Later features will attach their own data to this record.

**Why this priority**: The user asked for it explicitly and later features build on it. It is not
needed to demonstrate sign-in itself, so it ranks after Story 1.

**Independent Test**: Sign in with a brand-new identity provider account and confirm one user record
exists with that person's name and e-mail. Change the person's name in the identity provider, sign
in again, and confirm the same record now holds the new name and a newer last sign-in time.

**Acceptance Scenarios**:

1. **Given** an account that has never signed in, **When** it signs in for the first time,
   **Then** exactly one user record is created with the provider's identity of the person, their
   display name, their e-mail, the first sign-in time and the last sign-in time.
2. **Given** an existing user record, **When** the person signs in again, **Then** no second record
   is created; the name, e-mail and last sign-in time are updated.
3. **Given** a person who opens two browser tabs and completes their very first sign-in in both at
   the same moment, **When** both complete, **Then** exactly one user record exists.
4. **Given** an existing user record with a given e-mail, **When** a different identity-provider
   account (different permanent identifier) signs in with the same e-mail, **Then** sign-in is
   refused with the "sign-in failed" page explaining that the e-mail already belongs to another
   account, no record is created or changed, and the event is logged.
5. **Given** an identity-provider account without an e-mail, **When** it signs in, **Then** sign-in
   is refused with the "sign-in failed" page explaining that the account needs an e-mail, and no
   record is created.
6. **Given** an existing user record, **When** the person's e-mail is changed at the provider and
   they sign in again, **Then** the same record now holds the new e-mail.
7. **Given** two records, **When** their e-mails differ only in letter case (`Jan@x.cz` and
   `jan@x.cz`), **Then** they are treated as the same e-mail.

---

### User Story 4 - Friendly error pages (Priority: P3)

When something goes wrong, people see a clear page in the application's visual style instead of a
browser default or a raw technical message. Each page says what happened in plain words and offers
a way forward (go home, try again, sign in, sign out).

**Why this priority**: Error pages are cheap to build and make every later feature nicer, but the
application works without them.

**Independent Test**: As a signed-in user, open an address that does not exist, open a page you
lack the role for, trigger a simulated server failure, and cancel a sign-in at the identity
provider. Each case shows its matching page with a working way forward and no technical details.

**Acceptance Scenarios**:

1. **Given** a signed-in user, **When** they open an address that does not exist, **Then** they see
   the "page not found" page with a link to the home page.
2. **Given** a signed-in user, **When** they open something their roles do not allow, **Then** they
   see the "no permission" page with a link to the home page.
3. **Given** a signed-in user, **When** the server fails unexpectedly while serving their request,
   **Then** they see the "something went wrong" page with a retry action and a reference code
   they can quote, and no stack trace, exception text or internal identifiers.
4. **Given** a signed-in user, **When** part of a page fails to render, **Then** that part shows an
   error message with a retry action instead of a blank screen.
5. **Given** a visitor at the identity provider, **When** they cancel sign-in, or the provider
   returns an error, or the provider cannot be reached, **Then** they see the "sign-in failed" page
   with a "Try again" action, not an endless redirect loop.
6. **Given** the server is temporarily unable to serve requests (for example the database is down),
   **When** a signed-in user loads data, **Then** they see the "service unavailable" message with a
   retry action.

---

### User Story 5 - One-command local environment with a ready identity provider (Priority: P1)

The developer starts the whole local environment (application server, frontend, identity provider)
with one command from the orchestration host. The identity provider comes up already configured:
the Drozdimate application is registered, the roles exist, the role information is sent to
Drozdimate, new accounts receive the `user` role by default, the sign-in page wears a light
Drozdimate restyle, and a few development test accounts are ready. The developer can open the identity
provider's admin console and create more accounts by hand. Accounts created by hand are still there
after the environment is restarted.

**Why this priority**: Every other story is tested through this environment, so it is P1 with
Story 1.

**Independent Test**: On a machine with the prerequisites, start the environment with one command,
sign in to the identity provider's admin console, see the Drozdimate configuration and the test
accounts, create one more account, restart the environment, and confirm the new account still
exists and can sign in to Drozdimate.

**Acceptance Scenarios**:

1. **Given** a fresh clone with prerequisites installed and the database published, **When** the
   developer starts the environment, **Then** the identity provider, server and frontend all start
   and the application is reachable without manual identity-provider setup.
2. **Given** the running environment, **When** the developer signs in with a seeded test account,
   **Then** sign-in succeeds and the account holds the roles documented for it.
3. **Given** an account created by hand in the admin console, **When** the environment is stopped
   and started again, **Then** the account still exists.
4. **Given** the committed identity-provider configuration, **When** it is reviewed, **Then** it
   contains development-only credentials and no real secrets.
5. **Given** the running environment, **When** a visitor reaches the identity provider's sign-in
   page, **Then** it shows the Drozdimate brand and the Neo-Brutalist style with no manual setup.

---

### User Story 6 - Switch to another identity provider by configuration (Priority: P3)

A corporate deployment points the same Drozdimate build at Microsoft Entra ID instead of Keycloak.
Only configuration changes: the provider's address, the application's registration identifiers and
secret. Role names stay the same on both providers. The steps are documented.

**Why this priority**: The user wants the door open for other providers, but nobody needs it yet.
This phase must not close the door; a real Entra ID test is not required.

**Independent Test**: Review the code for provider-specific branches (there are none) and follow
the documented setup to see that every provider-dependent value is configuration. Optionally sign
in against a real Entra ID tenant with matching app roles.

**Acceptance Scenarios**:

1. **Given** the application is configured for a different standards-compliant identity provider
   that issues the same role names, **When** a user signs in, **Then** sign-in, roles and user
   records behave exactly as with Keycloak.
2. **Given** the documentation, **When** a developer prepares an Entra ID deployment, **Then** the
   documentation lists every value to configure and how to define the matching roles there.

---

### Edge Cases

- **Unsafe return address**: a sign-in link whose return address points to another site is ignored;
  the user lands on the home page instead (no open redirect).
- **Missing e-mail**: sign-in is refused (see User Story 3, scenario 5).
- **Missing display name**: sign-in succeeds; the record stores no name and the home page shows
  the e-mail instead.
- **E-mail already taken**: an e-mail reported for a new account, or changed at the provider to one
  another record already holds, refuses sign-in (see User Story 3, scenario 4).
- **Profile changed at the provider**: a changed name or e-mail appears on the next sign-in, not
  during an existing session.
- **Account disabled or deleted at the provider**: the person can no longer sign in. An already
  open session continues until it ends by sign-out or inactivity (accepted for this phase).
- **Session ends mid-use**: a data request made with an expired session is answered as "not signed
  in" (never with the sign-in form's HTML); the application then sends the user through sign-in and
  back to the page they were on.
- **Identity provider down**: visitors see the "sign-in failed" page, not a browser error or a
  redirect loop; signed-in users with a valid session keep working.
- **Repeated sign-in failures**: a failed sign-in never leads straight into another automatic
  sign-in attempt; the user has to press "Try again".
- **Unknown data address**: an unknown address under the data interface returns a "not found"
  answer, not the application page.
- **Request forgery**: a state-changing request sent from another site, riding on the user's
  session, is refused.
- **Clock-dependent fields**: first and last sign-in times are recorded in UTC.

## Requirements *(mandatory)*

### Functional Requirements

**Access to the application**

- **FR-001**: The system MUST NOT show any application content or return any application data to a
  visitor who is not signed in. The only exceptions are the items listed in "Reachable without
  sign-in" below.
- **FR-002**: A visitor who is not signed in and opens an application page MUST be sent to the
  identity provider's sign-in, and after success MUST return to the address they originally opened.
- **FR-003**: Data requests made without a valid session MUST be answered with a "not signed in"
  status (never a redirect); data requests lacking the needed role MUST be answered with a "no
  permission" status.
- **FR-004**: Return addresses after sign-in MUST be limited to addresses within Drozdimate.
- **FR-005**: Users MUST be able to sign out. Signing out MUST end both the Drozdimate session and
  the identity provider session.
- **FR-006**: A session MUST end after a period of inactivity (default: 8 hours) and MUST be kept
  only in a form that page scripts cannot read.
- **FR-007**: Sign-in credentials, passwords and provider-issued tokens MUST never reach the
  browser's page scripts and MUST never be stored by Drozdimate.
- **FR-008**: State-changing requests MUST be protected against cross-site request forgery.

**Roles**

- **FR-009**: Roles MUST be assigned and stored in the identity provider only. Drozdimate reads them
  at sign-in and MUST NOT keep its own copy as a source of truth.
- **FR-010**: This feature MUST define two roles with identical names on every supported identity
  provider: an application-access role `user` and an administrator role `admin`.
- **FR-011**: Only accounts holding the `user` role MAY use the application. A signed-in account
  without it MUST see the "no access" page and MUST be refused every data request except "current
  user" and sign-out. In the local identity provider, new accounts MUST receive `user` by default;
  `admin` is assigned by hand.
- **FR-012**: The system MUST provide an administrator-only page (a simple placeholder) that only
  `admin` holders can open. The server MUST refuse the page's data to everyone else, and the page
  MUST show the "no permission" page instead of its content.
- **FR-013**: Role changes made in the identity provider MUST take effect no later than the user's
  next sign-in.
- **FR-014**: The home page MUST show only the links and controls the user's roles allow.

**User records**

- **FR-015**: On every successful sign-in the system MUST create the person's user record if it does
  not exist, or update it if it does, in one step that cannot produce duplicates.
- **FR-016**: Sign-in MUST match a person to their user record by the identity provider plus that
  provider's permanent identifier for the person (issuer plus subject), never by e-mail or name.
- **FR-017**: E-mail is the user's identifier for people and for the rest of the application. Every
  user record MUST have an e-mail, and no two records may share one, compared without regard to
  letter case.
- **FR-018**: Sign-in MUST be refused, with the reason shown on the "sign-in failed" page and logged,
  when the provider sends no e-mail, or when the e-mail it sends already belongs to another user
  record.
- **FR-019**: A user record MUST hold the e-mail and display name (optional) as last reported by the
  identity provider, the time of first sign-in and the time of last sign-in.
- **FR-020**: The system MUST provide a way for a signed-in user to get their own identity (record
  identifier, name, e-mail, roles); the home page uses it.

**Identity provider and local environment**

- **FR-021**: The system MUST work with any identity provider that implements the OpenID Connect
  standard, choosing the provider and its settings through configuration only, without
  provider-specific code paths. Keycloak (local and self-hosted) and Microsoft Entra ID (corporate)
  are the supported targets.
- **FR-022**: Exactly one identity provider is active per deployment.
- **FR-023**: The local orchestration MUST start the identity provider together with the server and
  frontend, and MUST hand the server the provider's address automatically.
- **FR-024**: The local identity provider MUST start pre-configured from a committed configuration
  containing: the Drozdimate application registration, the `user` and `admin` roles, the setting
  that sends roles to Drozdimate, `user` as a default role for new accounts, the Drozdimate sign-in
  page style (FR-028), and seeded development test accounts (at least one with `user` and `admin`,
  one with `user` only, and one with no roles, to exercise the "no access" page). The configuration MUST contain development
  credentials only.
- **FR-025**: Accounts and settings changed by hand in the local identity provider MUST survive an
  environment restart.
- **FR-026**: Secrets for non-local providers (for example the application's client secret) MUST
  come from local secret storage or environment settings, never from committed files.
- **FR-027**: The project MUST document, in plain language: how sign-in works, how to create a user
  and assign roles locally, the seeded test accounts, and the steps to switch to Microsoft Entra ID.

**Identity provider sign-in page**

- **FR-028**: The local identity provider's sign-in page (and its related screens: sign-in error,
  session expired, sign-out confirmation) MUST carry a light Neo-Brutalist restyle: Drozdimate's
  brand colors, typeface and logo, thick solid borders and hard offset shadows on the form,
  inputs and buttons, taken from the design-system values of feature 001. The page layout and
  behaviour stay those of the provider; only the look changes.
- **FR-029**: The restyled sign-in page MUST stay usable: visible keyboard focus, labelled fields,
  readable error messages, and WCAG 2.2 AA contrast for text and controls.
- **FR-030**: The style MUST live in the repository next to the local identity-provider
  configuration and MUST be applied automatically when the local environment starts.

**Error pages**

- **FR-031**: The system MUST provide these pages, styled with the design system, each with a plain
  explanation and a way forward:

  | Page | Shown when | Way forward |
  | --- | --- | --- |
  | Page not found (404) | The address matches no page | Go to home page |
  | No permission (403) | The user's roles do not allow the page or action | Go to home page |
  | No access | The account lacks the `user` role (see FR-011) | Sign out |
  | Something went wrong (500) | An unexpected server or page failure | Try again, go to home page |
  | Service unavailable (503) | The server or a dependency is temporarily down | Try again |
  | Sign-in failed | Sign-in was cancelled or rejected, the provider was unreachable, or the account has no e-mail or one already used by another account (FR-018); the page names the reason | Try again; Sign out (to switch account) |

- **FR-032**: Error pages MUST NOT reveal stack traces, exception messages, internal paths or
  configuration in any environment. Error responses MUST NOT reveal them outside the development
  environment; locally they may carry details for debugging, and the pages still never show them.
  The "something went wrong" page MUST show a reference code that matches an entry in the server
  logs.
- **FR-033**: A rendering failure in one part of a page MUST be contained to that part, with a retry
  action, instead of blanking the whole application.
- **FR-034**: The "something went wrong" and "sign-in failed" pages MUST be displayable without a
  session and without a working connection to the server's data interface.

**Reachable without sign-in** (everything else requires a session)

- **FR-035**: Only the following MAY be reached without sign-in:
  - the sign-in start address and the identity provider's return addresses (sign-in and sign-out
    callbacks);
  - the "sign-in failed" page;
  - sign-out, so a person with a provider session but no Drozdimate session (for example after a
    failed sign-in) can still switch accounts;
  - the server's API description document, in development only;
  - the application shell and static assets (scripts, styles, fonts, images), which contain no user
    data and immediately send the visitor to sign-in;
  - the server health check used by the orchestration host;
  - the "current user" request, which answers "not signed in" to anonymous visitors.

**Test coverage**

- **FR-036**: The user record rules MUST have unit tests: creation, update on later sign-in, e-mail
  required, malformed e-mail rejected, e-mail compared without regard to letter case, display name
  optional, first and last sign-in times.
- **FR-037**: The sign-in completion process MUST have integration tests for: first sign-in creates
  the record; a later sign-in updates name, e-mail and last sign-in time without a duplicate;
  simultaneous first sign-ins leave exactly one record; a missing e-mail is refused; an e-mail held
  by another record (including one differing only in letter case) is refused and changes nothing;
  an e-mail change at the provider updates the same record.
- **FR-038**: Access rules MUST have integration tests for every data endpoint: no session answers
  "not signed in" and never redirects; a session without `user` answers "no permission" (except
  "current user" and sign-out); the administrator-only data without `admin` answers "no
  permission"; the right role succeeds. Tests MUST also cover: every item in FR-035 is reachable
  without sign-in; a state-changing request without the forgery-protection marker is refused;
  a local return address is honoured and a foreign one is replaced by the home page; sign-out ends
  the session; "current user" returns the identity, or "not signed in".
- **FR-039**: Error responses MUST have integration tests: an unknown data address answers "not
  found"; an unexpected failure answers "something went wrong" with a reference code and no
  technical details, and the code appears in the logs; an unavailable dependency answers "service
  unavailable".
- **FR-040**: The frontend MUST have automated tests for: an unsigned visitor on a page is sent to
  sign-in with the return address; a "not signed in" answer during use triggers sign-in once,
  centrally; a "no permission" answer shows the no-permission page; a signed-in account without
  `user` sees the no-access page; each error page in FR-031 shows its message and way forward,
  including the reason on "sign-in failed"; a rendering failure stays contained with a retry; the
  administrator link is hidden from non-admins; the home page falls back to the e-mail when there is
  no display name.
- **FR-041**: Reusable components introduced by this feature (for example the error page layout)
  MUST have workshop stories covering their variants, per the constitution.
- **FR-042**: An automated check MUST verify the committed local identity-provider configuration:
  the Drozdimate application registration and its return addresses, the `user` and `admin` roles,
  `user` as the default role, roles sent to Drozdimate, the sign-in page style selected, and seeded
  test accounts with e-mails and their documented roles.
- **FR-043**: Automated tests MUST NOT depend on a running identity provider; they simulate
  signed-in users with chosen roles and claims. A real sign-in against the local identity provider,
  the restyled sign-in page (including its contrast and keyboard focus) and account persistence
  across restarts MUST be covered by a short documented manual check.
- **FR-044**: The feature is not done while any of its tests, or any earlier test, fails.

### Key Entities

- **User**: a person who has signed in to Drozdimate at least once. Holds: Drozdimate's own
  identifier, the identity provider's identifier (issuer), the provider's permanent identifier for
  the person (subject), e-mail (required), display name (optional), first sign-in time, last
  sign-in time. Unique on issuer plus subject (how sign-in finds the record) and unique on e-mail
  ignoring letter case (how people and later features refer to the user). Holds no password and
  no roles. Later features will add profile data and relationships to it.
- **Role** (owned by the identity provider, not stored by Drozdimate): a named permission. This
  feature defines `user` and `admin`.
- **Session** (not stored in the database): the signed-in state of one browser, holding the user's
  identity and roles as of their last sign-in.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer with the prerequisites and a published database goes from a fresh clone
  to a successful sign-in with a seeded test account in under 10 minutes, excluding first-time
  container image downloads, without any manual identity-provider setup.
- **SC-002**: An account created by hand in the identity provider can sign in and see the hello page
  within 2 minutes of being created, with no change to Drozdimate.
- **SC-003**: A signed-out visitor reaches the hello page in one sign-in form submission, and a
  return visit within an active session shows it without any sign-in step.
- **SC-004**: 100% of application pages and data endpoints are covered by automated checks proving
  they are refused without a session, and role-restricted ones are refused without the role.
- **SC-005**: After 100 sign-ins of the same account (including simultaneous first sign-ins),
  exactly one user record exists for it.
- **SC-006**: Each error page listed in FR-031 can be triggered in a test and shows its way forward;
  none of them displays technical details.
- **SC-007**: Switching the deployment to Microsoft Entra ID requires zero code changes, verified by
  following the documented configuration steps.
- **SC-008**: A role granted or removed in the identity provider is reflected in Drozdimate at the
  person's next sign-in in 100% of tested cases.
- **SC-009**: A first-time visitor recognises the sign-in page as part of Drozdimate (brand colors,
  logo and Neo-Brutalist borders and shadows are visible) without any change in how sign-in works.
- **SC-010**: Every functional requirement is covered by at least one automated test or by a step
  of the documented manual check, and the whole test suite passes.

## Assumptions

- **Sign-in form**: the sign-in form is the identity provider's own page, not a form built into
  Drozdimate. That is how OpenID Connect works and it keeps passwords out of Drozdimate. Keycloak's
  page gets a light restyle (FR-028); its account console and admin console keep the default look.
  A Microsoft Entra ID deployment uses Microsoft's own sign-in page, which can only be branded in
  Azure (logo, background, colors) and is out of scope.
- **Roles live in the identity provider**: answering the question in the request, roles are kept in
  Keycloak (or Entra ID), not in Drozdimate's database. The user record stores the e-mail (the
  user's identifier within Drozdimate) and the display name as last reported at sign-in.
- **One provider per deployment**: the sign-in page does not offer a choice between providers. If
  several providers are needed at once later (for example "Sign in with Microsoft" next to local
  accounts), Keycloak can broker Microsoft logins without changing Drozdimate; that is out of scope
  here.
- **Session length**: an 8-hour inactivity limit is the default; the exact value is configuration.
- **Disabled accounts**: ending existing sessions immediately when an account is disabled at the
  provider is out of scope; the session ends at sign-out or inactivity.
- **E-mails at the provider**: accounts created by hand in the local Keycloak must be given an
  e-mail; the seeded test accounts have one. An Entra ID deployment must be configured to send the
  e-mail claim. Whether the provider verified the e-mail is not checked in this phase, because
  sign-in matching does not rely on it.
- **Self-registration, password reset, multi-factor sign-in and e-mail verification** are handled
  (or not) by the identity provider and need no Drozdimate work. Self-registration stays off
  locally; the developer creates accounts by hand.
- **Database publishing**: the new user table is added to the database project and published by
  the developer; the local environment does not create or migrate the database.
- **Error page visuals** and the sign-in page style reuse the components from feature 001 (design system foundation).
- **Reference blueprint**: the local Keycloak setup (orchestrated container, committed realm import,
  persistent data) follows the referenced blueprint project. The blueprint's token-based API sign-in
  is not reused, because the constitution requires a server-held session cookie with no tokens in
  the browser.
- **Hello page content** is a placeholder: greeting, name, e-mail, roles, sign-out button, and a link
  to the administrator-only page for admins.
