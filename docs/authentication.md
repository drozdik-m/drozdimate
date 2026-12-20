# Sign-in and roles

Drozdimate signs people in with OpenID Connect (OIDC). Locally the identity provider is Keycloak,
which the AppHost starts. Production can use Microsoft Entra ID or any other OIDC provider; the
switch is configuration only.

- [How sign-in works](#how-sign-in-works)
- [Accounts and roles locally](#accounts-and-roles-locally)
- [Configuration](#configuration)
- [Switching to Microsoft Entra ID](#switching-to-microsoft-entra-id)
- [Provider requirements](#provider-requirements)
- [Manual check](#manual-check)

Keycloak details (admin console, theme, resetting the realm) are in
[`src/Drozdimate.AppHost/keycloak/README.md`](../src/Drozdimate.AppHost/keycloak/README.md).

## How sign-in works

Three parties take part:

- **The browser.**
- **Drozdimate's server.**
- **The identity provider** (Keycloak locally). It owns the accounts, passwords and roles.

Drozdimate never sees a password. It trusts a signed statement from the provider about who the
person is.

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Drozdimate server
    participant K as Identity provider
    B->>S: GET /api/auth/me (no cookie)
    S-->>B: 401
    B->>S: GET /api/auth/login?returnUrl=/admin
    S-->>B: 302 to the provider (client id, PKCE challenge)
    B->>K: Sign-in page, the person types their password
    K-->>B: 302 to /api/auth/signin-oidc with a one-time code
    B->>S: code
    S->>K: Exchange code + client secret + PKCE verifier
    K-->>S: ID token (sub, email, name, roles), signed
    S->>S: Check the signature, record the sign-in in users.User
    S-->>B: HttpOnly session cookie, 302 to /admin
```

| Word | Meaning here |
| --- | --- |
| **OIDC** (OpenID Connect) | The standard Keycloak and Entra ID both speak, which is why switching providers needs no code |
| **Realm** | A Keycloak "tenant" with its own users, roles and applications. Ours is `drozdimate` |
| **Client** | Drozdimate's registration at the provider (`drozdimate-web`), with a secret and the addresses it may return to |
| **Authorization code + PKCE** | The provider gives the browser a one-time code. Only the server, which holds the secret and a one-time verifier, can turn it into a token |
| **ID token** | The provider's signed statement: `sub` (the person's permanent id), `email`, `name`, `roles` |
| **Issuer + subject** | Which provider (its URL) plus that provider's permanent id for the person. Drozdimate recognises a returning person by this pair, so an e-mail change does not create a second record |
| **Claims** | The single facts in the token, such as `email = ...` or `roles = [user, admin]` |
| **BFF** (backend for frontend) | The server does the OIDC work and keeps the session in a cookie that page scripts cannot read. No token reaches the browser |

What the server does with the token:

1. It records the sign-in in `users.User`: a new row the first time, the latest e-mail and name
   after that. An e-mail that another record already holds refuses the sign-in ("email-taken").
   So does a token without a valid e-mail ("email-missing").
2. It starts a session cookie (`drozdimate.session`). The cookie holds only the issuer, subject,
   e-mail, name, roles and the record id, and it ends after 8 hours without requests.
3. It keeps only the roles it knows, `user` and `admin`. Keycloak adds its own roles
   (`offline_access`, `uma_authorization`, `default-roles-drozdimate`) to every account, and Entra
   can send other applications' roles; the session leaves them out.

Roles live at the provider, not in Drozdimate's database. A role change takes effect at the next
sign-in.

| Role | Gives |
| --- | --- |
| `user` | The application. Without it, a signed-in person sees only "No access" and Sign out |
| `admin` | The administration page, on top of `user` |

## Accounts and roles locally

Start everything from `src` with `aspire run` (or `dotnet run --project Drozdimate.AppHost
--launch-profile https`). Keycloak imports the realm on the first start, which takes about a
minute.

Seeded accounts (password = username):

| Username | Roles |
| --- | --- |
| `admin` | `user`, `admin` |
| `user` | `user` |
| `noaccess` | none |

To add a person:

1. Open the admin console at <https://localhost:8180/admin/> (user `admin`, password `admin`) and
   choose the realm **drozdimate**.
2. *Users → Add user*. Fill in the username, e-mail, first name and last name. Keycloak asks for
   any of the last three that are missing at the first sign-in.
3. *Credentials → Set password*, with *Temporary* off.
4. The account gets `user` through the default role. For `admin`: *Role mapping → Assign role →
   Filter by realm roles → admin*.

Accounts survive restarts: Keycloak keeps its data in a Docker volume.

## Configuration

All settings sit under `App:Authentication`. A missing or invalid value stops the server at
startup.

| Key | Required | Default | Local (set by the AppHost) |
| --- | --- | --- | --- |
| `Oidc:Authority` | yes | | `https://localhost:8180/realms/drozdimate` |
| `Oidc:ClientId` | yes | | `drozdimate-web` |
| `Oidc:ClientSecret` | yes | | `drozdimate-dev-secret` (AppHost parameter `oidc-client-secret`) |
| `Oidc:Scopes` | no | `openid`, `profile`, `email` | default |
| `Oidc:NameClaimType` | no | `name` | default |
| `Oidc:RoleClaimType` | no | `roles` | default |
| `Oidc:RequireHttpsMetadata` | no | `true` | `false` |
| `Session:IdleTimeout` | no | `08:00:00` | default |

Where the values come from:

| Where the server runs | Source |
| --- | --- |
| Aspire | Environment variables the AppHost sets (`App__Authentication__Oidc__*`) |
| `dotnet run` on its own | `dotnet user-secrets` on `Drozdimate.Server` (below) |
| Server or corporate hosting | Environment variables or a secret store |

Secrets never go into committed files.

To run the server without Aspire:

```powershell
cd src/Drozdimate.Server
dotnet user-secrets set "App:Authentication:Oidc:Authority" "https://localhost:8180/realms/drozdimate"
dotnet user-secrets set "App:Authentication:Oidc:ClientId" "drozdimate-web"
dotnet user-secrets set "App:Authentication:Oidc:ClientSecret" "drozdimate-dev-secret"
dotnet user-secrets set "App:Authentication:Oidc:RequireHttpsMetadata" "false"
dotnet run --launch-profile https
```

## Switching to Microsoft Entra ID

No code changes. `ProviderNeutralityTests` fails the build if server or business code names a
provider.

1. **Register the application.** In the Entra admin center: *App registrations → New
   registration*. Choose *Web* as the platform and add the redirect URI
   `https://<host>/api/auth/signin-oidc`.
2. **Set the logout address.** Under *Authentication*, set the front-channel logout URL to
   `https://<host>/api/auth/signout-callback-oidc`. Add it as a redirect URI as well, because the
   server sends it as `post_logout_redirect_uri`.
3. **Create a client secret.** *Certificates & secrets → New client secret*. Store the value in
   user secrets or an environment variable, never in a file in the repository. Note its expiry
   date.
4. **Create the app roles.** *App roles → Create app role*, twice: value `user` and value
   `admin`, both for *Users/Groups*. The values must match exactly; the display names are free.
5. **Assign people.** *Enterprise applications → (the app) → Users and groups → Add
   user/group*, with a role. Entra puts the roles in the `roles` claim of the ID token.
6. **Add the e-mail claim.** *Token configuration → Add optional claim → ID → email*. Accounts
   without a mailbox send no e-mail, and their sign-in is refused with "email-missing".
7. **Configure Drozdimate:**

   | Key | Value |
   | --- | --- |
   | `App:Authentication:Oidc:Authority` | `https://login.microsoftonline.com/<tenant-id>/v2.0` |
   | `App:Authentication:Oidc:ClientId` | the *Application (client) ID* |
   | `App:Authentication:Oidc:ClientSecret` | the secret from step 3 |

   Leave `RequireHttpsMetadata` at its default, `true`.

People who signed in through Keycloak get new records under Entra, because the issuer differs. An
e-mail that a Keycloak-era record already holds refuses the sign-in ("email-taken"). Before
switching an environment that has data, remove or reassign those rows.

## Provider requirements

Any OIDC provider works if it offers:

- the authorization code flow with PKCE (S256) and a confidential client (one with a secret);
- an ID token with `sub`, `email`, optionally `name`, and a flat `roles` array that uses the
  values `user` and `admin`;
- RP-initiated logout (an `end_session_endpoint`) that accepts `client_id` and
  `post_logout_redirect_uri`;
- registration of the redirect URI `https://<public host>/api/auth/signin-oidc` and the
  post-logout URI `https://<public host>/api/auth/signout-callback-oidc`.

## Manual check

Run this before calling a sign-in change done, and note the date and result in the pull request.

1. **Real sign-ins.** Quickstart scenarios V1 to V6 and V15 in
   `specs/002-oidc-auth-error-pages/quickstart.md`: sign in as each seeded account, use a deep
   link, sign out, and check that a hand-made account survives a restart.
2. **Keyboard.**
   - Tab through the Keycloak sign-in page: focus is always visible (crimson ring), and every
     field has a visible label.
   - Submit wrong credentials: the error text is readable and announced.
3. **Contrast.** Run Lighthouse or axe DevTools on the sign-in page and on an error page. No
   contrast failures (WCAG 2.2 AA).
4. **Related screens.** The Keycloak log-out confirmation and "page expired" screens show the
   same style.
5. **Widths.** Open the hello page, the administration page, an error page and the Keycloak
   sign-in page at about 360, 768 and 1280 pixels wide. Nothing overflows sideways, and every
   control stays reachable.
