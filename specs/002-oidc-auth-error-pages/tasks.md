---

description: "Task list for the Sign-In, Roles and Error Pages feature"
---

# Tasks: Sign-In, Roles and Error Pages

**Input**: Design documents from `specs/002-oidc-auth-error-pages/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/http-api.md](./contracts/http-api.md),
[contracts/keycloak-realm.md](./contracts/keycloak-realm.md),
[contracts/configuration.md](./contracts/configuration.md),
[contracts/frontend.md](./contracts/frontend.md), [quickstart.md](./quickstart.md)

**Tests**: Included. The spec requires them (FR-036 to FR-044, SC-010) and so does constitution IV.
Within a story, a test task comes before the implementation it covers. Each test should fail first,
then pass once that implementation is in.

**Organization**: Tasks are grouped by user story, but the stories are layered, not independent:

- Sign-in (US1) cannot issue a session without the user record, because the session carries
  the record's id. The user-record data layer is therefore Foundational, and US3 adds the
  e-mail failure behaviour on top.
- The error-page layout and app shell are used by US1, US2 and US4. They are built and reviewed in
  Foundational (constitution V: components before features).
- US5 (local Keycloak) is needed for the manual sign-in checks of every story, so it comes first
  among the P1 stories.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to (US1 to US6)

## Path Conventions

Paths are written in full from the repository root. Run `dotnet` commands from `src/` and npm
commands from `src/frontend/`.

Rules that apply to every task (not repeated per task):

- **C# conventions** (constitution, Engineering Standards):
  - explicit access modifiers, file-scoped namespaces;
  - `Async` suffix and a required `CancellationToken cancellationToken`;
  - one attribute per line, XML docs on public members, `_` private fields;
  - no `null!`, `is null` / `is not null`.
- **Tests**:
  - snake_case names, `// Arrange` / `// Act` / `// Assert`;
  - `await using var app = ...Build();`;
  - unique test data or cleanup of created rows;
  - no test contacts a real identity provider (FR-043).
- **Frontend**:
  - no `any`; no `px` in any style file, including the Keycloak theme CSS;
  - component styles use semantic tokens and mixins only;
  - query elements by role and label.
- **Comments and docs**: English, written per `/stop-slop` (constitution VIII).
- **Database**: the agent never publishes it (constitution III). Tasks that need the published
  schema say so.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Packages, projects and tool configuration (plan steps 1, 6, 7)

- [X] T001 Add `Aspire.Hosting.Keycloak` `17.0.2-preview.1.26615.6` to `src/Drozdimate.AppHost/Drozdimate.AppHost.csproj` (research R-01)
- [X] T002 Add `Microsoft.AspNetCore.Authentication.OpenIdConnect` `11.0.1` and `Microsoft.Extensions.ApiDescription.Server` `11.0.1` to `src/Drozdimate.Server/Drozdimate.Server.csproj`. Add a `<UserSecretsId>` (new GUID) and the build-time OpenAPI properties `OpenApiDocumentsDirectory=$(MSBuildProjectDirectory)/openapi` and `OpenApiGenerateDocuments=true` (research R-14)
- [X] T003 Create the test project `src/Drozdimate.Domain.Tests/Drozdimate.Domain.Tests.csproj`: references `xunit.v3` 4.0.3, `MartinDrozdik.DDD.Testing` 0.12.1, a project reference to `src/Drozdimate.Domain/Drozdimate.Domain.csproj`, and a global `using Xunit`. Copy `src/Drozdimate.Server.Tests/.editorconfig` into the project folder and add the project to `src/Drozdimate.slnx`
- [X] T004 [P] Install frontend packages in `src/frontend/package.json` (research R-01):
  - dependencies `@tanstack/react-router@^1.171.0`, `@tanstack/react-query@^5.108.9`, `openapi-fetch@^0.17.0`;
  - devDependencies `openapi-typescript@^7.13.0`, `msw@^3.0.12`.

  Run `npm install` without `--legacy-peer-deps`; stop and report if a peer conflict appears
- [X] T005 Add npm scripts in `src/frontend/package.json`:
  - `generate:api`: `openapi-typescript ../Drozdimate.Server/openapi/Drozdimate.Server.json -o src/lib/api/schema.d.ts`;
  - extend `lint:css` to `stylelint "src/**/*.scss" "../Drozdimate.AppHost/keycloak/themes/**/*.css" --allow-empty-input`.

  Make sure `src/frontend/stylelint.config.mjs` applies `unit-disallowed-list: ['px']` to `.css` files too
- [X] T006 [P] Restore the dev proxy in `src/frontend/vite.config.ts` (research R-12):
  - `server.port: Number(process.env.PORT ?? 5173)`, `server.strictPort: true` (Aspire passes `PORT=5173` for the unproxied endpoint set in T048);
  - `server.proxy['/api']` with `target: process.env.SERVER_HTTPS ?? process.env.SERVER_HTTP`, `changeOrigin: false`, `secure: false`, `xfwd: true`;
  - a comment explaining why the host header must stay unchanged
- [X] T007 [P] Create `src/frontend/src/test/msw.ts`: an MSW `setupServer()` with no default handlers and a `currentUser(overrides)` handler factory for `GET /api/auth/me`. In `src/frontend/src/test/setup.ts`, start it before all tests, reset handlers after each test, close it after all; unhandled requests are errors

**Checkpoint**: Projects and packages build (`dotnet build src/Drozdimate.slnx`, `npm run build`).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The user-record data layer, the authentication skeleton, the frontend plumbing and the
reviewed shared components. Every story needs these.

**⚠️ CRITICAL**: No user story work starts until this phase is complete.

### Database (checkpoint C1)

- [X] T008 Add `CREATE SCHEMA [users];` to `db/DrozdimateDb/Security/Schemas.sql`
- [X] T009 Create `db/DrozdimateDb/users/User.sql` per `data-model.md` "Database".
  - Columns follow `data-model.md` User.Id, ExternalIdentity.Issuer, ExternalIdentity.Subject, User.Email, User.DisplayName, User.FirstSignInAt, User.LastSignInAt and User.ConcurrencyToken, plus the audit columns `CreatedAt`/`UpdatedAt`.
  - Add the check constraints `CK_User_Issuer`, `CK_User_Subject`, `CK_User_Email` and `CK_User_SignInOrder`.
  - Add the unique indexes `UX_User_Issuer_Subject` and `UX_User_Email`, each with a comment naming the query it serves.
  - Use binary collation on `Issuer` and `Subject`.

  Add `<Build Include="users\User.sql" />` and `<Folder Include="users" />` to `db/DrozdimateDb/DrozdimateDb.sqlproj`
- [X] T010 **Checkpoint C1**: ask with `AskUserQuestion`: *"Could you please publish the Local + Tests database?"*, options **"I did it"** and **"Not now"**.
  - "I did it": continue.
  - "Not now": continue with code. Skip running T020, T021 and every later test that touches the database, and say in every later summary that the database is not published

### Domain (Users module)

- [X] T011 [P] Write unit tests in `src/Drozdimate.Domain.Tests/Users/ExternalIdentityTests.cs` for `data-model.md` ExternalIdentity.Issuer and ExternalIdentity.Subject. Cover:
  - accepted values, and each rejection with its error code;
  - case-sensitive equality via `EqualityAssert.TestEqualityComparer` and `TestEqualityOperators<ValueObject>`
- [X] T012 [P] Write unit tests in `src/Drozdimate.Domain.Tests/Users/EmailAddressTests.cs` for `data-model.md` EmailAddress (value). Cover:
  - trimming and lower-casing; `Jan@x.cz` equals `jan@x.cz`;
  - empty → `UserEmailMissing`, malformed → `UserEmailInvalid`, 255 characters → `UserEmailTooLong`, 254 accepted;
  - equality assertions
- [X] T013 [P] Write unit tests in `src/Drozdimate.Domain.Tests/Users/DisplayNameTests.cs` for `data-model.md` DisplayName (value). Cover:
  - `CreateOptional` with null, whitespace, trimmed and over-long (cut to 200) input;
  - strict `Create` rejections; equality
- [X] T014 [P] Write unit tests in `src/Drozdimate.Domain.Tests/Users/UserTests.cs` for `data-model.md` User. Cover:
  - `Register` sets User.FirstSignInAt = User.LastSignInAt = `now` and creates a version 7 User.Id;
  - `RecordSignIn` replaces User.Email and User.DisplayName, clears the name when none is given, moves User.LastSignInAt forward, ignores an older `now`, and regenerates User.ConcurrencyToken;
  - User.Identity never changes (FR-036)
- [X] T015 [P] Implement `src/Drozdimate.Domain/Users/ExternalIdentity.cs`: a `ValueObject` with `IssuerMaxLength = 300` and `SubjectMaxLength = 255` constants, a validated `Create(issuer, subject)` and ordinal equality components, per `data-model.md` ExternalIdentity.Issuer and ExternalIdentity.Subject
- [X] T016 [P] Implement `src/Drozdimate.Domain/Users/EmailAddress.cs`: a `ValueObject` with `ValueMaxLength = 254` and a normalising, validated `Create(string)`, per `data-model.md` EmailAddress (value)
- [X] T017 [P] Implement `src/Drozdimate.Domain/Users/DisplayName.cs`: a `ValueObject` with `ValueMaxLength = 200`, `CreateOptional(string?)` and a strict `Create(string)`, per `data-model.md` DisplayName (value)
- [X] T018 Implement the aggregate `src/Drozdimate.Domain/Users/User.cs` per `data-model.md` User (`IAggregateRoot<Guid>`, private constructors, private setters, `Register`, `RecordSignIn`). Run `dotnet test --project src/Drozdimate.Domain.Tests` until T011 to T014 pass

### Infrastructure, contracts, sign-in command

- [X] T019 Map the aggregate in `src/Drozdimate.Infrastructure`:
  - `Conversions/Users/EmailAddressConversion.cs` and `Conversions/Users/DisplayNameConversion.cs` (with `ConverterNullable`);
  - `Configurations/Users/UserConfiguration.cs`:
    - `ToTable("User", "users")`;
    - `ComplexProperty` for User.Identity onto the `Issuer`/`Subject` columns;
    - max lengths from the domain constants;
    - `IsConcurrencyToken()` on User.ConcurrencyToken;
  - `DbSet<User> Users` in `AppDomainContext.cs`;
  - `Databases/SqlUniqueViolation.cs`, which recognises SQL errors 2601/2627 and returns the index name (`data-model.md` "EF Core mapping")
- [X] T020 [P] Create `src/Drozdimate.Server.Tests/Contexts/AppDomainContextTests.cs` deriving from `SqlDbContextIntegrationTests<AppDomainContext>` with the `ServerAppBuilder` app (needs the published Tests database)
- [X] T021 [P] Write integration tests in `src/Drozdimate.Server.Tests/Users/RecordSignInCommandTests.cs`. They send `RecordSignInCommand` through `IMediator` (`GetScopedService`) with `WithFakeTime` and unique issuer, subject and e-mail per test (FR-037). Cover:
  - first sign-in creates one row with User.FirstSignInAt = User.LastSignInAt;
  - a later sign-in updates name, e-mail and last time without a second row;
  - missing e-mail → `UserEmailMissing`, no row;
  - malformed e-mail → `UserEmailInvalid`;
  - e-mail held by another subject (also differing only in case) → `UserEmailTaken`, other row unchanged;
  - an e-mail change for the same subject updates the same row;
  - two parallel first sign-ins in separate scopes → exactly one row;
  - 100 sequential sign-ins → one row (SC-005)
- [X] T022 [P] Create the contracts in `src/Drozdimate.Business.Api/Users/`:
  - `UserLimits.cs`;
  - `RecordSignInRequest.cs` with `RecordSignInRequestValidator` (`Email` not empty, code `UserEmailMissing`);
  - `CurrentUserModel.cs`, `AdminSummaryModel.cs`;

  per `data-model.md` "Business.Api contracts" (limits equal `data-model.md` ExternalIdentity.Issuer, ExternalIdentity.Subject, EmailAddress and DisplayName)
- [X] T023 Implement `src/Drozdimate.Business/Users/RecordSignInCommand.cs` (command record + handler in one file, returns `Guid`) per research R-07: load by identity, check e-mail ownership, `Register` or `RecordSignIn` with `TimeProvider.GetUtcNow()`, save, then:
  - unique violation on `UX_User_Issuer_Subject` → clear the tracker, reload, apply `RecordSignIn`, retry once;
  - unique violation on `UX_User_Email` → `UserEmailTaken`;
  - `DbUpdateConcurrencyException` → one retry.

  Register it in `src/Drozdimate.Business/ServiceExtensions.cs`. Run T020 and T021 until green (only once C1 was answered "I did it")

### Server authentication skeleton

- [X] T024 [P] Create `src/Drozdimate.Server/Authentication/OidcOptions.cs` (`App:Authentication:Oidc`) and `src/Drozdimate.Server/Authentication/SessionOptions.cs` (`App:Authentication:Session`). Both are `IValidatedAppOptions` with the keys, defaults and validation in `contracts/configuration.md`
- [X] T025 [P] Create `src/Drozdimate.Server/Authentication/Policies.cs` with `SignedIn`, `AppUser` and `Admin` (research R-08), and `src/Drozdimate.Server/Authentication/SessionClaims.cs` with the claim names from `data-model.md` "Session" (including `drozdimate:user_id`) and a builder for the slim principal (research R-06)
- [X] T026 Create `src/Drozdimate.Server/Authentication/AuthenticationServiceExtensions.cs` with `AddAppAuthentication(WebApplicationBuilder)`:
  - cookie default scheme with name, flags, idle timeout and sliding expiration (`SessionOptions`), and 401/403 cookie events;
  - OIDC challenge scheme from `OidcOptions`: code, PKCE, `SaveTokens=false`, `MapInboundClaims=false`, no userinfo call, name/role claim types, callback paths under `/api/auth`;
  - `AddAuthorization` with the three policies and `FallbackPolicy = Policies.SignedIn`, the constitution's deny-by-default (research R-08).

  Leave event handlers as `TODO(US1)` stubs that keep the default behaviour (research R-06)
- [X] T027 Create `src/Drozdimate.Server/Authentication/CsrfHeaderMiddleware.cs`. For POST/PUT/PATCH/DELETE under `/api` without `X-CSRF: 1`, it answers 400 problem details with error code `CsrfHeaderMissing` (research R-11)
- [X] T028 Wire `src/Drozdimate.Server/Program.cs`:
  - call `AddAppAuthentication`;
  - add `UseAuthentication()`, `UseAuthorization()` and `CsrfHeaderMiddleware` after `UseAppMiddlewares()`;
  - `AllowAnonymous()` on `MapOpenApi()` (Development only) and on `MapFallbackToFile("index.html")`;
  - make sure `UseFileServer()` runs before authorization;
  - map module endpoints under `app.MapGroup("/api").RequireAuthorization(Policies.AppUser)` (an extension `MapApiGroup()`), and the auth endpoints under a separate `/api/auth` group outside it (research R-08);
  - `RequireAuthorization(Policies.AppUser)` on `MapFallback("/api/{**path}")`.

  Then verify the health endpoints (research R-08 **Verify**): if `UseAppMiddlewares()` maps them, map `/health`, `/health/live` and `/health/ready` with `MapHealthChecks(...).AllowAnonymous()` instead (opting out of the library mapping), so the existing `src/Drozdimate.Server.Tests/Smoke/SmokeTests.cs` stays green
- [X] T029 Update `src/Drozdimate.Server.Tests/ServerAppBuilder.cs`:
  - dummy `OidcOptions` via `WithOption<OidcOptions>`: authority `https://idp.test/realms/test`, client id `test-client`, secret `test-secret` (research R-16);
  - helpers `WithSession(roles, email, displayName, userId)` that call `WithClaimsPrincipal` with an identity typed like the real session (`data-model.md` "Session"). Tests that call `/me` first create the row through `RecordSignInCommand` and pass its id.

  Verify how `WithUserAndRoles` builds its identity (research R-16 **Verify**) and note the finding in a comment
- [X] T030 Update `src/Drozdimate.Server.Tests/Routing/ApiRoutingTests.cs`: unknown `/api` paths answer 404 problem details for a session with `user`, 403 for a session without `user`, and 401 for anonymous callers (research R-08). Run all of `src/Drozdimate.Server.Tests` and fix regressions from T028 in `SmokeTests` and `OpenApiTests`
- [X] T031 Build the server so the OpenAPI file `src/Drozdimate.Server/openapi/Drozdimate.Server.json` is generated and committed, then run `npm run generate:api` to create `src/frontend/src/lib/api/schema.d.ts` (research R-14)

### Frontend plumbing

- [X] T032 [P] Create `src/frontend/src/lib/api/errors.ts`:
  - `ApiError` (`status`, `code?`, `title?`, `referenceCode?` from `traceId`);
  - `ForbiddenError`;
  - `isServiceUnavailable(error)`, true for 503, 502, 504 and network `TypeError`;
  - `toApiError(response, body)`.

  Shapes per `data-model.md` "Frontend view types"; unit tests go in `src/frontend/src/lib/api/errors.test.ts`
- [X] T033 [P] Create `src/frontend/src/lib/api/signIn.ts` with `redirectToSignIn(returnUrl)`: one full-page navigation per page load to `/api/auth/login?returnUrl=<encoded>`, with an injectable navigator for tests. Unit tests in `src/frontend/src/lib/api/signIn.test.ts` cover single firing and encoding
- [X] T034 Create `src/frontend/src/lib/api/client.ts`, the single `openapi-fetch` client over `schema.d.ts`, with:
  - `credentials: 'same-origin'`;
  - the `X-CSRF: 1` header on every request;
  - middleware that calls `redirectToSignIn(location.pathname + location.search)` on 401, and converts problem details to `ApiError`.

  Tests in `src/frontend/src/lib/api/client.test.ts` (MSW): the header is sent; two parallel 401s give one navigation; a 403 body becomes `ApiError` with `referenceCode` (FR-040)
- [X] T035 Create `src/frontend/src/app/queryClient.ts` (no retries for `ApiError` 4xx), `src/frontend/src/app/providers.tsx` (`QueryClientProvider`) and a router skeleton:
  - `src/frontend/src/app/router/routes.tsx` with the root route and an empty pathless `_authenticated` layout;
  - `src/frontend/src/app/router/router.ts` with the `QueryClient` in context and `Register` typing.

  Switch `src/frontend/src/main.tsx` to `RouterProvider` inside the providers. Add `src/frontend/src/test/renderWithRouter.tsx`, which renders a route tree with memory history and a fresh `QueryClient`

### Shared components (checkpoint C2)

- [X] T036 [P] Create `src/frontend/src/components/layout/ErrorPageLayout/` (`ErrorPageLayout.tsx`, `.module.scss`, `index.ts`, `ErrorPageLayout.stories.tsx`, `ErrorPageLayout.test.tsx`) per `contracts/frontend.md` "Components". It renders the status label (no logo, per the C2 review), `h1` heading, text, an optional reference code in mono type and an actions slot. Stories cover every variant listed there, including a narrow viewport
- [X] T037 [P] Create `src/frontend/src/components/layout/AppShell/` (`AppShell.tsx`, `.module.scss`, `index.ts`, stories, test) per `contracts/frontend.md`. The header shows the logo, the person's name and a "Sign out" `Button` with `onSignOut`, `signingOut` and an optional `signOutError` message (`role="alert"`); the main slot holds the content. Stories: default, long name, signing out, sign-out failed
- [X] T038 [P] Create `src/frontend/src/components/ui/InlineError/` (component, `.module.scss`, `index.ts`, stories, test): a message plus a "Try again" `Button` with `onRetry` and `retrying` states
- [X] T039 [P] Create `src/frontend/src/components/ui/LoadingState/` (component, `.module.scss`, `index.ts`, stories, test): `role="status"`, optional label, an animation that respects `prefers-reduced-motion`
- [X] T040 Create `src/frontend/src/components/ui/SectionBoundary/` (component, `index.ts`, stories, test). It wraps TanStack Router `CatchBoundary` and renders `InlineError`, whose "Try again" resets the boundary (research R-15, FR-033). The test checks that a throwing child is contained, a sibling stays visible, and retry re-renders
- [X] T041 Run `npm run lint`, `npm run test` (unit + storybook a11y) and fix all failures for T036 to T040
- [X] T042 **Checkpoint C2**: ask the developer with `AskUserQuestion` to review the new components in Storybook, one question per component (`ErrorPageLayout`, `AppShell`, `InlineError`, `LoadingState`, `SectionBoundary`), with options `approved` and `changes-requested`. Record answers, dates and notes in a new `specs/002-oidc-auth-error-pages/review.md`. Fix and re-ask until every row is `approved`. No page uses a component before it is approved

**Checkpoint**: The user table exists, the command works, every endpoint is deny-by-default, the
frontend has its client and router, and the shared components are approved. The server now
requires the OIDC options at startup, so the AppHost cannot run the server until T048 sets them.
The tests are unaffected, because they use dummy values (T029).

---

## Phase 3: User Story 5 - One-command local environment with a ready identity provider (Priority: P1)

**Goal**: `aspire run` starts Keycloak with the committed realm, the restyled sign-in page and
seeded accounts, and passes the Keycloak address and client settings to the server.

**Independent Test**: Start the AppHost, open the admin console, see the realm, client, roles and
three accounts, create one account, restart, and confirm it still exists (quickstart V15).

### Tests for User Story 5

- [X] T043 [P] [US5] Write `src/Drozdimate.Server.Tests/Keycloak/KeycloakRealmTests.cs`. It reads `src/Drozdimate.AppHost/keycloak/realms/drozdimate-realm.json` and the theme files, resolved from the repository root found by walking up to `Drozdimate.slnx`, and implements checks 1 to 8 of `contracts/keycloak-realm.md` "Automated checks" (FR-042)
- [X] T044 [P] [US5] Write `src/frontend/src/keycloakTheme.test.ts`. It imports `../../Drozdimate.AppHost/keycloak/themes/drozdimate/login/resources/css/drozdimate.css?raw` and the palette tokens, then asserts that every `--dz-*` custom property equals the palette value it mirrors and that no `px` appears (research R-05)

### Implementation for User Story 5

- [X] T045 [P] [US5] Create `src/Drozdimate.AppHost/keycloak/realms/drozdimate-realm.json`: a minimal realm with exactly the settings, roles, default role, client, `roles` mapper and seeded accounts in `contracts/keycloak-realm.md` (research R-04)
- [X] T046 [P] [US5] Create the login theme under `src/Drozdimate.AppHost/keycloak/themes/drozdimate/login/`.
  - `theme.properties`: `parent=keycloak.v2`; `styles=` lists the parent's style sheets followed by `css/drozdimate.css`. Read the parent's list from the pinned image: `docker run --rm --entrypoint cat <image> ...` or unzip the themes jar.
  - `messages/messages_en.properties`: `loginTitle`/`loginTitleHtml` "Sign in to Drozdimate".
  - `resources/fonts/`: Space Grotesk plus `OFL.txt`, copied from `src/frontend/src/assets/fonts/space-grotesk/`.
  - `resources/img/bird.svg`: copied from `src/frontend/src/assets/brand/bird.svg`.
- [X] T047 [US5] Write `src/Drozdimate.AppHost/keycloak/themes/drozdimate/login/resources/css/drozdimate.css`, the light Neo-Brutalist restyle (FR-028 to FR-030, research R-05):
  - `--dz-*` custom properties mirroring the 001 palette;
  - `@font-face` for Space Grotesk;
  - overrides for the PatternFly v5 variables and form, input and button selectors: 0.125rem ink borders, 0.25rem hard ink shadow, crimson primary button, paper background, bird logo header;
  - a visible 0.1875rem focus ring, readable error text, and AA contrast;
  - rem units only.

  Run T044 and `npm run lint:css` until green
- [X] T048 [US5] Update `src/Drozdimate.AppHost/AppHost.cs` per `contracts/keycloak-realm.md` "Orchestration" and `contracts/configuration.md`:
  - parameters `keycloak-admin-password` (secret, default `admin`) and `oidc-client-secret` (secret, default `drozdimate-dev-secret`);
  - `AddKeycloak("keycloak", port: 8180, ...)` with persistent lifetime, data volume, `WithRealmImport("./keycloak/realms")` and a read-only bind mount of the theme;
  - on the server: `WithReference(keycloak)`, `WaitFor(keycloak)`, `App__Authentication__Oidc__Authority` via `ReferenceExpression`, plus `ClientId`, `ClientSecret` and `RequireHttpsMetadata=false`;
  - on `webfrontend`: pin the `http` endpoint to port 5173 without Aspire's proxy (`WithEndpoint("http", e => { e.Port = 5173; e.IsProxied = false; })`, research R-12).

  Comment why the ports are pinned (research R-03)
- [X] T049 [P] [US5] Write `src/Drozdimate.AppHost/keycloak/README.md`: what each file is, the dev-only credentials (admin console, seeded accounts, client secret), and how to reset the realm volume (quickstart §7)
- [X] T050 [US5] Run the AppHost and verify on the running Keycloak:
  - the realm imported;
  - `noaccess` has no `user` role. If import added the default role, apply the fallback in research R-04 **Verify** and update T045 and T043;
  - the sign-in page shows the restyle;
  - an account created by hand survives an AppHost restart (quickstart V15).

  Record the outcome in `specs/002-oidc-auth-error-pages/review.md`

**Checkpoint**: Keycloak runs from one command with the realm, theme and accounts; T043 and T044 pass.

---

## Phase 4: User Story 1 - Sign in and see the protected home page (Priority: P1) 🎯 MVP

**Goal**: Any address sends a signed-out visitor to Keycloak and back to where they were. A
signed-in visitor sees "Hello, <name>" with e-mail and roles, and can sign out.

**Independent Test**: quickstart V1, V2, V4, V5 (deep link) and V17 (foreign return URL).

### Tests for User Story 1

- [X] T051 [P] [US1] Write `src/Drozdimate.Server.Tests/Authentication/ReturnUrlTests.cs` covering every case the local check must handle: `/`, `/a?b=1`, `//evil`, `/\evil`, `https://evil.example`, empty, null (FR-004)
- [X] T052 [P] [US1] Write `src/Drozdimate.Server.Tests/Authentication/SignInCompletionTests.cs`, which runs the token-validated mapping with hand-built `ClaimsPrincipal`s and no network (research R-16). It checks:
  - a valid principal calls `RecordSignInCommand`;
  - the resulting principal holds only the `data-model.md` "Session" claims, including `drozdimate:user_id` and each `roles` value;
  - remote failures map `access_denied` → `cancelled` and anything else → `provider-error` (research R-09)
- [X] T053 [P] [US1] Write `src/Drozdimate.Server.Tests/Authentication/AuthEndpointsTests.cs` (FR-038). It uses a stub `OpenIdConnectConfiguration` set through `PostConfigure<OpenIdConnectOptions>` and checks, per `contracts/http-api.md`:
  - **login**: anonymous → 302 to the stub authorization endpoint with `code_challenge` and the local `returnUrl` stored; signed in → 302 to `returnUrl`; foreign `returnUrl` → `/`; metadata failure → 302 `/sign-in-failed?reason=provider-unreachable`;
  - **logout**: with and without a session, returns `signOutUrl` containing `client_id` and clears the cookie; without `X-CSRF` → 400 `CsrfHeaderMissing`;
  - **me**: anonymous → 401; session → 200 with id, e-mail and display name from the row the test created, and roles from the session; session with no roles → 200 with `roles: []`; session whose row does not exist → 404 (research R-18);
  - **callbacks**: `POST /api/auth/signin-oidc` without a session and without `X-CSRF` → 302 `/sign-in-failed?reason=provider-error`, never 400 or 401. This proves the callbacks are reachable without sign-in and exempt from the CSRF check (FR-035, research R-11);
  - **session cookie** (FR-006): a test-only endpoint (`WithEndpoints`) calls `SignInAsync` on the cookie scheme. Its `Set-Cookie` is named `drozdimate.session` and is `HttpOnly`, `Secure` and `SameSite=Lax`, with an expiry equal to `SessionOptions.IdleTimeout` (8 h by default). A request after half the timeout re-issues the cookie (sliding), checked with `WithFakeTime`
- [X] T054 [P] [US1] Write frontend tests in `src/frontend/src/features/auth/auth.test.tsx` (MSW + `renderWithRouter`, FR-040):
  - an anonymous visitor at `/x?y=1` triggers `redirectToSignIn('/x?y=1')` once;
  - a signed-in visitor sees `HomePage`;
  - `HomePage` shows the e-mail when `displayName` is null;
  - `useSignOut` sends `X-CSRF` and navigates to `signOutUrl`

### Implementation for User Story 1

- [X] T055 [P] [US1] Implement `src/Drozdimate.Server/Authentication/ReturnUrl.cs` (local-path check, default `/`) and `src/Drozdimate.Server/Authentication/SignInFailureReason.cs` (the five codes in research R-09 and the `/sign-in-failed?reason=` URL builder)
- [X] T056 [US1] Implement `src/Drozdimate.Server/Authentication/SignInCompletion.cs` and wire it into the OIDC events in `AuthenticationServiceExtensions.cs` (research R-06, R-07, R-09, R-10):
  - `OnTokenValidated`: read `iss`, `sub`, `email` and `name`, send `RecordSignInCommand`, replace the principal with the slim session principal;
  - `OnRemoteFailure`: redirect to the reason URL, `HandleResponse()`, log at Warning without e-mail;
  - `OnRedirectToIdentityProviderForSignOut`: set `client_id`, capture `CreateLogoutRequestUrl()`, `HandleResponse()`;
  - `SignedOutRedirectUri = "/"`
- [X] T057 [US1] Implement `src/Drozdimate.Server/Authentication/AuthEndpoints.cs` with `MapAuthEndpoints()` per `contracts/http-api.md`:
  - `GET /api/auth/login` (`Login`, anonymous, in OpenAPI with `302` responses, catches metadata failures);
  - `POST /api/auth/logout` (`Logout`, anonymous, returns a `LogoutModel { SignOutUrl }` defined in the same folder);
  - `GET /api/auth/me` (`GetCurrentUser`, `Policies.SignedIn`): dispatches `GetCurrentUserQuery` with the session's `drozdimate:user_id` and roles, returns 200/401/404 per `contracts/http-api.md`.

  Implement `src/Drozdimate.Business/Users/GetCurrentUserQuery.cs` (`AsNoTracking()` read by `data-model.md` User.Id, `BusinessNotFoundException` when missing; research R-18) and register it in `src/Drozdimate.Business/ServiceExtensions.cs`.

  Add OpenAPI metadata and call `MapAuthEndpoints()` in `Program.cs`. Run T051 to T053 until green
- [X] T058 [US1] Regenerate `src/Drozdimate.Server/openapi/Drozdimate.Server.json` and `src/frontend/src/lib/api/schema.d.ts` (T031 procedure)
- [X] T059 [P] [US1] Create `src/frontend/src/features/auth/api/currentUser.ts` (`currentUserQuery`, where a 404 from `/me` calls `redirectToSignIn` like a 401; `useCurrentUser`; `hasRole`) and `src/frontend/src/features/auth/api/useSignOut.ts` (exposes the mutation error, so `AppShell` can show its `signOutError`). Export them from `src/frontend/src/features/auth/index.ts` (`contracts/frontend.md` "API layer"). Extend T054 with a `/me` 404 case and a failed sign-out showing "Sign-out failed. Try again."
- [X] T060 [US1] Fill the `_authenticated` layout in `src/frontend/src/app/router/routes.tsx`:
  - `beforeLoad`: `queryClient.ensureQueryData(currentUserQuery)`;
  - the component renders `AppShell` (name, sign out via `useSignOut`) around the outlet;
  - add the `/` route.
- [X] T061 [US1] Create `src/frontend/src/features/home/pages/HomePage.tsx` (+ `.module.scss`, `src/frontend/src/features/home/index.ts`): "Hello, {displayName ?? email}", the e-mail, a roles list and a `LoadingState` while pending (`contracts/frontend.md` "Feature pages"). Delete `src/frontend/src/App.tsx` and `src/frontend/src/App.module.scss`
- [X] T062 [US1] Create `src/frontend/src/features/auth/pages/SignInFailedPage.tsx` on `ErrorPageLayout`. It reads `reason` (unknown → `provider-error`), shows the texts from `contracts/frontend.md` for `cancelled`, `provider-error` and `provider-unreachable`, and offers "Try again" (`/api/auth/login?returnUrl=/`) and "Sign out" (`useSignOut`). It makes no `/me` call (FR-034). Add the public route `/sign-in-failed` and tests in `src/frontend/src/features/auth/pages/SignInFailedPage.test.tsx`
- [X] T063 [US1] Run T054, `npm run lint` and `npm run build`. Then run quickstart V1, V2, V4, V5 and V17 against the running AppHost and note the results in `specs/002-oidc-auth-error-pages/review.md`

**Checkpoint**: MVP. Sign-in, the hello page, deep links and sign-out work against local Keycloak.

---

## Phase 5: User Story 3 - A user record for everyone who signs in (Priority: P2)

**Goal**: Sign-in refuses accounts without an e-mail, or whose e-mail belongs to another record,
and the "sign-in failed" page explains why. Record creation and update already exist (T023, T056).

**Independent Test**: quickstart V9, V10 and V11. One row per person in `users.User` after repeated
sign-ins.

### Tests for User Story 3

- [X] T064 [P] [US3] Extend `src/Drozdimate.Server.Tests/Authentication/SignInCompletionTests.cs`:
  - a `UserEmailMissing`/`UserEmailInvalid` failure from the command → redirect `/sign-in-failed?reason=email-missing`, no session;
  - `UserEmailTaken` → `reason=email-taken`, no session;
  - both log a Warning with issuer and subject but no e-mail (`WithTestingLogger`; FR-018)
- [X] T065 [P] [US3] Extend `src/frontend/src/features/auth/pages/SignInFailedPage.test.tsx` with the `email-missing` and `email-taken` texts and their actions

### Implementation for User Story 3

- [X] T066 [US3] In `src/Drozdimate.Server/Authentication/SignInCompletion.cs`, catch the errors from `RecordSignInCommand` and read the error code from both FluentValidation `ValidationException` (request validation) and `BusinessRuleValidationException` (domain). Map the code with the table in `data-model.md` "Business errors used by sign-in": `UserEmailTooLong` → `email-missing`, any other code → `provider-error`. Fail the remote authentication with that `SignInFailureReason`, and log per FR-018. Extend T064 with a `UserEmailTooLong` case and an unknown-code case
- [X] T067 [US3] Add the `email-missing` and `email-taken` texts to `src/frontend/src/features/auth/pages/SignInFailedPage.tsx` (`contracts/frontend.md` "Sign-in failure texts")
- [X] T068 [US3] Run T064, T065 and T021. Then run quickstart V9, V10 and V11 and check `users.User` in the Local database by hand (the developer's SQL tool; the agent does not query it). Note the results in `specs/002-oidc-auth-error-pages/review.md`

**Checkpoint**: User records are reliable and every e-mail problem ends on an explained page.

---

## Phase 6: User Story 2 - Role-based access (Priority: P2)

**Goal**: `user` gates the whole app, `admin` gates the admin placeholder, and both are enforced by
the server and reflected in the UI.

**Independent Test**: quickstart V3, V5, V6, V7 and V8.

### Tests for User Story 2

- [X] T069 [P] [US2] Write `src/Drozdimate.Server.Tests/Authentication/AccessRulesTests.cs` (FR-038, SC-004). It has exact-status theories (not `EndpointSmokeTester`, which accepts any 2xx and so cannot catch a wrongly allowed request) over every `/api` endpoint in `contracts/http-api.md` "Test matrix", one per column:
  - anonymous → 401;
  - signed in without roles → 403, except `/me` and `logout`;
  - `user` without `admin` → 403 for `/api/admin/summary`.

  Explicit tests:
  - every item of spec FR-035 answers without a session: login, logout, `/health`, a SPA route returning HTML, a static asset;
  - every endpoint in `EndpointDataSource` carries authorization metadata or `AllowAnonymous`, and every endpoint under `/api` other than `/api/auth/*` requires `Policies.AppUser` (research R-08);
  - a request without `X-CSRF` to a state-changing endpoint is rejected
- [X] T070 [P] [US2] Write `src/Drozdimate.Server.Tests/Admin/AdminEndpointsTests.cs`: a `user` + `admin` session gets `GET /api/admin/summary` 200 with a `userCount` that includes a row the test inserted through `RecordSignInCommand`
- [X] T071 [P] [US2] Write frontend tests in `src/frontend/src/features/admin/admin.test.tsx` (FR-040):
  - a user without `user` sees `NoAccessPage` and no outlet content;
  - a `user` without `admin` at `/admin` sees `ForbiddenPage`;
  - an API 403 renders `ForbiddenPage`;
  - an admin sees the user count;
  - `HomePage` hides the admin link without `admin` and shows it with `admin`

### Implementation for User Story 2

- [X] T072 [P] [US2] Implement `src/Drozdimate.Business/Users/GetAdminSummaryQuery.cs` (`AsNoTracking().CountAsync`, returns `AdminSummaryModel`) and register it in `src/Drozdimate.Business/ServiceExtensions.cs`
- [X] T073 [US2] Implement `src/Drozdimate.Server/Admin/AdminEndpoints.cs` (`GET /api/admin/summary`, name `GetAdminSummary`, a `/admin` group with `RequireAuthorization(Policies.Admin)` mapped under the `/api` group from T028, OpenAPI metadata for 200/401/403/503), map it in `Program.cs`, then regenerate the OpenAPI file and `schema.d.ts` (T031 procedure). Run T069 and T070 until green
- [X] T074 [P] [US2] Create `src/frontend/src/features/errors/pages/ForbiddenPage.tsx` and `src/frontend/src/features/auth/pages/NoAccessPage.tsx` (sign out via `useSignOut`) on `ErrorPageLayout`, using the texts in `contracts/frontend.md` "Pages"; export them from the features' `index.ts`
- [X] T075 [US2] Add the guards to `src/frontend/src/app/router/routes.tsx` and `src/frontend/src/features/auth/guards.ts`:
  - the `_authenticated` component renders `NoAccessPage` instead of the outlet when roles lack `user`;
  - `requireRole('admin')` throws `ForbiddenError` in the `/admin` route `beforeLoad`;
  - the root `errorComponent` (`src/frontend/src/app/router/errorComponent.tsx`) maps `ForbiddenError` and `ApiError` 403 to `ForbiddenPage`.
- [X] T076 [US2] Create `src/frontend/src/features/admin/api/useAdminSummary.ts` and `src/frontend/src/features/admin/pages/AdminPage.tsx`: "Administration" with the user count, using `LoadingState` and `InlineError` for pending and error states. Add the `/admin` route, and the admin link on `HomePage` shown only with `admin` (FR-014). Run T071
- [X] T077 [US2] Run quickstart V3, V5, V6, V7 and V8 and note the results in `specs/002-oidc-auth-error-pages/review.md`

**Checkpoint**: Role rules hold on the server and in the UI; a role change shows at next sign-in.

---

## Phase 7: User Story 4 - Friendly error pages (Priority: P3)

**Goal**: 404, 500 (with reference code), 503 and contained section failures show styled pages
with a way forward and no technical details.

**Independent Test**: quickstart V12, V13 and V14, plus a forced render failure in a test.

### Tests for User Story 4

- [X] T078 [P] [US4] Write `src/Drozdimate.Server.Tests/Errors/ReferenceCodeTests.cs` (FR-039), using `WithEndpoints` with a test-only throwing endpoint, a `user` session and `WithTestingLogger`. It checks:
  - the response is 500 problem details with `traceId`;
  - `detail` contains neither the exception message nor a stack trace;
  - a log entry contains the same `traceId`
- [X] T079 [P] [US4] Write `src/Drozdimate.Server.Tests/Errors/ServiceUnavailableTests.cs` (FR-039). With the database connection string pointed at a closed port (`Connect Timeout=1`) and an admin session, `GET /api/admin/summary` answers 503 problem details with `Retry-After`
- [X] T080 [P] [US4] Write frontend tests in `src/frontend/src/features/errors/errors.test.tsx` (FR-040). It checks:
  - an unknown address renders `NotFoundPage` for a signed-in user, and for an anonymous visitor triggers sign-in;
  - an `ApiError` 500 renders `ServerErrorPage` with the reference code and no `detail` text;
  - "Try again" calls `router.invalidate()`;
  - an `ApiError` 503 and a network error render `ServiceUnavailablePage`;
  - a throwing section inside a page is contained by `SectionBoundary`

### Implementation for User Story 4

- [X] T081 [P] [US4] Implement `src/Drozdimate.Server/Errors/UnexpectedExceptionLogger.cs` (an `IExceptionHandler` that logs `Unhandled exception, reference {ReferenceCode}` and returns `false`). The reference code uses the same identifier the library writes as `traceId`: verify which one, per research R-13 **Verify**. *Dropped after T078: the library already logs the trace id at Error level, so no extra handler is needed (R-13).*
- [X] T082 [P] [US4] Implement `src/Drozdimate.Server/Errors/DatabaseUnavailableExceptionHandler.cs` per research R-13: connection-level `SqlException` numbers, a wrapping `InvalidOperationException`, `RetryLimitExceededException` → 503 problem details with `Retry-After: 5`
- [X] T083 [US4] Register T081 and T082 with `AddExceptionHandler` *before* `AddAppServices` in `src/Drozdimate.Server/Program.cs`, with a comment on ordering. Run T078, T079 and `src/Drozdimate.Server.Tests/Errors/ProgramErrorHandlingTests.cs` until green
- [X] T084 [P] [US4] Create `src/frontend/src/features/errors/pages/NotFoundPage.tsx`, `ServerErrorPage.tsx` (props `referenceCode?`, `onRetry`) and `ServiceUnavailablePage.tsx` on `ErrorPageLayout` with the texts in `contracts/frontend.md` "Pages". Export them from `src/frontend/src/features/errors/index.ts`. `ServerErrorPage` makes no API call (FR-034)
- [X] T085 [US4] Complete `src/frontend/src/app/router/errorComponent.tsx` and the root route in `src/frontend/src/app/router/routes.tsx`:
  - 503 / network / 502 / 504 → `ServiceUnavailablePage`;
  - anything else → `ServerErrorPage` with `referenceCode` and `router.invalidate()` retry;
  - `defaultNotFoundComponent` → `NotFoundPage`, after `useCurrentUser` so anonymous visitors go to sign-in.

  Wrap `HomePage` and `AdminPage` content sections in `SectionBoundary`. Run T080
- [X] T086 [US4] Run quickstart V12, V13 and V14 and note the results in `specs/002-oidc-auth-error-pages/review.md`

**Checkpoint**: Every page in spec FR-031 is reachable, styled and tested.

---

## Phase 8: User Story 6 - Switch to another identity provider by configuration (Priority: P3)

**Goal**: The same build works against Microsoft Entra ID with configuration only, and the steps
are written down.

**Independent Test**: No provider-specific code (automated check), and the documented Entra steps
list every value (spec US6-2).

- [X] T087 [P] [US6] Write `src/Drozdimate.Server.Tests/Authentication/ProviderNeutralityTests.cs`. It scans `src/Drozdimate.Server/**/*.cs` and `src/Drozdimate.Business/**/*.cs` from the repository root and fails if `keycloak`, `microsoftonline`, `entra` or `realm_access` appears case-insensitively in code (FR-021, SC-007)
- [X] T088 [US6] Write `docs/authentication.md` (FR-027, research R-17):
  - "How sign-in works", adapted from quickstart §1;
  - creating users and assigning roles locally;
  - the seeded accounts;
  - the configuration keys (`contracts/configuration.md`);
  - "Switching to Microsoft Entra ID", step by step: app registration, redirect and logout URIs, client secret in user secrets or env vars, app roles `user`/`admin`, the `email` optional claim, the three configuration values;
  - "Provider requirements";
  - the manual check from quickstart §5.

**Checkpoint**: Provider switch is documented and guarded by a test.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Gates, documentation links and the final manual check

- [X] T089 [P] Link `docs/authentication.md` and `src/Drozdimate.AppHost/keycloak/README.md` from `README_DEV.md` (a short "Sign-in and local Keycloak" section)
- [X] T090 [P] Check that `src/frontend/src/lib/api/schema.d.ts` is up to date: run `npm run generate:api` and confirm `git diff --exit-code src/frontend/src/lib/api/schema.d.ts`
- [X] T091 Run the backend gates from `src/`: `dotnet build Drozdimate.slnx` (no new warnings) and `dotnet test --solution Drozdimate.slnx` (all green, including the earlier suites; FR-044). Confirm that no `TODO(US1)` stub from T026 is left in `src/Drozdimate.Server`
- [X] T092 Run the frontend gates from `src/frontend/`: `npm run lint`, `npm run build`, `npm run test` (unit + storybook a11y; FR-044)
- [X] T093 Check the spec's FR and SC coverage. Build a table in `specs/002-oidc-auth-error-pages/review.md` mapping each of FR-001 to FR-044 and SC-001 to SC-010 to the test or quickstart step that covers it (SC-010), and fill any gap with a test
- [X] T094 **Checkpoint C3**: ask the developer with `AskUserQuestion` to run the manual check in `specs/002-oidc-auth-error-pages/quickstart.md` §5. It covers the real sign-in, keyboard and contrast on the restyled page, the related Keycloak screens, restart persistence, and the hello, admin, error and Keycloak sign-in pages at mobile, tablet and desktop widths with no horizontal overflow (constitution, Responsive design). Offer the options **"Passed"** and **"Found problems"**. Fix the problems, re-ask, and record the result and date in `specs/002-oidc-auth-error-pages/review.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup and blocks every story.
  - Inside it, T010 (database publish) gates the database tests T020 and T021.
  - T042 (component approval) gates every page task.
- **US5 (Phase 3)**: needs Foundational for the server options (T024) the AppHost sets.
- **US1 (Phase 4)**: needs Foundational. Its automated tests do not need US5; its manual checks
  (T063) do.
- **US3 (Phase 5)**: needs US1 (`SignInCompletion`, `SignInFailedPage`).
- **US2 (Phase 6)**: needs US1 (the layout, `HomePage`, `useSignOut`). It is independent of US3.
- **US4 (Phase 7)**: needs US1 (router, root route). `AdminPage` sections (T085) need US2, and the
  503 test (T079) uses US2's admin endpoint.
- **US6 (Phase 8)**: needs US1 (the auth code exists to scan). The docs can start any time after
  US5.
- **Polish (Phase 9)**: needs every story.

### Within each story

Tests come first and should fail. Then server code before regenerating the OpenAPI types, before
the frontend pages, before the manual quickstart steps.

### Parallel Opportunities

- Setup: T004, T006 and T007 alongside T001 to T003.
- Foundational:
  - domain tests T011 to T014 together, then value objects T015 to T017 together;
  - T020, T021 and T022 together after T019;
  - T024 and T025 together;
  - T032 and T033 together;
  - components T036 to T039 together.
- US5: T043, T044, T045, T046 and T049 together.
- US1: T051 to T054 together, and T055 alongside T059.
- US2: T069 to T072 together, and T074 alongside T073.
- US4: T078 to T082 and T084 together.
- After US1, US2 and US3 can run side by side (different files, except `SignInCompletion.cs` for
  US3 and `routes.tsx` for US2).

---

## Parallel Example: Foundational domain

```text
Task: "Write unit tests in src/Drozdimate.Domain.Tests/Users/ExternalIdentityTests.cs"
Task: "Write unit tests in src/Drozdimate.Domain.Tests/Users/EmailAddressTests.cs"
Task: "Write unit tests in src/Drozdimate.Domain.Tests/Users/DisplayNameTests.cs"
Task: "Write unit tests in src/Drozdimate.Domain.Tests/Users/UserTests.cs"
# then
Task: "Implement src/Drozdimate.Domain/Users/ExternalIdentity.cs"
Task: "Implement src/Drozdimate.Domain/Users/EmailAddress.cs"
Task: "Implement src/Drozdimate.Domain/Users/DisplayName.cs"
```

## Parallel Example: User Story 1

```text
Task: "Write src/Drozdimate.Server.Tests/Authentication/ReturnUrlTests.cs"
Task: "Write src/Drozdimate.Server.Tests/Authentication/SignInCompletionTests.cs"
Task: "Write src/Drozdimate.Server.Tests/Authentication/AuthEndpointsTests.cs"
Task: "Write frontend tests in src/frontend/src/features/auth/auth.test.tsx"
```

---

## Implementation Strategy

### MVP first (US5 + US1)

1. Phase 1 Setup, then Phase 2 Foundational. Stop at C1 (publish) and C2 (component review).
2. Phase 3 (US5): Keycloak comes up with the realm and theme.
3. Phase 4 (US1): sign-in, hello page, sign-out.
4. **Stop and validate**: quickstart V1, V2, V4, V5 and V17. This is the requested "log in and see
   an authorized hello world page".

### Incremental delivery

1. Add US3: e-mail failures explained.
2. Add US2: roles, no-access, admin page.
3. Add US4: error pages and containment.
4. Add US6: provider docs and neutrality check.
5. Polish: gates, coverage table, then C3 (the developer's manual check).

---

## Notes

- `[P]` tasks touch different files and depend on no unfinished task.
- Every checkpoint that asks the developer (C1 T010, C2 T042, C3 T094) uses `AskUserQuestion` and
  waits.
- Commit after each task or logical group, only when the developer asks.
- If a **Verify** item in research turns out differently, update the research entry together with
  the task.
