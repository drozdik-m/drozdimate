# Implementation Plan: Sign-In, Roles and Error Pages

**Branch**: `002-oidc-auth-error-pages` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-oidc-auth-error-pages/spec.md`

## Summary

Put the whole application behind OpenID Connect sign-in, with Keycloak running locally under
Aspire, and add role-based access, a user table and friendly error pages.

- **Server (BFF)**:
  - cookie session with OIDC authorization code + PKCE; no tokens in the browser;
  - endpoints `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`;
  - deny-by-default fallback policy (signed in), an `/api` route group requiring the `user` role,
    and an `admin` policy;
  - CSRF header check; 401/403 instead of redirects; 503 when the database is down.
- **Sign-in completion**:
  - the OIDC `OnTokenValidated` event runs `RecordSignInCommand`, which creates or updates the
    `users.User` row keyed on issuer + subject;
  - e-mail is required and unique; failures go to a "sign-in failed" page with a reason.
- **Local Keycloak**:
  - Aspire Keycloak hosting integration on a pinned port, with a persistent data volume;
  - a committed minimal realm: client, `user`/`admin` roles, `user` as default role, flat `roles`
    mapper, three seeded dev accounts;
  - a CSS-only Neo-Brutalist login theme built on Keycloak's `keycloak.v2`.
- **Frontend**:
  - adds TanStack Router, TanStack Query and the generated `openapi-fetch` client;
  - route guards, central 401 handling, the hello page, an admin placeholder, six error pages and
    section-level error containment;
  - new layout components reviewed in Storybook before pages use them.
- **Plain-language OIDC explainer**: [quickstart §1](./quickstart.md#1-how-sign-in-works-in-plain-words),
  later copied to `docs/authentication.md` with the Entra ID steps.

## Technical Context

**Language/Version**: C# on .NET 11 (`net11.0`, `src/Directory.Build.props`). TypeScript ~5.9
strict, React 19.2.

**Primary Dependencies**:

- Server:
  - ASP.NET Core 11 with `Microsoft.AspNetCore.Authentication.OpenIdConnect` 11.0.1 and
    `Microsoft.Extensions.ApiDescription.Server` 11.0.1;
  - MartinDrozdik.DDD / .Web / .Options / .Testing 0.12.1;
  - EF Core 11 on SQL Server.
- AppHost: Aspire 17.0.2 and `Aspire.Hosting.Keycloak` 17.0.2-preview.
- Frontend:
  - `@tanstack/react-router` 1.171, `@tanstack/react-query` 5.108;
  - `openapi-fetch` 0.17 and `openapi-typescript` 7.13;
  - `msw` 3.0 (tests).

  Versions and reasons are in [research R-01](./research.md#r-01-package-versions).

**Storage**: SQL Server via the SSDT project `db/DrozdimateDb`. New schema `users` and table
`users.User` ([data-model.md](./data-model.md)). Keycloak keeps its own data in a Docker volume.

**Testing**:

- xUnit v3 + MartinDrozdik.DDD.Testing:
  - new `Drozdimate.Domain.Tests`;
  - `Drozdimate.Server.Tests` against the Tests database, with simulated users and no real
    identity provider.
- Frontend:
  - Vitest `unit` project (jsdom, RTL, MSW);
  - Vitest `storybook` project (browser mode, a11y).
- Manual check for real sign-in, theme and persistence ([quickstart §5](./quickstart.md#5-manual-check-fr-043)).

**Target Platform**: Server on Kestrel (local, VPS behind a reverse proxy). Evergreen browsers;
local development needs Chrome, Edge or Firefox (Secure cookies on `http://localhost`).

**Project Type**: Web application (ASP.NET Core BFF + React SPA) orchestrated by Aspire.

**Performance Goals**:

- Sign-in round trip is dominated by the provider; the server adds one indexed upsert.
- `/api/auth/me` runs `GetCurrentUserQuery`: one primary-key read per page load.
- No measurable cost on other requests beyond cookie decryption.

**Constraints**:

- Tokens never reach page scripts and are not stored (FR-007).
- No provider-specific code (FR-021).
- Agents never publish the database (Principle III).
- No `px` in any style, including the Keycloak theme CSS.
- WCAG 2.2 AA.
- Pinned local ports: 8180 (Keycloak) and 5173 (Vite), because the issuer and redirect URIs must
  be stable ([R-03](./research.md#r-03-keycloak-in-the-apphost), [R-12](./research.md#r-12-one-origin-in-development-vite-proxy)).

**Scale/Scope**:

- 1 aggregate (3 value objects), 1 table, 1 command + 2 queries.
- 4 HTTP endpoints plus 2 OIDC callbacks.
- 1 realm and 1 login theme.
- 5 new UI/layout components, 8 pages (2 feature, 6 error states), about 25 stories.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Constitution item | Status | Evidence |
| --- | --- | --- |
| Business rules in domain; aggregates always valid (I) | Pass | `User` with private ctor, `Register` / `RecordSignIn`; `ExternalIdentity`, `EmailAddress`, `DisplayName` value objects; clock passed in ([data-model](./data-model.md#domain)) |
| Every write a command, every read a query; separate API contracts (II) | Pass | `RecordSignInCommand`, `GetCurrentUserQuery`, `GetAdminSummaryQuery`; contracts in Business.Api. `login` and `logout` start the challenge and sign-out that the constitution's auth section defines for them; they carry no business use case to dispatch |
| Schema in SQL project + user publish checkpoint (III) | Pass | `db/DrozdimateDb/users/User.sql`, `Security/Schemas.sql`; checkpoint C1 below asks with the exact wording; no EF migrations |
| Unit tests for domain; integration tests per endpoint with success/edge/failure/auth (IV) | Pass | [research R-16](./research.md#r-16-test-strategy), test matrix in [contracts/http-api.md](./contracts/http-api.md#test-matrix-fr-038-fr-039), FR-036 to FR-044 |
| Named policy or explicit `AllowAnonymous()` on every endpoint; no provider-specific auth code; roles in realm import and documented for Entra ID | Pass | Fallback policy = signed in (as the constitution states). The `/api` route group requires `Policies.AppUser`, `/api/admin` adds `Policies.Admin`, auth endpoints carry `Policies.SignedIn` or `AllowAnonymous()`; a test fails on any endpoint without authorization metadata. Anonymous list in [R-08](./research.md#r-08-authorization-policies-and-anonymous-endpoints) matches spec FR-035; [R-17](./research.md#r-17-microsoft-entra-id-documented-not-tested) |
| Auth section: OIDC code + PKCE BFF, cookie default scheme, callbacks under `/api/auth`, 401/403 never redirects, `login`/`logout`/`me`, cookie flags, `X-CSRF`, forwarded headers, secrets out of the repo | Pass | [R-06](./research.md#r-06-server-authentication-setup), [R-10](./research.md#r-10-sign-out), [R-11](./research.md#r-11-csrf-protection), [R-12](./research.md#r-12-one-origin-in-development-vite-proxy). `logout` returns `200 { signOutUrl }`, because `/api` never redirects and the `X-CSRF` header must be sent with `fetch` |
| Identity = `iss` + `sub`; e-mail/name are profile data, never keys | Pass | Unique key `UX_User_Issuer_Subject`; e-mail unique for lookup, never used for matching (FR-016) |
| Local Keycloak via Aspire hosting integration, realm under `src/Drozdimate.AppHost/keycloak/`, endpoint passed by reference | Pass | [contracts/keycloak-realm.md](./contracts/keycloak-realm.md) |
| UI components listed, Storybook, review checkpoint before pages (V) | Pass | [contracts/frontend.md](./contracts/frontend.md#components-principle-v-review-in-storybook-before-pages-use-them); checkpoint C2 |
| Relative units only, no `px` (Design system) | Pass | Theme CSS in rem and checked by Stylelint; new component SCSS uses tokens and mixins |
| Generated API types, TanStack Query, no `any`, no business rules in components (VI) | Pass | `openapi-typescript` from the build-time OpenAPI file ([R-14](./research.md#r-14-openapi-and-generated-client-types)); `useCurrentUser`; role checks only hide links |
| Frontend structure, Error Boundaries route and app level, explicit loading/error states | Pass | `src/app`, `src/features/{auth,home,admin,errors}`; root `errorComponent` plus `SectionBoundary` ([R-15](./research.md#r-15-frontend-routing-guards-and-error-rendering)) |
| Open decisions asked, not assumed (VII) | Pass | Spec clarifications (4, answered). Plan-level choices listed under "Decisions for the developer" below |
| English, objective comments (VIII) | Pass | All artifacts English; `/stop-slop` applied to docs |

**Gate result**: pass. Post-design re-check (after `/speckit-analyze`, 2026-12-20): pass, with no
deviations. Every endpoint, `login` included, has a name and OpenAPI metadata.

## Decisions for the developer

These follow from the constitution or the spec and are planned as stated. Say so before
`/speckit-tasks` to change any of them.

1. **Vite proxy returns** (commit `dd94468` removed it). The setting is now `changeOrigin: false`
   with `xfwd`, so OIDC callbacks and the cookie use the Vite origin. The constitution requires
   it for the BFF ([R-12](./research.md#r-12-one-origin-in-development-vite-proxy)).
2. **Pinned ports** 8180 (Keycloak) and 5173 (Vite). A changing Keycloak port would change the
   issuer and orphan every user record
   ([R-03](./research.md#r-03-keycloak-in-the-apphost)).
3. **FR-035 extended**: sign-out (it must work from the "sign-in failed" page without a session)
   and the development-only OpenAPI document are reachable without sign-in. Spec updated.
4. **Sign-out shows Keycloak's confirmation screen**, because no ID token is kept for
   `id_token_hint` (FR-007). The screen carries the restyle.

## Project Structure

### Documentation (this feature)

```text
specs/002-oidc-auth-error-pages/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R-01 to R-18
├── data-model.md        # Phase 1: User aggregate, table, contracts, session claims
├── quickstart.md        # Phase 1: OIDC explainer, validation scenarios, manual check
├── contracts/
│   ├── http-api.md      # endpoints, statuses, test matrix
│   ├── keycloak-realm.md# realm, theme, orchestration, automated checks
│   ├── configuration.md # options and Entra ID mapping
│   └── frontend.md      # routes, pages, components, API layer, test obligations
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
db/DrozdimateDb/
├── Security/Schemas.sql                     # + CREATE SCHEMA [users]
└── users/User.sql                           # new table, UX_User_Issuer_Subject, UX_User_Email

src/
├── Drozdimate.AppHost/
│   ├── AppHost.cs                           # + Keycloak, server auth env vars, Vite port 5173
│   ├── Drozdimate.AppHost.csproj            # + Aspire.Hosting.Keycloak
│   └── keycloak/
│       ├── README.md
│       ├── realms/drozdimate-realm.json
│       └── themes/drozdimate/login/         # theme.properties, resources/{css,fonts,img}
├── Drozdimate.Domain/Users/
│   ├── User.cs
│   ├── ExternalIdentity.cs
│   ├── EmailAddress.cs
│   └── DisplayName.cs
├── Drozdimate.Domain.Tests/                 # NEW project (added to Drozdimate.slnx)
│   └── Users/{UserTests,ExternalIdentityTests,EmailAddressTests,DisplayNameTests}.cs
├── Drozdimate.Infrastructure/
│   ├── AppDomainContext.cs                  # + DbSet<User> Users
│   ├── Configurations/Users/UserConfiguration.cs
│   ├── Conversions/Users/{EmailAddressConversion,DisplayNameConversion}.cs
│   └── Databases/SqlUniqueViolation.cs
├── Drozdimate.Business.Api/Users/
│   ├── UserLimits.cs
│   ├── RecordSignInRequest.cs               # + validator
│   ├── CurrentUserModel.cs
│   └── AdminSummaryModel.cs
├── Drozdimate.Business/
│   ├── ServiceExtensions.cs                 # + register command and query
│   └── Users/{RecordSignInCommand,GetCurrentUserQuery,GetAdminSummaryQuery}.cs
├── Drozdimate.Server/
│   ├── Program.cs                           # + auth, policies, CSRF, handlers, anonymous opt-outs
│   ├── Drozdimate.Server.csproj             # + OIDC, ApiDescription.Server, UserSecretsId
│   ├── openapi/Drozdimate.Server.json       # build-time OpenAPI document (committed)
│   ├── Authentication/
│   │   ├── AuthenticationServiceExtensions.cs  # cookie + OIDC + policies wiring
│   │   ├── OidcOptions.cs, SessionOptions.cs
│   │   ├── Policies.cs
│   │   ├── SessionClaims.cs                 # claim names, slim principal builder
│   │   ├── SignInCompletion.cs              # OnTokenValidated / OnRemoteFailure → command, reasons
│   │   ├── SignInFailureReason.cs
│   │   ├── ReturnUrl.cs                     # local-only check
│   │   ├── CsrfHeaderMiddleware.cs
│   │   ├── ApiControllerBase.cs             # [ApiController] + AppUser policy for module controllers
│   │   └── AuthController.cs                # login, logout, me
│   ├── Admin/AdminController.cs             # GET /api/admin/summary
│   └── Errors/
│       ├── UnexpectedExceptionLogger.cs     # logs reference code, does not handle (dropped, research R-13)
│       └── DatabaseUnavailableExceptionHandler.cs  # 503 (replaced by the library's handler + Infrastructure/Databases/SqlServerUnavailableDetector.cs)
├── Drozdimate.Server.Tests/
│   ├── ServerAppBuilder.cs                  # + dummy OIDC options, helpers for session principals
│   ├── Authentication/{AuthEndpointsTests,AccessRulesTests,CsrfTests,ReturnUrlTests,SignInCompletionTests}.cs
│   ├── Users/RecordSignInCommandTests.cs
│   ├── Admin/AdminEndpointsTests.cs
│   ├── Errors/{ProgramErrorHandlingTests,ReferenceCodeTests,ServiceUnavailableTests}.cs
│   ├── Routing/ApiRoutingTests.cs           # updated: authenticated 404, anonymous 401
│   ├── Contexts/AppDomainContextTests.cs    # SqlDbContextIntegrationTests
│   ├── Keycloak/KeycloakRealmTests.cs
│   └── Smoke/…                              # unchanged; health must stay anonymous
└── frontend/
    ├── vite.config.ts                       # + server.port 5173, /api proxy
    ├── package.json                         # + deps, generate:api script; lint:css covers theme CSS
    └── src/
        ├── main.tsx                         # RouterProvider + QueryClientProvider
        ├── app/
        │   ├── providers.tsx
        │   ├── queryClient.ts
        │   └── router/{routes.tsx,router.ts,errorComponent.tsx}
        ├── lib/api/{client.ts,errors.ts,signIn.ts,schema.d.ts}
        ├── components/
        │   ├── layout/{ErrorPageLayout,AppShell}/   # + stories
        │   └── ui/{InlineError,LoadingState,SectionBoundary}/  # + stories
        ├── features/
        │   ├── auth/      # api (currentUserQuery, useCurrentUser, useSignOut), guards, pages (NoAccess, SignInFailed), index.ts
        │   ├── home/      # pages/HomePage
        │   ├── admin/     # api/useAdminSummary, pages/AdminPage
        │   └── errors/    # pages (NotFound, Forbidden, ServerError, ServiceUnavailable), index.ts
        ├── test/{setup.ts,msw.ts,renderWithRouter.tsx}
        └── keycloakTheme.test.ts            # theme token drift check (R-05)
```

The placeholder `App.tsx` and `App.module.scss` are removed; `HomePage` replaces them.

**Structure Decision**: the existing layout is kept. Server code follows the constitution's
project table and its module → aggregate folders (`Users`). `Drozdimate.Domain.Tests` is created
now, because the constitution lists it and this is the first domain code. The frontend gets the
constitution's `app/` and `features/` folders for the first time. The Keycloak realm and theme
live under the AppHost, as the constitution requires.

## Implementation order and checkpoints

1. **Database**: add `users` schema and `users/User.sql` to `db/DrozdimateDb`.
   **Checkpoint C1**: ask with `AskUserQuestion`: *"Could you please publish the Local + Tests
   database?"* ("I did it" / "Not now"). With "Not now", continue with domain and Keycloak work,
   skip database-dependent tests, and say so in every summary.
2. **Domain** with unit tests (new `Drozdimate.Domain.Tests`).
3. **Infrastructure** mapping, **Business.Api** contracts, **Business** command and query, with
   integration tests for `RecordSignInCommand`, including the concurrency case.
4. **Keycloak**: AppHost wiring, realm JSON, theme CSS, `KeycloakRealmTests`.
5. **Server auth**: options, cookie + OIDC, policies, sign-in completion, CSRF, endpoints, error
   handlers, anonymous opt-outs, health mapping (R-08 verify), with integration tests.
6. **OpenAPI file and generated types**: `npm run generate:api`.
7. **Frontend plumbing**: dependencies, Vite proxy, API client, query client, router skeleton.
8. **Components** (`ErrorPageLayout`, `AppShell`, `InlineError`, `LoadingState`,
   `SectionBoundary`) with stories.
   **Checkpoint C2**: ask the developer to review them in Storybook (`AskUserQuestion`) and wait.
9. **Pages, guards and frontend tests**: error pages, `NoAccessPage`, `SignInFailedPage`,
   `HomePage`, `AdminPage`.
10. **Docs**: `docs/authentication.md` (explainer, local accounts, seeded users, Entra ID steps),
    `keycloak/README.md`, README_DEV link.
11. **Gates**:
    - `dotnet build` with no new warnings, `dotnet test`;
    - `npm run lint`, `npm run build`, `npm run test`;
    - the manual check in quickstart §5 (**Checkpoint C3**: the developer runs the real sign-in).

## Complexity Tracking

No deviations. The four candidates from the first draft were resolved on 2026-12-20 after
`/speckit-analyze`:

- `/api/auth/me` now dispatches `GetCurrentUserQuery`.
- `login` and `logout` follow the constitution's auth section, which defines them as the challenge
  and sign-out endpoints.
- `logout` answering `200 { signOutUrl }` follows "`/api/*` requests never redirect".
- The fallback policy is "signed in" as written. The `user` gate comes from the `/api` route group.
- `Aspire.Hosting.Keycloak` being a preview package breaks no rule; the constitution names that
  integration.
