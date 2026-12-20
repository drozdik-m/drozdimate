# Research: Sign-In, Roles and Error Pages

**Feature**: `002-oidc-auth-error-pages` | **Date**: 2026-12-20 | **Plan**: [plan.md](./plan.md)

Each entry gives the decision, why, and what else was considered. Items marked **Verify** are
facts to confirm in the first task that touches them; the plan already names the fallback.

## R-01: Package versions

**Decision**:

| Package | Version | Project |
| --- | --- | --- |
| `Aspire.Hosting.Keycloak` | `17.0.2-preview.1.26615.6` | AppHost |
| `Microsoft.AspNetCore.Authentication.OpenIdConnect` | `11.0.1` | Server |
| `Microsoft.Extensions.ApiDescription.Server` | `11.0.1` | Server (build-time OpenAPI file) |
| `@tanstack/react-router` | `^1.171.0` | frontend |
| `@tanstack/react-query` | `^5.108.9` | frontend |
| `openapi-fetch` | `^0.17.0` | frontend |
| `openapi-typescript` | `^7.13.0` (dev) | frontend |
| `msw` | `^3.0.12` (dev) | frontend |

A new `Drozdimate.Domain.Tests` project uses `xunit.v3` 4.0.3 and `MartinDrozdik.DDD.Testing`
0.12.1, like `Drozdimate.Server.Tests`.

**Rationale**: The Keycloak hosting integration ships only as a preview; its version matches
the other Aspire packages (17.0.2). The constitution already names TanStack Router, TanStack
Query, openapi-typescript, openapi-fetch and MSW, so adding them needs no new approval.
TanStack Form and Zod are not added: this feature has no forms.

**Alternatives**: A plain `AddContainer("quay.io/keycloak/keycloak")` was rejected. The
constitution names the Keycloak hosting integration, and the integration already handles the
admin credentials, health check and realm import.

## R-02: How sign-in works (OIDC in plain words)

**Decision**: OpenID Connect authorization code flow with PKCE. The server is the OIDC
client: the backend-for-frontend (BFF) pattern from the constitution.

1. The browser asks the server for something. There is no session cookie, so the server answers
   401 and the frontend sends the browser to `/api/auth/login?returnUrl=/where/I/was`.
2. The server redirects the browser to Keycloak's sign-in page. The redirect carries the client id,
   the return address `/api/auth/signin-oidc`, and a one-time PKCE challenge.
3. The person types their password **into Keycloak**. Drozdimate never sees it.
4. Keycloak sends the browser back to `/api/auth/signin-oidc` with a short-lived *code*.
5. The server exchanges the code with Keycloak directly, server to server, using the client secret
   and the PKCE verifier. It receives an *ID token*: a signed statement of who the person is (`sub`,
   `email`, `name`) and which `roles` they hold.
6. The server checks the signature, records the sign-in in the `User` table, then writes an
   encrypted, HttpOnly session cookie and redirects to `/where/I/was`. The ID token is dropped;
   only the few claims the app needs stay in the cookie.
7. Every later request carries the cookie. Page scripts cannot read it, and no token ever reaches
   them.

**Rationale**: This is what the constitution prescribes. It keeps tokens out of the browser
(FR-007) and works with any standard provider (FR-021).

**Alternatives**: The blueprint's JWT bearer tokens held by the SPA were rejected, because
tokens in JavaScript are exposed to XSS and the constitution forbids them. A sign-in form built
into Drozdimate was also rejected: passwords would pass through the app, and switching to
Entra ID would no longer be a configuration change.

## R-03: Keycloak in the AppHost

**Decision**:

- `builder.AddKeycloak("keycloak", port: 8180, adminUsername, adminPassword)`, with
  `.WithLifetime(ContainerLifetime.Persistent)`, `.WithDataVolume()`,
  `.WithRealmImport("./keycloak/realms")` and a read-only bind mount of
  `./keycloak/themes/drozdimate` at `/opt/keycloak/themes/drozdimate`. This follows the blueprint,
  minus its Postgres and publish-mode branches.
- Admin console credentials: an AppHost parameter `keycloak-admin-password`, secret, with default
  value `admin`. These are development credentials (FR-024).
- Server wiring:
  - `server.WithReference(keycloak).WaitFor(keycloak)`;
  - `App__Authentication__Oidc__Authority` is set to
    `ReferenceExpression.Create($"{keycloak.GetEndpoint("http").Property(EndpointProperty.Url)}/realms/drozdimate")`;
  - `ClientId`, `ClientSecret` (a secret parameter whose default is the realm's dev secret) and
    `RequireHttpsMetadata=false` are passed as environment variables.

**Found during implementation (Aspire 17.0.2)**: when the ASP.NET development certificate is
available, `AddKeycloak` switches its `http` endpoint to `https` (container port 8443) and mounts
the certificate. The issuer is then `https://localhost:8180/realms/drozdimate`. The Authority is
built from the endpoint's URL, so it follows the scheme without code changes.

**Why a pinned port (8180)**: the issuer is `http://localhost:<port>/realms/drozdimate`, and
user records are keyed on issuer + subject (FR-016). A port that changed between runs would give
every person a new identity. Their old record still holds their e-mail, so the second sign-in
would be refused as "e-mail taken". A persistent container keeps its port, but a pinned port also
survives `aspire` resets and volume deletion. 8180 avoids the common 8080 clash.

**Realm changes after the first run**: Keycloak's `--import-realm` skips a realm that already
exists, so edits to the committed JSON reach a running volume only after the volume is reset. The
quickstart documents the reset. FR-025 (hand-made accounts survive restarts) depends on this same
behaviour.

**Alternatives**: An ephemeral container re-imported on every start would make the realm
always match the repo, but it breaks FR-025. A Keycloak `hostname` setting (`KC_HOSTNAME`) is
another way to fix the issuer. It was not chosen because the port is still visible to the
browser and has to be stable anyway for the redirect URIs.

## R-04: Realm content

**Decision**: a hand-written minimal realm `drozdimate-realm.json`, not a full export. Keycloak
fills every omitted setting with its default. The exact shape is in
[contracts/keycloak-realm.md](./contracts/keycloak-realm.md). Highlights:

- **Client**: `drozdimate-web`, confidential (`publicClient: false`), standard flow only, PKCE
  `S256` required.
  - Redirect URIs `http://localhost:5173/api/auth/signin-oidc` (Vite) and
    `https://localhost:7504/api/auth/signin-oidc` (server alone).
  - Post-logout redirect URIs for both origins.
- **Realm roles**: `user` and `admin`.
  - `defaultRole` (`default-roles-drozdimate`) is a composite that includes `user`, so accounts
    created by hand get `user` (FR-011, US2-6).
- **Mapper**: `oidc-usermodel-realm-role-mapper` on the client, with `claim.name: roles`,
  `multivalued: true` and `id.token.claim: true`. The ID token then carries a flat `roles` array.
- **Sign-in settings**: `loginTheme: "drozdimate"`, `registrationAllowed: false`,
  `loginWithEmailAllowed: true`, `duplicateEmailsAllowed: false`.
- **Seeded users**, each with an e-mail and a plain, non-temporary password:
  - `admin` (`user`, `admin`)
  - `user` (`user`)
  - `noaccess` (roles set explicitly to none)

**Verify**: imported users with an explicit `realmRoles` list do not get the default role. The
`noaccess` account must end up without `user`. If import adds the default role anyway, the
user is created without `realmRoles` and the default-role composite is applied through
`"defaultRoles"` handling, or the account goes through the manual check (quickstart) instead.

**Verified (Keycloak 26.8.3)**: `noaccess` imports with no roles, and an account created
afterwards gets `user` through `default-roles-drozdimate`. A realm file that lists its own realm
roles does not get Keycloak's built-in `offline_access` and `uma_authorization` before the
composites resolve, so the composite lists only `user`. Keycloak adds the built-ins to the default
role itself.

**Verified (T068)**: an account created in the admin console therefore carries `offline_access`,
`uma_authorization` and `default-roles-drozdimate` in the `roles` claim next to `user`. The server
keeps only the roles it knows (`AppRoles.Known`: `user`, `admin`), so the session and the home page
show `user` alone. The same filter drops other applications' roles that Entra may send.

Keycloak's default user profile requires an e-mail, first name and last name. An account without an
e-mail cannot finish signing in at Keycloak: it gets the "Update Account Information" form first.

**Alternatives**: client roles (`resource_access.drozdimate-web.roles`) were rejected. Realm roles
map one-to-one to Entra app roles and keep the `roles` claim flat.

## R-05: Keycloak sign-in page restyle

**Decision**: a theme `drozdimate` with type `login`, extending Keycloak's current login theme
(`parent=keycloak.v2`). Files live under `src/Drozdimate.AppHost/keycloak/themes/drozdimate/login/`:

- `theme.properties`: `parent=keycloak.v2`, plus `styles=` listing the parent's style sheets
  followed by `css/drozdimate.css`. A child's `styles` replaces the parent's list, so the parent's
  entries are copied from the image's `theme.properties`.
- `resources/css/drozdimate.css` (CSS only, no FreeMarker templates):
  - overrides PatternFly custom properties (`--pf-v5-global--...`) and a handful of selectors;
  - adds Space Grotesk via `@font-face`, bird logo as the header, 0.125rem ink borders,
    0.25rem hard ink shadows, crimson primary button, paper background, 0.1875rem focus ring.
- `resources/fonts/` holds Space Grotesk, copied from `src/frontend/src/assets/fonts` with its OFL
  licence. `resources/img/` holds the bird logo.

The same theme covers the related screens (error, session expired, log-out confirmation), because
they share the template and style sheet (FR-028).

**Token drift**: the CSS repeats token values (it cannot import the SCSS). A Vitest unit test reads
the theme CSS as raw text and asserts that every `--dz-*` value equals the frontend palette token
it mirrors. Stylelint also runs over the theme CSS, which keeps the no-`px` rule.

**Verify**: the exact parent style list and PatternFly variable prefix in the Keycloak version
the integration pins (26.x). **Verified (26.8.3)**: `keycloak.v2/login` sets
`styles=css/styles.css` and loads PatternFly 5 through `stylesCommon`; the prefix is `--pf-v5-`.
The parent also sets `darkMode=true`, which the Drozdimate theme turns off. Keycloak `start-dev` disables theme caching, so CSS edits show
after a page reload.

**Alternatives**:

- Keycloakify (React-built themes) is elaborate, and the user asked for a light restyle.
- Overriding FreeMarker templates means more to maintain on every Keycloak upgrade.

## R-06: Server authentication setup

**Decision**:

- Default scheme: cookie. Challenge scheme: OIDC. The challenge is used only by
  `/api/auth/login`, because the cookie events answer 401/403 instead of redirecting.
- OIDC handler settings:
  - `ResponseType=code`, `UsePkce=true`, `SaveTokens=false`, `MapInboundClaims=false`;
  - `GetClaimsFromUserInfoEndpoint=false`, so the ID token is the single source of claims;
  - scopes from options (default `openid profile email`);
  - `TokenValidationParameters.NameClaimType`/`RoleClaimType` from options (`name`/`roles`);
  - `CallbackPath=/api/auth/signin-oidc`, `SignedOutCallbackPath=/api/auth/signout-callback-oidc`.
- Cookie settings:
  - name `drozdimate.session`, `HttpOnly`, `SecurePolicy=Always`, `SameSite=Lax`;
  - `ExpireTimeSpan` = configured idle timeout (8 h), `SlidingExpiration=true`;
  - `OnRedirectToLogin` → 401 and `OnRedirectToAccessDenied` → 403, for every path.
- **Slim session**: `OnTokenValidated` replaces the principal with a new identity holding only
  `iss`, `sub`, `name`, `email`, each `roles` value and `drozdimate:user_id`. The identity uses the
  configured name and role claim types. This keeps the cookie small and limited to standard claims
  plus the app's own id.

**Why `SaveTokens=false`**: FR-007 says Drozdimate never stores provider tokens. The cost is no
`id_token_hint` on sign-out, so Keycloak shows its "Do you want to log out?" screen, which is
restyled too (FR-028). Entra ID shows an account picker. Logout still ends the provider session.

**Alternatives**: saving the ID token in the encrypted cookie for a silent logout was rejected,
because it contradicts FR-007 as written.

## R-07: Recording the sign-in (user record upsert)

**Decision**: `OnTokenValidated` calls `IMediator` with `RecordSignInCommand`, passing issuer
(`iss`), subject, e-mail and name read from the validated token. The command returns the user id,
which goes into the session as `drozdimate:user_id`. Business failures map to sign-in failure
reasons (R-09).

The handler, in order:

1. Load the user by issuer + subject.
2. Check that no *other* user holds the e-mail. A failure raises `UserEmailTaken`.
3. Call `User.Register(...)` or `user.RecordSignIn(...)`.
4. Save.

Concurrent first sign-ins race on insert:

- the unique index `UX_User_Issuer_Subject` rejects the second insert;
- the handler catches the SQL unique violation (2601/2627, identified by index name), clears the
  change tracker, reloads and applies `RecordSignIn`, retrying at most once;
- a violation of `UX_User_Email` maps to `UserEmailTaken`;
- `DbUpdateConcurrencyException` on two simultaneous updates also gets one retry. The later
  sign-in time wins.

**Rationale**: a single check-then-insert is not atomic. The unique indexes are the real guard
(SC-005), and the retry turns the race into an update.

**Alternatives**:

- SQL `MERGE` through raw SQL bypasses the aggregate (Principle I).
- A serializable transaction is heavier and still needs handling for deadlock victims.

## R-08: Authorization policies and anonymous endpoints

**Decision**:

| Policy | Rule | Used by |
| --- | --- | --- |
| `Policies.SignedIn` | authenticated | fallback policy (the constitution's deny-by-default); `GET /api/auth/me` explicitly |
| `Policies.AppUser` | authenticated + role `user` | the `/api` route group that every module group is mapped under, and the unknown-`/api` fallback |
| `Policies.Admin` | authenticated + role `admin` | the `/api/admin` group (nested in `/api`, so `user` is required too) |

Mapping shape in `Program.cs`:

- `var api = app.MapGroup("/api").RequireAuthorization(Policies.AppUser);`
  - modules map under it, for example `api.MapGroup("/admin").RequireAuthorization(Policies.Admin)`;
- auth endpoints map under their own group `app.MapGroup("/api/auth")`, outside `api`, so they
  can be less strict than `user`;
- `MapFallback("/api/{**path}")` gets `RequireAuthorization(Policies.AppUser)`.

A test enumerates `EndpointDataSource` and fails when any endpoint has neither authorization
metadata nor `AllowAnonymous`. That keeps the next endpoint from relying on the fallback by
accident.

Explicit `AllowAnonymous()`:

- `GET /api/auth/login`
- `POST /api/auth/logout`
- the health check endpoints
- `MapOpenApi()` (Development only)
- `MapFallbackToFile("index.html")`

The OIDC callbacks are served by the authentication middleware before routing. Static files are
served by `UseFileServer` before authorization.

**Rationale**:

- The constitution's fallback "requires an authenticated user", so the fallback is exactly
  that. FR-011 (`user` for all data) comes from the `/api` route group, so new modules get it by
  being mapped under the group, not by remembering an attribute.
- `/me` must work for an account without `user`, so the frontend can show the "no access" page.
- `logout` must work without a session: the "sign-in failed" page offers "Sign out" to someone
  who has a Keycloak session but no Drozdimate session. It also has to work for the no-access
  account.

**Spec alignment**: FR-035 now also lists sign-out and the development-only API description
document.

**Health checks**: **Verify** whether `UseAppMiddlewares()` maps `/health`. `MapAppHealthChecks`
returns `WebApplication`, not an endpoint convention builder, so `AllowAnonymous()` cannot be
chained. If the library maps them, the server maps `/health`, `/health/live` and `/health/ready`
itself with `MapHealthChecks(...).AllowAnonymous()` and opts out of the library's mapping, or
the library gains a hook (the developer owns it). The existing `SmokeTests` (anonymous health
probe) catch a regression either way.

**Verified (0.12.1)**: `UseAppMiddlewares()` maps them, inside an internal
`MapGroup(string.Empty).WithRequestTimeout("HealthChecks")`. So `Program.cs` no longer calls
`UseAppMiddlewares()`. `Hosting/AppPipelineExtensions.cs` repeats its other steps
(`RequestResponseLoggingMiddleware`, `UseExceptionHandler()`, `UseHttpLogging()` in
Development/Testing) and maps the three health endpoints in an `AllowAnonymous()` group with the same
timeout policy.

**Superseded (after C3)**: MartinDrozdik.DDD.Web's `MapAppHealthChecks()` now returns its group, and
`UseAppMiddlewares()` makes it anonymous unless `WebApplicationOptions.AnonymousHealthChecks` is off.
`Program.cs` calls `app.MapAppHealthChecks().AllowAnonymous()` and the copy in `AppPipelineExtensions` is
gone. `UseAppMiddlewares()` is still not used, because `UseStatusCodePages` for `/api` has to sit between
its logging middleware and its exception handler.

**Superseded (MartinDrozdik.DDD 0.15.0)**: `UseStatusCodePages` for `/api` only has to wrap the exception
handler, not sit inside the logging middleware. `Program.cs` registers it just before `UseAppMiddlewares()`,
which maps the anonymous health checks. `Hosting/AppPipelineExtensions.cs` is gone.

**Unknown `/api` addresses**: `MapFallback("/api/{**path}")` requires `Policies.AppUser`.
Anonymous callers get 401, accounts without `user` get 403 and everyone else gets 404. `ApiRoutingTests` change to an
authenticated user, and a new anonymous → 401 case is added.

## R-09: Sign-in failures and the "sign-in failed" page

**Decision**: every failure ends with a redirect to the SPA route `/sign-in-failed?reason=<code>`.
The page never starts a new sign-in by itself.

| Reason code | Raised by |
| --- | --- |
| `cancelled` | `OnRemoteFailure` with OIDC `error=access_denied` |
| `provider-error` | `OnRemoteFailure` for any other error, including correlation/nonce failures |
| `provider-unreachable` | `/api/auth/login` when the challenge throws while fetching provider metadata (`InvalidOperationException`/`HttpRequestException`) |
| `email-missing` | `RecordSignInCommand` error `UserEmailInvalid` |
| `email-taken` | `RecordSignInCommand` error `UserEmailTaken` |

Each failure is logged at Warning with the reason, the issuer and the subject. E-mail addresses
are not logged.

"Try again" goes to `/api/auth/login?returnUrl=/`. "Sign out" calls the logout endpoint (R-10).

## R-10: Sign-out

**Decision**: `POST /api/auth/logout` (anonymous, requires `X-CSRF: 1`) signs out the cookie and
starts an OIDC sign-out.

- `OnRedirectToIdentityProviderForSignOut` sets `client_id`, a standard RP-initiated logout
  parameter that lets the provider accept `post_logout_redirect_uri` without `id_token_hint`.
- The event captures `ProtocolMessage.CreateLogoutRequestUrl()` and calls `HandleResponse()`. The
  endpoint then returns `200 { "signOutUrl": "<provider end-session URL>" }` and the frontend
  navigates there.
- If provider metadata cannot be loaded, the cookie is still cleared and `signOutUrl` is `/`.

**Rationale**: a `fetch` cannot follow a cross-origin redirect usefully, and a plain HTML form
cannot send the `X-CSRF` header. Returning the URL keeps CSRF protection and standard OIDC, and it
follows the constitution's rule that `/api` requests never redirect.

Because the handler skips its own `state`, the provider's return to `signout-callback-oidc` lands
on `SignedOutRedirectUri = "/"`. The shell then finds no session and starts sign-in. US1-5 needs
exactly this outcome.

## R-11: CSRF protection

**Decision**: a small middleware after `UseAuthentication()`:

- applies to `/api/*` requests with method POST, PUT, PATCH or DELETE;
- without the header `X-CSRF: 1`, answers 400 problem details with error code
  `CsrfHeaderMissing`.

It sits after authentication because the OIDC `form_post` callback (a cross-site POST without the
header) is consumed by the authentication middleware first.

**Rationale**: a custom header cannot be sent cross-site without a CORS preflight, and the server
allows no CORS. Combined with `SameSite=Lax`, this blocks forged state-changing requests (FR-008).

**Alternatives**: the ASP.NET antiforgery token needs a token round-trip and suits forms, not a
JSON API. The constitution chose the header.

## R-12: One origin in development (Vite proxy)

**Decision**: restore the Vite dev proxy that commit `dd94468` removed, with different settings:

```ts
server: {
  port: Number(process.env.PORT ?? 5173), strictPort: true,
  proxy: { '/api': { target: process.env.SERVER_HTTPS ?? process.env.SERVER_HTTP,
                     changeOrigin: false, secure: false, xfwd: true } },
}
```

- `changeOrigin: false` keeps `Host: localhost:5173`.
- `xfwd` adds `X-Forwarded-Proto/For`, which `IsBehindProxy()` applies, so the server builds
  `redirect_uri = http://localhost:5173/api/auth/signin-oidc` and cookies belong to the Vite origin.
- The AppHost pins the Vite endpoint to port 5173 **without Aspire's proxy**
  (`WithEndpoint("http", e => { e.Port = 5173; e.IsProxied = false; })`), because the realm's
  redirect URIs are exact.
  - Aspire then passes `PORT=5173` and Vite binds it directly. With the default proxied endpoint,
    Aspire's proxy would hold 5173 and Vite would get a random port, which clashes with
    `strictPort`.
  - Outside Aspire, Vite falls back to 5173.

The removed version used `changeOrigin: true`. That would make the server see its own host, put
its own address in the redirect URI and set the cookie for the wrong origin.

**Developer note**: the proxy was removed on purpose earlier. It returns because the constitution
requires it for the BFF (Frontend API layer: "The Vite dev proxy forwards `/api` with the browser's
host headers").

**Secure cookies on `http://localhost`**: Chrome, Edge and Firefox treat `localhost` as a secure
context and accept `Secure` cookies over HTTP. Safari does not, so local development uses one of
the first three (quickstart).

## R-13: Errors on the server

**Facts (MartinDrozdik.DDD.Web 0.12.1)**: `GlobalExceptionHandler` returns 500 problem details
with the exception message hidden outside Development (`GetSafeExceptionDetail`) and a trace
identifier in the extensions (`GetExtensionData`). Tests run in `Testing`, so details are hidden.

**Decision**:

- **Reference code**: the trace identifier the library already writes into the 500 response.
  **Verify** whether it is `Activity.Current.TraceId` or `HttpContext.TraceIdentifier`.
  **Verified (0.12.1)**: `traceId` is `Activity.Current?.TraceId`. `GlobalExceptionHandler` and
  `RequestResponseLoggingMiddleware` already log `TraceId: <id>` with the exception. T078 checks
  whether that is enough, in which case the `UnexpectedExceptionLogger` below is dropped.
  **Verified (T078)**: the 500 body's `traceId` is the W3C id `00-<trace id>-<span id>-<flags>`,
  and the library logs the 32-hex trace id inside it at Error level. That is enough, so
  `UnexpectedExceptionLogger` is dropped. The frontend shows the 32-hex trace id as the reference
  code (`toApiError`), which matches the log and the Aspire dashboard.
  - An `UnexpectedExceptionLogger` (`IExceptionHandler` that logs and returns `false`) is
    registered before `AddAppServices`. It logs `Unhandled exception, reference {ReferenceCode}`
    with the same identifier, so the code is guaranteed to appear in the log (FR-032, FR-039).
  - It does not handle anything; the library's handlers still produce the response.
- **503**: `DatabaseUnavailableExceptionHandler`, also registered before `AddAppServices`, handles:
  - `SqlException` with connection-level error numbers (for example -2, 2, 53, 4060, 18456);
  - an `InvalidOperationException` wrapping one;
  - `RetryLimitExceededException`.

  **Verified (T079)**: a refused TCP connection with `Connect Timeout=1` surfaces as `SqlException`
  number 258 (wait timeout while connecting), so 258 and 40 are on the list too.

  It answers 503 problem details (`ServiceUnavailable`) with `Retry-After: 5`. Exception handlers
  run in registration order, so both must come before the library's catch-all.

  **Superseded (after C3)**: MartinDrozdik.DDD.Web now ships `DatabaseUnavailableExceptionHandler`
  in `AddAppErrorHandling()`. It walks the inner-exception chain, handles `RetryLimitExceededException`
  itself, and asks registered `IDatabaseUnavailableDetector`s about everything else. Drozdimate's own
  handler is gone. `src/Drozdimate.Infrastructure/Databases/SqlServerUnavailableDetector.cs` keeps the
  error numbers above (including 258 and 40) and Program.cs registers it with
  `AddDatabaseUnavailableDetector`. The 503 title and detail are now the library's.
- **Development**: 500 responses still carry exception details in Development, because that is
  how the library works. The developer approved this on 2026-12-20, and spec FR-032 now limits
  the response rule to environments other than Development. The frontend never renders `detail`
  for 500, so the page shows no technical text in any environment.
- **Reference code format**: the full trace id (32 hex characters), shown as is. It matches logs
  and traces exactly and can be searched in the Aspire dashboard. Approved 2026-12-20.

## R-14: OpenAPI and generated client types

**Decision**: `Microsoft.Extensions.ApiDescription.Server` writes the OpenAPI document at build
time to `src/Drozdimate.Server/openapi/Drozdimate.Server.json` (committed, so the frontend build
does not need a .NET build). The npm script `generate:api` runs `openapi-typescript` on that file
into `src/lib/api/schema.d.ts`.

**Rationale**: type generation must not require a running, signed-in server. Pinned ports would
otherwise be needed for the server too.

**Alternatives**: fetching `/openapi/v1.json` from a running server is fragile (Aspire port, auth).

## R-15: Frontend routing, guards and error rendering

**Decision**:

- **Route tree** (code-based, `src/app/router`):
  - root: `QueryClient` in context, `defaultNotFoundComponent`, `defaultErrorComponent`;
  - `/sign-in-failed`: public;
  - a pathless `_authenticated` layout route whose `beforeLoad` calls
    `queryClient.ensureQueryData(currentUserQuery)`. The layout has two children: `/` (Home) and
    `/admin` (Admin, whose `beforeLoad` requires `admin`).
- **401 handling**: centralised in `lib/api/client.ts` middleware, which navigates the whole page
  to `/api/auth/login?returnUrl=<location.pathname + search>`. A module flag ensures it fires once
  per page load (no loops).
- **No `user` role**: the layout renders the "no access" page instead of its outlet.
- **403**: an `ApiError` with status 403, or a `ForbiddenError` thrown by a role guard, renders
  the "no permission" page through the error component.
- **Server errors**: an `ApiError` with status 503, a network failure or 502/504 from the proxy
  renders "service unavailable". Other errors render "something went wrong" with the reference
  code from problem details (`traceId`), when present.
- **Unknown addresses**: they render "page not found". An anonymous visitor at an unknown
  address is sent to sign-in first, because the not-found component reads `useCurrentUser`, and
  the 401 path applies.
- **Section-level containment** (FR-033): TanStack Router's `CatchBoundary` wraps page sections.
  It is a function-component API, so no class component is needed.

**Rationale**: route `beforeLoad` plus one `currentUser` query is the constitution's pattern.
Rendering the "no access" page in place keeps the URL, so the person can sign out and back in
without losing it.

## R-16: Test strategy

**Decision**:

- **`Drozdimate.Domain.Tests`** (new): covers `User`, `ExternalIdentity`, `EmailAddress` and
  `DisplayName`, per FR-036.
- **`Drozdimate.Server.Tests`**:
  - `ServerAppBuilder` adds dummy OIDC options (authority `https://idp.test/realms/test`,
    client id, secret) so options validation passes.
  - `RecordSignInCommand` integration tests go through `IMediator` against the Tests database,
    including the concurrent case with two parallel scopes (FR-037).
  - The `OnTokenValidated` mapper is tested with hand-built `ClaimsPrincipal`s; no network.
  - Access-rule tests (FR-038) use `EndpointSmokeTester` theories for anonymous (401), signed-in
    without `user` (403) and `user` without `admin` (403). Explicit tests cover the anonymous
    allowlist, CSRF, return URLs, logout and `/me`.
  - `/api/auth/login` is tested with a stub `OpenIdConnectConfiguration`, set in
    `PostConfigure<OpenIdConnectOptions>`, so the challenge builds a redirect without contacting
    a provider.
  - Error tests (FR-039): a test-only endpoint throws, and a connection string pointing to a
    closed port (`Connect Timeout=1`) produces a 503.
  - `KeycloakRealmTests` read the committed realm JSON and theme files (FR-042).
  - `SqlDbContextIntegrationTests<AppDomainContext>` is added, now that the context has an entity.
- **Frontend**: Vitest with RTL and MSW (FR-040). Storybook stories for new components (FR-041).
  A theme token drift test (R-05).

**Verify**: how `WithUserAndRoles` builds its identity (role claim type and authentication
scheme). Policies use `RequireRole`, which checks `IsInRole` on the identity's own role claim
type, so tests and real sessions agree as long as the test identity is authenticated. `/me`
tests use `WithClaimsPrincipal` with an identity typed like the real session (R-06).
**Verified (0.12.1)**: `WithUserAndRoles` builds `ClaimsIdentity(claims, "Test")` with
`ClaimTypes.NameIdentifier`, `ClaimTypes.Name` and `ClaimTypes.Role` claims. The identity is
authenticated and its role type is `ClaimTypes.Role`, so `RequireRole` works. It carries no
`drozdimate:user_id`, so `/me` tests use `ServerAppBuilder.WithSession(...)`.

## R-17: Microsoft Entra ID (documented, not tested)

**Decision**: document in `docs/authentication.md`:

- **App registration**: web platform with the redirect URI `https://<host>/api/auth/signin-oidc`
  and the front-channel logout URL. Create a client secret and store it in user secrets or an
  environment variable (FR-026).
- **App roles** `user` and `admin`, with values identical to the Keycloak roles, assigned to users
  or groups. Entra ID emits them in the `roles` claim of the ID token.
- **Optional claim** `email` on the ID token. Accounts without a mailbox need one, or sign-in is
  refused with `email-missing`.
- **Configuration**:
  - `App:Authentication:Oidc:Authority = https://login.microsoftonline.com/<tenant-id>/v2.0`;
  - `ClientId` and `ClientSecret`;
  - nothing else changes (SC-007).

Entra's `sub` is pairwise per application, which is fine: the key is issuer + subject for this
app.

## R-18: Current user (`/api/auth/me`)

**Decision**:

- The endpoint dispatches `GetCurrentUserQuery(Guid Id, IReadOnlyList<string> Roles)`:
  - the id comes from the session's `drozdimate:user_id` claim;
  - the roles come from the session's `roles` claims, because roles live in the identity
    provider and are not stored (FR-009).
- The query reads the `users.User` row with `AsNoTracking()` by primary key and returns
  `CurrentUserModel` with e-mail and display name from the row.
- A missing row (deleted while the session lives) throws `BusinessNotFoundException` → 404. The
  frontend treats a 404 from `/me` like a 401 and starts sign-in, which recreates the row.

**Rationale**: the constitution says endpoints call `IMediator` and nothing else, and every read
is a query. The cost is one primary-key read per page load. The row and the session agree anyway,
because the row is written at the same sign-in that issues the cookie.

**Alternatives**: echoing claims without a query was the first draft. It was dropped after
`/speckit-analyze`, because it broke Principle II for no measurable gain.

