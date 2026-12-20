# Quickstart: Sign-In, Roles and Error Pages

**Feature**: `002-oidc-auth-error-pages` | **Plan**: [plan.md](./plan.md)

This guide proves the feature works end to end. The manual check in section 5 is the one FR-043
requires. It is later copied into `docs/authentication.md` with the Entra ID steps (FR-027).

## 1. How sign-in works, in plain words

Three parties take part:

- **The browser.**
- **Drozdimate's server.**
- **Keycloak**, the *identity provider*. It owns the accounts, passwords and roles.

Drozdimate never sees a password. It trusts a signed statement from Keycloak about who the person
is.

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Drozdimate server
    participant K as Keycloak
    B->>S: GET /api/auth/me (no cookie)
    S-->>B: 401
    B->>S: GET /api/auth/login?returnUrl=/admin
    S-->>B: 302 to Keycloak (client id, PKCE challenge)
    B->>K: Sign-in page, user types password
    K-->>B: 302 to /api/auth/signin-oidc with one-time code
    B->>S: code
    S->>K: Exchange code + client secret + PKCE verifier
    K-->>S: ID token (sub, email, name, roles), signed
    S->>S: Check signature, record sign-in in the User table
    S-->>B: Set HttpOnly session cookie, 302 to /admin
```

| Word | Meaning here |
| --- | --- |
| **OIDC** (OpenID Connect) | The standard both Keycloak and Microsoft Entra ID speak, so switching providers is configuration only |
| **Realm** | A Keycloak "tenant": its own users, roles and apps. Ours is `drozdimate` |
| **Client** | Drozdimate's registration in Keycloak (`drozdimate-web`), with a secret and allowed return addresses |
| **Authorization code + PKCE** | Keycloak hands the browser a one-time code. Only the server, holding the secret and a one-time verifier, can turn it into a token |
| **ID token** | Keycloak's signed statement: `sub` (permanent id of the person), `email`, `name`, `roles` |
| **Issuer + subject** | Which provider (issuer URL) plus that provider's permanent id for the person. This is how Drozdimate recognises a returning user, even after an e-mail change |
| **Claims** | The individual facts in the token (`email = ...`, `roles = [user, admin]`) |
| **Role mapper** | A Keycloak setting that puts the person's roles into the token as a flat `roles` list |
| **BFF** (backend for frontend) | The server does the OIDC work and keeps the session in a cookie that page scripts cannot read. No token ever reaches the browser |

## 2. Prerequisites

- .NET SDK per `global.json`, Node per `src/frontend/package.json` `engines`, Docker Desktop
  running.
- The database published with the new `users.User` table to both **Local** and **Tests**
  (`db/DrozdimateDb`, `Local.publish.xml` and `Tests.publish.xml`). The developer publishes; the
  agent never does.
- Chrome, Edge or Firefox. Safari rejects `Secure` cookies on `http://localhost` (research R-12).
- Ports 8180 (Keycloak) and 5173 (Vite) are free.

## 3. Run

```powershell
cd src
aspire run          # or: dotnet run --project Drozdimate.AppHost
```

Expected:

- The dashboard shows `keycloak`, `server` and `webfrontend` running.
- On first start, Keycloak imports the realm, which takes about a minute.

Keycloak admin console: <https://localhost:8180/admin/> (user `admin`, password `admin`). Choose
the realm **drozdimate**.

Seeded accounts:

| Username / password | Roles |
| --- | --- |
| `admin` / `admin` | user, admin |
| `user` / `user` | user |
| `noaccess` / `noaccess` | none |

## 4. Validation scenarios

| # | Steps | Expected | Covers |
| --- | --- | --- | --- |
| V1 | Fresh private window, open <http://localhost:5173/> | Redirected to the Keycloak page with Drozdimate colours, logo, thick borders and hard shadows | US1-1, US5-5, FR-028 |
| V2 | Sign in as `user` | "Hello, …" page with e-mail and roles `user`; no admin link | US1-3, FR-014 |
| V3 | Open <http://localhost:5173/admin> as `user` | "No permission" page | US2-2 |
| V4 | Sign out | Keycloak asks to confirm; afterwards any address asks for sign-in again | US1-5, FR-005 |
| V5 | Private window, open <http://localhost:5173/admin?tab=2>, sign in as `admin` | Lands on `/admin?tab=2`; user count shown | US1-2, US2-1 |
| V6 | Sign in as `noaccess` | "No access" page with Sign out | US2-5, FR-011 |
| V7 | Admin console: create user `jana` with an e-mail and a password, assign no roles; sign in as `jana` | Hello page (default role `user`) | US2-6, SC-002 |
| V8 | Admin console: grant `jana` the `admin` role; sign out and in | Admin link visible, `/admin` opens | US2-3, SC-008 |
| V9 | Change `jana`'s first name in Keycloak; sign out and in | Hello page shows the new name; still one row for `jana` in `users.User` | US3-2 |
| V10 | Create user `nomail` without an e-mail; sign in | Keycloak's own "Update Account Information" form asks for the e-mail, because its default user profile requires one. Drozdimate's "Sign-in failed" page for a missing e-mail serves providers that do not require one; `SignInEventTests` covers it | US3-5 |
| V11 | After V7, delete `jana` in Keycloak and create a new user with the same e-mail (new subject); sign in with it | "Sign-in failed": the e-mail belongs to another account; the old row is unchanged | US3-4 |
| V12 | Signed in, open <http://localhost:5173/nope> | "Page not found" | US4-1 |
| V13 | Stop the `keycloak` resource in the dashboard; in a private window open the app | "Sign-in failed": the service cannot be reached; no redirect loop | US4-5 |
| V14 | Stop the SQL Server service (or point the connection string at a wrong server); signed in as `admin`, open `/admin` | "Service unavailable" with Try again | US4-6 |
| V15 | Stop Aspire, start it again; sign in as `jana` | `jana` still exists and signs in | US5-3, FR-025 |
| V16 | `curl -i -X POST http://localhost:5173/api/auth/logout` (no `X-CSRF`) | 400 `CsrfHeaderMissing` | FR-008 |
| V17 | `http://localhost:5173/api/auth/login?returnUrl=https://evil.example` | After sign-in, lands on `/` | FR-004 |

## 5. Manual check (FR-043)

Run before calling the feature done. Record date and result in the PR description.

1. V1 to V6 and V15 pass. These are the real sign-ins and restart persistence that automated tests
   cannot cover.
2. **Keyboard**:
   - Tab through the Keycloak sign-in page: focus is always visible (crimson ring), and every field
     has a visible label.
   - Submit with wrong credentials: the error text is readable and announced.
3. **Contrast**: run the browser's accessibility checker (Lighthouse or axe DevTools) on the
   sign-in page and the error page. No contrast failures (WCAG 2.2 AA).
4. **Related screens**: the Keycloak log-out confirmation and "page expired" screens show the same
   restyle.
5. **Widths**: open the hello page, the admin page, one error page and the Keycloak sign-in page
   at mobile (about 360 wide), tablet (about 768) and desktop widths. Nothing overflows
   horizontally, and every control stays reachable.

## 6. Automated gates

```powershell
cd src
dotnet build Drozdimate.slnx          # no new warnings
dotnet test --solution Drozdimate.slnx

cd frontend
npm run generate:api                  # schema.d.ts matches the committed OpenAPI file
npm run lint
npm run build
npm run test                          # unit + storybook (a11y) projects
```

## 7. Reset local Keycloak

Realm JSON or theme changes after the first run need care:

- **Theme CSS**: edits show on reload. The theme is bind-mounted and `start-dev` does not cache
  themes.
- **Realm JSON**: edits are not re-imported while the data volume exists. To apply them:
  1. Stop Aspire.
  2. Remove the container and volume:
     `docker rm -f <keycloak container>` and `docker volume rm <...keycloak-data volume>`.
  3. Start again. Accounts created by hand are lost.

## 8. Running the server without Aspire

```powershell
cd src/Drozdimate.Server
dotnet user-secrets set "App:Authentication:Oidc:Authority" "https://localhost:8180/realms/drozdimate"
dotnet user-secrets set "App:Authentication:Oidc:ClientId" "drozdimate-web"
dotnet user-secrets set "App:Authentication:Oidc:ClientSecret" "drozdimate-dev-secret"
dotnet user-secrets set "App:Authentication:Oidc:RequireHttpsMetadata" "false"
dotnet run --launch-profile https     # https://localhost:7504, serves the built frontend
```
