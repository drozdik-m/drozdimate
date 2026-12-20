# Component review (checkpoint C2)

**Feature**: `002-oidc-auth-error-pages`

The developer reviews each new component in Storybook before any page uses it (constitution Principle V).

| Component | Status | Date | Notes |
| --- | --- | --- | --- |
| `ErrorPageLayout` | approved | 2026-12-20 | First round: remove the logo. Removed; approved on the second round. |
| `AppShell` | approved | 2026-12-20 | |
| `InlineError` | approved | 2026-12-20 | First round: add a version without "Try again" and a "Reload page" option. `onRetry` is now optional and `reload` adds "Reload page"; approved on the second round. |
| `LoadingState` | approved | 2026-12-20 | |
| `SectionBoundary` | approved | 2026-12-20 | Approved, with more space between the sections in the story (story-only change). |

# Local Keycloak check (T050)

Run on 2026-12-20 with `dotnet run --project src/Drozdimate.AppHost` (Keycloak 26.8.3, Aspire 17.0.2).

| Check | Result |
| --- | --- |
| Realm imported | Yes, after one fix: the default-role composite named Keycloak's built-in `offline_access` and `uma_authorization`, which do not exist yet while a realm with its own role list imports. The composite now lists only `user`. |
| Issuer | `https://localhost:8180/realms/drozdimate`. Aspire serves Keycloak over HTTPS with the ASP.NET development certificate (research R-03 note). |
| Seeded roles | `dev-admin`: `admin`, `user`. `dev-user`: `user`. `dev-noaccess`: none, so the R-04 fallback is not needed. |
| Default role | An account created afterwards gets `user` (plus Keycloak's built-ins). |
| Sign-in page restyle | Applied: paper background, ink bird and wordmark, bordered card with a hard shadow, crimson button, ink focus ring, red error state. Checked on screenshots of the sign-in and failed sign-in screens. |
| Account survives a restart | An account created through the admin API was still there after the AppHost and the Keycloak container restarted. It was deleted afterwards. |

# Sign-in end to end (T063)

Run on 2026-12-20 against the AppHost (Keycloak 26.8.3, Vite at http://localhost:5173), driven by Playwright Chromium in fresh browser contexts.

| Scenario | Result |
| --- | --- |
| V1 | Pass. Opening `/` redirects to `https://localhost:8180`, whose sign-in page loads `drozdimate.css`. |
| V2 | Pass. `dev-user` lands on "Hello, Dev User" with the e-mail and the role `user`, and no admin link. |
| Session cookie | `drozdimate.session` is `HttpOnly`, `Secure`, `SameSite=Lax`, and a browser-session cookie; the ticket inside expires after 8 hours without requests (covered by `AuthEndpointsTests`). |
| V4 | Pass. "Sign out" goes to Keycloak's restyled "Do you want to log out?" screen. Afterwards, opening the app shows the sign-in form again. |
| V5 | Partly. A deep link `/?tab=2` survives sign-in as `dev-admin`. The `/admin?tab=2` variant is checked with US2, which adds the page. |
| V17 | Pass. `/api/auth/login?returnUrl=https://evil.example` ends on `http://localhost:5173/` after sign-in. |

# User records (T068)

Run on 2026-12-20 against the AppHost, with accounts created through Keycloak's admin API and deleted afterwards.

| Scenario | Result |
| --- | --- |
| V7 (setup) | Hello page for a hand-created account with no roles assigned. Its token carried `offline_access`, `uma_authorization` and `default-roles-drozdimate` next to `user`, which led to the role filter in research R-04; V7 is re-run in T077. |
| V9 | Pass. After the first name changed in Keycloak, the next sign-in greets "Johana Nováková" and `GET /api/auth/me` returns the same record id as before. |
| V10 | Not reachable with Keycloak's defaults. Keycloak itself asks for the e-mail ("Update Account Information") before it issues a token. The "email-missing" page serves providers that do not require an e-mail; `SignInEventTests` covers it. |
| V11 | Pass. A new account with a deleted account's e-mail ends on `/sign-in-failed?reason=email-taken` with no session cookie. |
| `users.User` | One row per person: V9 kept the same record id. For the row-level check (the old row unchanged after V11), see C3. |

Automated: `SignInEventTests` (7) and `SignInCompletionTests`, including "Session keeps only the roles Drozdimate knows", pass.

# Role-based access (T077)

Run on 2026-12-20 against the AppHost, driven by Playwright Chromium. `jana-*` accounts were created through Keycloak's admin API and deleted afterwards.

| Scenario | Result |
| --- | --- |
| V3 | Pass. `dev-user` at `/admin` sees "No permission"; `GET /api/admin/summary` answers 403. |
| V5 | Pass. `/admin?tab=2` survives sign-in as `dev-admin` and shows the user count. |
| V6 | Pass. `dev-noaccess` sees only "No access" with Sign out, no app shell; the API answers 403. |
| V7 | Pass. A hand-created account with no roles assigned gets "Hello, Jana Nováková", session roles `["user"]` (Keycloak's built-ins filtered out), and no admin link. |
| V8 | Pass. After `admin` was granted in Keycloak, the next sign-in has roles `admin`, `user` (Keycloak's order), shows the Administration link, and the link opens `/admin`. |

# Error pages (T086)

Run on 2026-12-20 against the AppHost, driven by Playwright Chromium.

| Scenario | Result |
| --- | --- |
| V12 | Pass. Signed in as `dev-admin`, `/nope` shows "Page not found" with "Go to home page". |
| V13 | Pass. With the Keycloak container stopped before the server first fetched its metadata, opening the app ends on `/sign-in-failed?reason=provider-unreachable` ("cannot be reached right now") and stays there; no redirect loop. Keycloak was started again afterwards. Once the server has cached the metadata, a Keycloak outage shows the browser's own connection error at `localhost:8180`, because the browser goes there directly. |
| V14 | Pass. With `ConnectionStrings__Database` pointed at a closed port, an existing `dev-admin` session at `/admin` shows "Service unavailable" with Try again; `GET /api/admin/summary` answers 503 with `Retry-After: 5`. |
| Sign-in with the database down (not in the spec) | Ends on "Sign-in failed" with `reason=provider-error`, "The sign-in service returned an error", although Keycloak worked. Raised as a follow-up. |

# Requirement coverage (T093, SC-010)

Test files are in `src/Drozdimate.Server.Tests` (S), `src/Drozdimate.Domain.Tests` (D) and `src/frontend/src` (F). "V" steps are quickstart scenarios, with results above.

| Requirement | Covered by |
| --- | --- |
| FR-001 | S `AccessRulesTests` matrix (anonymous → 401); F `auth.test.tsx` "sends an anonymous visitor to sign-in"; F `errors.test.tsx` "sends an anonymous visitor at an unknown address to sign-in" |
| FR-002 | S `AuthEndpointsTests.Login_sends_an_anonymous_visitor_to_the_provider_with_pkce_and_keeps_the_return_address`; F `auth.test.tsx`; V1, V5 |
| FR-003 | S `ApiRoutingTests.Unknown_api_route_returns_unauthorized_to_an_anonymous_caller_without_redirecting`, `AuthEndpointsTests.Me_answers_401_without_a_session`, `AccessRulesTests` |
| FR-004 | S `ReturnUrlTests`, `AuthEndpointsTests.Login_replaces_a_foreign_return_address_with_the_home_page`; V17 |
| FR-005 | S `AuthEndpointsTests.Logout_*`; F `auth.test.tsx` "signs out with the CSRF header"; V4 |
| FR-006 | S `AuthEndpointsTests.Session_ends_after_the_idle_timeout_and_each_request_past_half_of_it_extends_it`, `AuthenticationOptionsTests` |
| FR-007 | S `AuthEndpointsTests.Session_cookie_is_http_only_secure_and_same_site_lax`, `SignInCompletionTests.Valid_token_records_the_sign_in_and_builds_the_slim_session` (only the listed claims, no tokens) |
| FR-008 | S `AccessRulesTests.State_changing_api_request_without_the_csrf_header_is_rejected`, `AuthEndpointsTests.Logout_without_the_csrf_header_is_refused`; F `client.test.ts` |
| FR-009 | S `AuthEndpointsTests.Me_returns_the_record_and_the_sessions_roles` (roles from the session, not the database); the `users.User` table has no role column |
| FR-010 | S `KeycloakRealmTests.Realm_defines_user_and_admin_and_new_accounts_get_user`, `SignInCompletionTests.Session_keeps_only_the_roles_drozdimate_knows` |
| FR-011 | S `AccessRulesTests` (no roles → 403); F `admin.test.tsx` "shows the no-access page"; V6 |
| FR-012 | S `AccessRulesTests` (`/api/admin/summary`), `AdminEndpointsTests`; F `admin.test.tsx`; V3, V5, V8 |
| FR-013 | S `SignInCompletionTests` (roles read from each new token); V8 |
| FR-014 | F `admin.test.tsx` "hides the admin link", "takes an admin from the home page"; V2, V7 |
| FR-015 | S `RecordSignInCommandTests.First_sign_in_creates_one_record`, `Later_sign_in_updates_name_email_and_time_without_a_second_record`; V9 |
| FR-016 | S `RecordSignInCommandTests.Email_change_for_the_same_subject_updates_the_same_record`; V9 |
| FR-017 | S `RecordSignInCommandTests.Email_held_by_another_subject_is_rejected_and_the_other_record_is_unchanged`, `SignInEventTests.Email_of_another_person_ends_on_the_explained_page_without_a_session`; D `Users`; V11 |
| FR-018 | S `SignInEventTests` (reason page, no session, warning without the e-mail), `SignInCompletionTests`; F `SignInFailedPage.test.tsx`; V11 (V10: Keycloak asks for the e-mail first) |
| FR-019 | S `RecordSignInCommandTests.Later_sign_in_updates_name_email_and_time_without_a_second_record`, `Sign_in_without_a_name_stores_no_name` |
| FR-020 | S `AuthEndpointsTests.Me_*` |
| FR-021 | S `ProviderNeutralityTests`; every sign-in test runs against `OidcProviderStub`, not Keycloak |
| FR-022 | S `AuthenticationOptionsTests.Server_does_not_start_without_a_provider_authority` (one authority, required) |
| FR-023 | T050 live check; V1 |
| FR-024 | S `KeycloakRealmTests`; T050 live import |
| FR-025 | T050 (AppHost restart and `docker restart` kept a hand-made account); V15 in C3 |
| FR-026 | S `KeycloakRealmTests.Client_secret_matches_the_apphost_default_which_is_its_only_other_copy`; `docs/authentication.md` "Configuration" |
| FR-027 | `docs/authentication.md` (T088), reviewed in C3 |
| FR-028 | F `keycloakTheme.test.ts`; S `KeycloakRealmTests.Realm_uses_the_drozdimate_sign_in_theme_extending_keycloak_v2`; T050 and V4 screenshots |
| FR-029 | C3 manual check §5 (keyboard, contrast) |
| FR-030 | S `KeycloakRealmTests` (theme files beside the realm); F `keycloakTheme.test.ts` (palette drift) |
| FR-031 | F `errors.test.tsx`, `admin.test.tsx`, `SignInFailedPage.test.tsx`, `auth.test.tsx`; `ErrorPageLayout` stories (C2); V12–V14 |
| FR-032 | S `ReferenceCodeTests`; F `errors.test.tsx` "shows the reference code of a server failure and no technical detail", `errors.test.ts` |
| FR-033 | F `SectionBoundary` tests, `errors.test.tsx` "keeps a failing section inside its part of the page" |
| FR-034 | F `SignInFailedPage.test.tsx` (no `/me` handler; an unhandled request fails the test), `errors.test.tsx` (500 page while `/me` fails) |
| FR-035 | S `AccessRulesTests.Everything_spec_fr_035_lists_answers_without_a_session`, `Every_endpoint_states_its_access_rule` |
| FR-036 | D `Users` (43 tests) |
| FR-037 | S `SignInCompletionTests`, `SignInEventTests`, `AuthEndpointsTests` callback tests |
| FR-038 | S `AccessRulesTests` |
| FR-039 | S `ApiRoutingTests`, `ReferenceCodeTests`, `ServiceUnavailableTests`, `ProgramErrorHandlingTests` |
| FR-040 | F `auth.test.tsx`, `admin.test.tsx`, `errors.test.tsx`, `SignInFailedPage.test.tsx`, `client.test.ts`, `signIn.test.ts`, `queryClient.test.ts` |
| FR-041 | Storybook stories for `ErrorPageLayout`, `AppShell`, `InlineError`, `LoadingState`, `SectionBoundary` (C2, a11y project) |
| FR-042 | S `KeycloakRealmTests` |
| FR-043 | `OidcProviderStub` (authority `https://idp.test`, which does not resolve) |
| FR-044 | T091 and T092 gates: backend 189 tests, frontend 305 tests, all green |
| SC-001 | C3 |
| SC-002 | V7 (T077) |
| SC-003 | V1, V2 (T063): one form submission from the app to the hello page |
| SC-004 | S `AccessRulesTests.Every_endpoint_states_its_access_rule` and the matrix; F route tests |
| SC-005 | S `RecordSignInCommandTests.Hundred_sequential_sign_ins_keep_one_record`, `Two_simultaneous_first_sign_ins_create_exactly_one_record` |
| SC-006 | F `errors.test.tsx`, `admin.test.tsx`, `SignInFailedPage.test.tsx`, `auth.test.tsx` |
| SC-007 | S `ProviderNeutralityTests`; `docs/authentication.md` "Switching to Microsoft Entra ID" |
| SC-008 | V8 |
| SC-009 | T050 screenshots; C3 |
| SC-010 | This table. The gaps it found (startup validation of the sign-in settings) are now covered by `AuthenticationOptionsTests` |

# Checkpoint C3 (T094)

## Round 1, 2026-12-20: found problems

The developer ran the manual check. These passed: sign-in, sign-out, "Page not found", restart persistence of a new Keycloak account, and `users.User` in the Local database (one row per person).

| Finding | Fix |
| --- | --- |
| "Do you want to log out?" sits directly on top of the Logout button | `drozdimate.css`: `#kc-logout-confirm .instruction` gets `margin-block-end: var(--pf-v5-global--spacer--lg)`. Measured gap now 24 CSS px |
| After log-out, `http://localhost:5173/api/auth/signout-callback-oidc` shows a blank white page | Cause: the OIDC handler adds `state` (which carries the return address) only after `OnRedirectToIdentityProviderForSignOut`, and that event ends the request first. Without a state, the callback answered an empty 200. `OidcEvents` now protects the state itself before building the sign-out URL. `OnSignedOutCallbackRedirect` also sends a callback without a readable state to `/`. Tests: `AuthEndpointsTests.Provider_returns_the_signed_out_person_to_the_home_page`, `Sign_out_callback_without_a_readable_state_goes_to_the_home_page` |
| Account names should not have the `dev-` prefix | Seeded accounts are now `admin`, `user` and `noaccess` (password = username, e-mail `<name>@drozdimate.test`) in the realm file, its tests and the docs. The running Keycloak was updated through the admin API: username editing was allowed briefly, the three accounts were renamed with their ids unchanged, so their `users.User` rows remain the same records, and the setting was switched back off. Results above this section use the old names |
| Link the docs and quick setup from `README.md` | `README.md` has a "Quick setup" section linking `docs/authentication.md`, the Keycloak README and the quickstart |

## Round 2, 2026-12-20: passed

The developer restarted the app and confirmed the fixes: the log-out page spacing, log-out ending back at the app, the `admin` / `user` / `noaccess` accounts and the README links.
