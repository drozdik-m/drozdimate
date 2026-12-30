# Drozdimate Constitution

## Core Principles

### I. Always-Valid Domain (DDD Core)

Business rules live in the domain layer and nowhere else. The domain uses the
[MartinDrozdik.DDD](https://github.com/drozdik-m/domain-driven-design) library.

- Aggregates (`IAggregateRoot<Guid>`), child entities (`IDomainEntity<Guid>`) and value objects
  (`ValueObject`) MUST NOT be constructible or mutable into an invalid state.
- Constructors are private. Instances come from static factory methods (`Create`, `CreateHidden`,
  `CreatePictureDiscount`, ...) that validate their input and throw a business exception on failure.
- State changes go through behaviour methods on the aggregate root (`Redeem`, `Update`,
  `SetVisibility`). Properties have private setters; collections are exposed as `IReadOnlyList<T>`
  over a private backing list.
- Primitive business values (names, e-mails, prices, percentages, codes) MUST be value objects,
  not raw strings or numbers, once they carry a rule.
- The domain MUST NOT reference EF Core, ASP.NET Core, the Business layer or Business.Api.
  It MUST NOT read the clock: callers pass `DateTimeOffset now` in.

Rationale: an aggregate that cannot be invalid removes a whole class of defensive checks from
handlers, endpoints and the client.

### II. CQRS Business Layer with Separate API Contracts

- Every use case is a command (writes) or a query (read-only) dispatched through the
  MartinDrozdik.DDD mediator. A query MUST NOT change state. A command MAY return the id it created.
- Commands and queries take request objects from `Drozdimate.Business.Api` and return models from
  it. Domain types MUST NOT appear in an API contract, and API contract types MUST NOT appear in
  the domain.
- Request validation (shape, required fields, lengths) runs in the mediator validation pipeline.
  Business rules run in the domain. The two can overlap; the domain is authoritative.

Rationale: contracts change for client reasons, the domain changes for business reasons; keeping
them apart stops one from dragging the other.

### III. Database Owned by the SQL Project, Published by a Human (NON-NEGOTIABLE)

- The SQL Server database project at `db/DrozdimateDb` (SSDT, `.sqlproj`) is the single source
  of truth for the schema. EF Core maps onto that schema. EF migrations and `EnsureCreated` MUST
  NOT be used.
- An agent MUST NEVER publish the database, to any environment, for any reason. When a change
  needs a published schema, the agent asks with the `AskUserQuestion` tool:
  *"Could you please publish the Local + Tests database?"* with options **"I did it"** and
  **"Not now"**.
  - "I did it": continue and assume the new schema is live.
  - "Not now": continue with code work, state in every later summary that the database is not
    published, and do not run tests that depend on the new schema.
- An agent MUST NEVER read, write or run queries against staging or production databases, and
  MUST NOT bypass `PreDeploy/EnvironmentCheck.sql`.

Rationale: schema publishes can drop data. A person decides when that happens.

### IV. Tested Domain, Tested Endpoints

- Every aggregate, child entity and value object has unit tests covering its factories, every
  behaviour method and every invariant it rejects.
- Every HTTP endpoint and every business process (command chain, recurring task, outbox handler)
  has integration tests covering:
  - success: the happy path and its persisted effect;
  - edge cases: boundaries, empty collections, maximum lengths, optional values absent;
  - failures: validation errors, not found, conflicts, business-rule rejections;
  - auth: the endpoint cannot be invoked without the required authentication and role, and a
    signed-in person cannot reach data they have no access to (Principle IX).
- Tests use MartinDrozdik.DDD.Testing (see the `/martin-drozdik-ddd:ddd-testing` skill).
- Frontend logic, forms and interactive components are tested with Vitest.
- A feature is not done while any of its tests fail.

### V. Components Before Features

- Before building a feature UI, list the components it needs, reuse existing ones, and build the
  missing ones first in `src/components/ui` (or the feature, if feature-specific).
- Reusable and non-trivial components MUST have Storybook stories covering their variants and
  states (default, hover, focus, active, disabled, loading, error, empty, as relevant). Tiny
  single-use components do not need stories.
- The developer reviews the components in Storybook and approves them (asked with
  `AskUserQuestion`) before they are used in feature pages.

Rationale: catching visual and interaction problems in isolation is cheaper than in a full page.

### VI. Type-Safe, Thin Client

- The server owns business rules. React components handle presentation, interaction and
  client-side validation for user feedback only.
- TypeScript runs in strict mode. `any` is forbidden; use `unknown` and narrow it. Type
  assertions (`as`) need a reason the compiler cannot see, stated in a comment.
- API types are generated from the server's OpenAPI document, never written by hand.
- Server state lives in TanStack Query and is not copied into other stores.

### VII. Ask Before Deciding

When a requirement is unclear, or a decision affects architecture, data shape, public API,
security, UX direction or dependencies, the agent asks the user with `AskUserQuestion` before
acting. It offers concrete options and marks a recommendation. It does not guess silently.

### VIII. English, Objective Comments

- Code, identifiers, comments, commit messages, documentation and specs are in English. Only
  user-facing copy may use another language when a feature requires it.
- Comments explain intent and non-obvious reasons, and describe complex operations. They do not
  narrate what the code already says. Apply the `/stop-slop` skill when writing comments and docs.

### IX. Guarded Access Rules (NON-NEGOTIABLE)

An access rule must hold even when the author of a feature does not think of it. Every rule that
decides who may see or change data has both kinds of guards:

- **A general guard** enforces the rule in one place and applies by default. Code that says nothing
  about access is denied or filtered, never let through.
- **Must-have guards** keep the general guard from being bypassed or forgotten: the build fails on
  code that goes around it, and a test fails for every new entity or endpoint that nobody has
  classified.

A check repeated by hand in each handler is not a guard: the next handler can miss it. Going around a
guard is a security decision, so the user approves it (Principle VII) and the reason stands next to
the code.

Rationale: a forgotten filter looks like working code. It passes review and every test its author
thought of, and shows one person another person's data.

## Technology Stack & Architecture

### Overall

- Modular monolith with relaxed module boundaries. Modules are business areas (for example
  `Orders`, `Users`). They appear as a folder and namespace in each layer project, not as separate
  projects. Cross-module calls go through the mediator or a module's public domain types; do not
  reach into another module's handlers.
- .NET Aspire (`src/Drozdimate.AppHost`) orchestrates the server and the Vite frontend. Every new
  runtime resource (connection strings, external services) is wired through the AppHost and
  service defaults. The Aspire AppHost MUST NOT create or migrate the database.
- Authentication is OpenID Connect through a server-side BFF. Keycloak runs locally (Aspire) and on
  the VPS; a corporate deployment can point the same build at Microsoft Entra ID by configuration
  alone. See "Authentication & authorization".
- Target framework: the newest .NET release, set once in `src/Directory.Build.props`
  (currently `net11.0`). Nullable reference types and XML documentation are on.

### Server projects

| Project | Contains | References |
| --- | ---  --- |
| `Drozdimate.Domain` | Aggregates, entities, value objects, enumerations, domain services | MartinDrozdik.DDD |
| `Drozdimate.Infrastructure` | `AppDomainContext`, EF configurations, value conversions, read models | Domain, MartinDrozdik.DDD.Web, EF Core SQL Server |
| `Drozdimate.Business.Api` | Request/response contracts, request validators, `*Limits` | MartinDrozdik.DDD (attributes), FluentValidation |
| `Drozdimate.Business` | Commands, queries, handlers, options, business services | Infrastructure, Business.Api |
| `Drozdimate.Server` | Host, API controllers, auth, OpenAPI, static frontend | Business |
| `Drozdimate.Domain.Tests` | Unit tests of the domain | Domain |
| `Drozdimate.Server.Tests` | Integration and smoke tests | Server |

Inside each project, code is grouped by module, then by aggregate:
`Drozdimate.Business/Orders/PromoCodes/CreatePromoCodeCommand.cs`.

### Database

- SQL Server 2022 (`Sql160`) SSDT project `db/DrozdimateDb` (solution `db/DrozdimateDb.sln`),
  default collation `Czech_100_CI_AS_KS_SC_UTF8`.
- Publish profiles: `Local.publish.xml` (database `Drozdimate`) and `Tests.publish.xml` (database
  `DrozdimateTests`, used by the integration tests). Both set `BlockOnPossibleDataLoss=True` and the `ENVIRONMENT` SQLCMD variable
  (`LOCAL`, `STAGING` or `PRODUCTION`), which `PreDeploy/EnvironmentCheck.sql` enforces.

### Frontend

| Concern | Choice |
| --- | --- |
| Build | Vite, React 19, TypeScript strict (`src/frontend`) |
| Routing | TanStack Router, code-based route tree in `src/app/router` |
| Server state | TanStack Query |
| API client | `openapi-typescript` generated types + `openapi-fetch` client |
| Forms | TanStack Form with Zod schemas (Standard Schema, no resolver package) |
| Headless components | Base UI (https://base-ui.com), styled in-house |
| Styling | SCSS with CSS Modules (`*.module.scss`); no Tailwind, no CSS-in-JS |
| Component workshop | Storybook (React + Vite) with the a11y addon |
| Tests | Vitest, React Testing Library, `@testing-library/user-event`, MSW for API mocks |
| Lint | ESLint with typescript-eslint, `react-hooks`, `jsx-a11y`; `no-explicit-any` is an error |

Global client state uses React context only for UI-wide concerns (theme, toasts, current user).
Adding a state library needs a justification and user approval (Principle VII).

## Engineering Standards

### C# coding conventions

- Declare an explicit access modifier on every type and member, including `private` fields,
  constants and nested types.
- Use file-scoped namespaces.
- Suffix async methods with `Async`. Every async operation takes a required
  `CancellationToken cancellationToken` (no default value, no `ct`/`token`) and passes it on.
- Put each attribute in its own `[ ]` on its own line.
- Put XML doc tags (`<summary>`, `</summary>`) on their own lines. Use `/// <inheritdoc />` instead
  of duplicating docs from a base type or interface.
- Prefix private fields with `_`.
- Never use `null!`. Restructure with required members, factories or initialization instead.
- Null checks use `is null` / `is not null`, not `is { }`. In a null-checking ternary the
  non-null branch comes first: `x is not null ? Use(x) : fallback`.
- Implement `IDisposable` with the full dispose pattern (`protected virtual void Dispose(bool)`).
- Respect the analyzers referenced in `Directory.Build.props` (SonarAnalyzer, StyleCop, AsyncFixer,
  missing-await). Suppressions need a comment with the reason.

### Comment style

- Comment the high-level steps of a longer method (`// Load file`, `// Verify exists`), not each
  line.
- One sentence per line. Do not wrap a sentence across lines.
- Block comment delimiters (`/**`, `*/`) go on their own lines.
- Public types and members carry XML docs that say what the member means in business terms.

### Domain layer

Value object with a validated factory and a reusable length constant:

```csharp
public class FaqQuestion : ValueObject
{
    public const int ValueMaxLength = 500;

    private FaqQuestion(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static FaqQuestion Create(string value)
    {
        var result = new FaqQuestion(value);
        Validator.Instance.ValidateAndThrowBusiness(result);
        return result;
    }

    /// <inheritdoc />
    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Value;
    }

    private sealed class Validator : AbstractValidator<FaqQuestion>
    {
        public Validator()
        {
            RuleFor(e => e.Value)
                .NotEmpty()
                .WithErrorCode("FaqQuestionCannotBeEmpty")
                .WithMessage("FAQ question cannot be empty");
            RuleFor(e => e.Value)
                .MaximumLength(ValueMaxLength)
                .WithErrorCode("FaqQuestionTooLong")
                .WithMessage($"FAQ question cannot be longer than {ValueMaxLength} characters");
        }

        public static Validator Instance { get; } = new();
    }
}
```

Aggregate root with a private constructor, a factory and a guarded behaviour method:

```csharp
public class PromoCode : IAggregateRoot<Guid>
{
    private PromoCode()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public int? MaxUses { get; private set; }

    public int CurrentUses { get; private set; }

    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    public static PromoCode CreatePictureDiscount(PromoCodeText code, Percentage percent, int? maxUses, DateTimeOffset now)
    {
        // Validate the whole new state before any instance exists
        Validator.Instance.ValidateAndThrowBusiness(new ValidatedState { /* ... */ });
        return new PromoCode { Code = code, PictureDiscountPercent = percent, MaxUses = maxUses };
    }

    public void Redeem(DateTimeOffset now)
    {
        var availability = AvailabilityAt(now);
        if (availability != PromoCodeAvailability.Available)
        {
            throw new ErrorBuilder()
                .WithCode("PromoCodeNotAvailable")
                .WithMessage($"The promo code cannot be redeemed, it is {availability.Name.Key}.")
                .BuildValidationException();
        }

        CurrentUses++;
        ConcurrencyToken = Guid.CreateVersion7();
    }
}
```

Rules:

- Ids are `Guid.CreateVersion7()` generated in the domain.
- Error codes are PascalCase and stable (`FaqQuestionTooLong`); clients and tests rely on them.
- Length and range limits are `public const` on the value object or aggregate. EF configurations,
  SQL columns and `*Limits` in Business.Api use the same numbers.
- Enumerations are `StaticEnumeration<T>` with kebab-case name keys and members declared as
  `public static readonly` fields:
  `public static readonly PromoCodeType PictureDiscount = new(new EnumerationName("picture-discount"));`
- A private parameterless constructor with valid placeholder defaults exists for EF only.
- Aggregates that can be edited concurrently carry a `Guid ConcurrencyToken` regenerated on every
  mutation.

### Business layer (commands and queries)

The command record and its handler share one file named after the command:

```csharp
public record UpdateFaqCommand(Guid Id, UpdateFaqRequest Data)
    : ICommand, IValidatedMessage<UpdateFaqCommand>, IIdRequest<Guid>, IDataRequest<UpdateFaqRequest>
{
    public AbstractValidator<UpdateFaqCommand> Validator
        => new RequestIdDataValidator<UpdateFaqCommand, Guid, UpdateFaqRequest, UpdateFaqRequestValidator>();
}

public class UpdateFaqCommandHandler(AppDomainContext context) : ICommandHandler<UpdateFaqCommand>
{
    /// <inheritdoc />
    public async Task HandleAsync(UpdateFaqCommand command, CancellationToken cancellationToken)
    {
        var entity = await context.Faqs.SingleOrDefaultAsync(e => e.Id == command.Id, cancellationToken)
            ?? throw new BusinessNotFoundException();

        entity.Update(FaqQuestion.Create(command.Data.Question), /* ... */);
    }
}
```

The pipeline the command is registered with does the rest:

```csharp
var retried = validation
    .Merge(new ExceptionTranslationPipelineIntegrator(
        e => ProjectRaces.IsLost(e) ? ProjectRaces.ToError(e) : null))
    .Merge(new RetryPipelineIntegrator(ProjectRaces.IsLost))
    .Merge<SaveChangesPipelineIntegrator<AppDomainContext>>()
    .Merge<IdempotencyPipelineIntegrator>();
```

Rules:

- Naming: `Create<X>Command`, `Update<X>Command`, `Delete<X>Command`, `<Verb><X>Command`,
  `Get<X>Query`, `Get<X>ListQuery`.
- Command handlers load tracked aggregates, call domain behaviour and return the answer. They MUST
  NOT call `SaveChangesAsync`, and they never set aggregate state directly.
- Every command is registered with a pipeline that contains
  `SaveChangesPipelineIntegrator<AppDomainContext>`, which
  saves once after the handler. Conflict errors, retries and idempotency keys are pipeline steps
  too, never code in a handler.
- Pipeline steps run in the order they are merged, from the outside in: validation, conflict error,
  retry, save, idempotency, handler. A command leaves out the steps it does not need, and keeps this
  order.
- A retried handler runs several times in one scope, so it MUST NOT keep state between calls or
  cause effects outside the database.
- A handler includes the parts of an aggregate it needs with `Include`. The domain throws when a
  part it needs is not loaded.
- Queries use `AsNoTracking()` and map entities to Business.Api models. Project with `Select` when a
  list query reads few columns from a wide table.
- Missing aggregates throw `BusinessNotFoundException` (mapped to 404 by the web layer).
- Handlers do not check whether the person may see the data; the query filters do (see "Data access
  rules"). A message carries a `UserId` only when the use case records who acted, such as the creator
  of a project or the owner of an idempotency key.
- Configuration uses MartinDrozdik.DDD.Options (`IValidatedAppOptions`) in `Business/Options`.
- Time comes from an injected `TimeProvider`.

### Business.Api layer (contracts)

```csharp
public static class FaqLimits
{
    public const int QuestionMaxLength = 500;
}

public class CreateFaqRequest
{
    public required string Question { get; set; } = string.Empty;
}

public class CreateFaqRequestValidator : AbstractValidator<CreateFaqRequest>
{
    public CreateFaqRequestValidator()
    {
        RuleFor(x => x.Question)
            .NotEmpty()
            .MaximumLength(FaqLimits.QuestionMaxLength);
    }
}

public class FaqModel
{
    public required Guid Id { get; init; }

    public required string Question { get; init; } = string.Empty;
}
```

Rules:

- Requests: `<Verb><X>Request` with a `<Verb><X>RequestValidator` in the same file.
- Responses: `<X>Model` for detail, `<X>ListModel` for list rows. Properties are `required` and
  `init`-only.
- A domain enumeration exposed on the API becomes a plain `enum <X>Model` whose members carry
  `[EnumerationName("...")]`. Each such pair gets an `EnumerationStructMappingTests` class.
- Contracts carry only primitives, other contracts and API enums.

### Web layer (controllers)

The HTTP API is built from ASP.NET Core API controllers (`AddControllers()` + `MapControllers()`).
Minimal API endpoints (`MapGet`, `MapPost`, `MapGroup`, ...) MUST NOT be used for application
endpoints.

```csharp
[Route("api/admin")]
[Authorize(Policy = Policies.Admin)]
[Tags("Administration")]
public class AdminController(IMediator mediator) : ApiControllerBase
{
    /// <summary>
    /// Gets the figures for the administration page.
    /// </summary>
    [HttpGet("summary")]
    [EndpointName("GetAdminSummary")]
    [EndpointSummary("Figures for the administration page")]
    [ProducesResponseType<AdminSummaryModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden, MediaTypeNames.Application.ProblemJson)]
    public Task<AdminSummaryModel> GetSummaryAsync(CancellationToken cancellationToken)
        => mediator.SendQuery<GetAdminSummaryQuery, AdminSummaryModel>(new GetAdminSummaryQuery(), cancellationToken);
}
```

Rules:

- One controller per module or aggregate, named `<X>Controller`, in the module's folder of
  `Drozdimate.Server` (`Drozdimate.Server/Orders/PromoCodesController.cs`). Routes are attribute
  routes under `/api/<module>`.
- Module controllers derive from `ApiControllerBase` (`[ApiController]` and the `AppUser` policy).
  A controller that must be reachable without that policy (for example `AuthController`) derives
  from `ControllerBase`, carries `[ApiController]` itself, and its XML docs say why.
- Actions call `IMediator` and nothing else. They contain no business logic and no data access.
  Exceptions are protocol work the mediator cannot do, such as authentication challenges and
  sign-out in `AuthController`.
- Actions return the Business.Api model (`Task<FaqModel>`) or `Task` for no content. Use
  `IActionResult`/`ActionResult<T>` only when one action returns several kinds of result (for
  example a redirect or a model).
- Every async action takes `CancellationToken cancellationToken` and passes it to the mediator.
- Authorization is deny-by-default (fallback policy requires an authenticated user). Anonymous
  actions opt out explicitly with `[AllowAnonymous]` and are listed in the feature's spec.
  Role-restricted controllers or actions use a named policy (`[Authorize(Policy = Policies.Admin)]`),
  never a raw role string.
- Errors are returned as RFC 9457 problem details through the MartinDrozdik.DDD.Web error handling
  middleware, including validation error codes.
- Every action has `[EndpointName]`, `[EndpointSummary]`, and a `[ProducesResponseType]` for every
  status code it can return, so the generated client types are complete. Controllers carry
  `[Tags]` to group them in the OpenAPI document.
- Endpoint routing outside the API stays as framework infrastructure and is not an application
  endpoint: `MapOpenApi`, health checks, the `/api/{**path}` 404 fallback and
  `MapFallbackToFile("index.html")`. Integration tests MAY map throwaway minimal API endpoints to
  exercise middleware.

### Authentication & authorization

OpenID Connect, authorization code flow with PKCE, in the backend-for-frontend (BFF) pattern. The
server signs the user in and holds the session in an HttpOnly cookie. Tokens never reach the
browser.

| Deployment | Identity provider |
| --- | --- |
| Local development | Keycloak container started by the Aspire AppHost |
| Own VPS | Self-hosted Keycloak |
| Corporate | Microsoft Entra ID (the organisation's tenant) |

Provider neutrality:

- The code contains no provider-specific branches. Authority, client id, client secret, scopes,
  role claim type and name claim type come from validated options (`IValidatedAppOptions`, for
  example `App:Authentication:Oidc`). Switching to Entra ID
  (`https://login.microsoftonline.com/<tenant>/v2.0`) is a configuration change.
- The application authorizes on one flat `roles` claim. Keycloak emits it through a client
  protocol mapper (realm and client roles to a top-level `roles` claim in the ID token); Entra ID
  emits it from app roles defined on the app registration. Role names are identical on both.
- A user is identified by the issuer plus subject (`iss` + `sub`). E-mail and display name are
  profile data, never keys.
- Only standard OIDC claims (`sub`, `name`, `email`, `roles`) are read. A provider-only claim
  needs a decision (Principle VII).

Server:

- Default scheme is the cookie; OpenID Connect is the challenge scheme used only by the login
  endpoint. OIDC callback paths sit under `/api/auth` (`/api/auth/signin-oidc`,
  `/api/auth/signout-callback-oidc`).
- `/api/*` requests never redirect: unauthenticated returns 401, missing role or policy returns
  403.
- BFF endpoints: `GET /api/auth/login?returnUrl=` (challenge; local return URLs only),
  `POST /api/auth/logout` (ends the cookie session and the IdP session), `GET /api/auth/me`
  (current user id, name, e-mail and roles, or 401).
- Session cookie: `HttpOnly`, `Secure`, `SameSite=Lax`, sliding expiration.
- CSRF: every `/api` request that changes state MUST carry the `X-CSRF: 1` header, which the shared
  API client sends. The server rejects such requests without it.
- The server honours forwarded headers from the Vite dev proxy and the VPS reverse proxy, so
  redirect URIs and cookies use the public origin.
- Client secrets live in user secrets or environment variables, never in committed files.

Local Keycloak:

- The AppHost runs Keycloak through the Aspire Keycloak hosting integration with a realm import
  committed under `src/Drozdimate.AppHost/keycloak/`. The realm defines the client, the roles, the
  `roles` mapper and test users. It contains development credentials only.
- The server receives the Keycloak endpoint through an Aspire reference, not a hard-coded URL.

### Data access rules

A person reaches a project only as its member. This applies to administrators too. The same pattern
applies to every later rule of this kind (Principle IX).

General guards:

- Endpoints are denied by default: the fallback policy and `ApiControllerBase` (see above).
- `AppDomainContext` hides data by default. The named EF Core query filter
  `AppDomainContext.MembershipFilterName` limits `Projects` to those the `ICurrentUser` is a member of.
  Without a signed-in person, as in a recurring task, there are none.
- Data the person may not see answers 404, exactly as data that does not exist.

Must-have guards:

- `src/BannedSymbols.txt` bans the EF Core members that get around the filters (`Set`, `Find`,
  `FromExpression`, `Database`, `IgnoreQueryFilters`). Using one is a build error (RS0030) in every
  project except the test projects, which look at the database directly.
- An approved exception is a `#pragma warning disable RS0030` around the single statement, with a
  comment that gives the reason and says what limits the data instead.
- `QueryFilterTests` fails for every `DbSet` of `AppDomainContext` without a query filter that is not
  on its list of exceptions. Each exception states its reason.
- Parts of an aggregate get no `DbSet`; they are read through their root, which has the filter.
- `ProjectMembershipTests` fails for every API endpoint that is neither in `ProjectEndpoints` nor on
  its list of endpoints without a project. For each endpoint in `ProjectEndpoints` it checks that:
  - a member is served, with the same request the other cases use;
  - an outsider gets 404 and nothing changes, even with the `admin` role;
  - a part of a foreign project is not found through a project of one's own.

A new kind of data that belongs to people gets its own filter, its own set of these tests and an
entry in this section in the same change.

### Database project conventions

```sql
CREATE TABLE [orders].[PromoCode]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,

    -- Business
    [Code]                   NVARCHAR(20)      NOT NULL CONSTRAINT [CK_PromoCode_Code] CHECK (LEN([Code]) > 0),
    [Type]                   NVARCHAR(32)      NOT NULL,

    -- Availability
    [MaxUses]                INT               NULL CONSTRAINT [CK_PromoCode_MaxUses] CHECK ([MaxUses] > 0),
    [CurrentUses]            INT               NOT NULL DEFAULT 0,

    -- Audit
    [CreatedAt]              DATETIMEOFFSET(7) NOT NULL,
    [UpdatedAt]              DATETIMEOFFSET(7) NOT NULL,

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    -- The backstop against over-redeeming under concurrent requests
    CONSTRAINT [CK_PromoCode_CurrentUses] CHECK ([CurrentUses] >= 0 AND ([MaxUses] IS NULL OR [CurrentUses] <= [MaxUses])),
);
GO

-- Basket lookup by the code the customer typed
CREATE INDEX [IX_PromoCode_Code]
    ON [orders].[PromoCode] ([Code]);
```

Rules:

- One schema per module, declared in `Security/Schemas.sql`. Do not add tables to `dbo`.
- One file per table at `<schema>/<Table>.sql`. Table names are singular PascalCase.
- Primary key `[Id] UNIQUEIDENTIFIER`; the domain supplies the value.
- Group columns under short `-- Section` comments. Every aggregate table has `CreatedAt` and
  `UpdatedAt` as `DATETIMEOFFSET(7)`.
- Enumerations are stored as `NVARCHAR(32)` name keys. Money and percentages use explicit
  `DECIMAL(p, s)`.
- Column lengths equal the domain `MaxLength` constants.
- Domain invariants that a single row can express are repeated as `CHECK` constraints as a backstop.
- Constraint and index names: `CK_<Table>_<Rule>`, `FK_<Child>_<Parent>_<Column>`,
  `IX_<Table>_<Columns>`, `UX_<Table>_<Columns>` for unique indexes. Each index has a comment
  naming the query it serves.
- Child tables reference their root with `ON DELETE CASCADE` and index the foreign key.
- Reference data, and seed data that every deployment needs, go in `PostDeploy` scripts and MUST be
  idempotent (`MERGE` or `IF NOT EXISTS`). Sample data for testing follows "Administrator seeds".

### Administrator seeds

An administrator seed creates sample data for testing when an administrator asks for it on the
Administration page.

- A seed is a command behind its own controller action with the `Policies.Admin` policy. The page
  asks for confirmation first.
- It builds its data through domain methods, never through SQL scripts, so every rule applies.
- It only adds data and MUST NOT change or delete existing data. It is all or nothing.
- It MAY run repeatedly; each run adds new data. It is available in every environment.
- Its content MUST NOT contain data of real people or customers.
- A feature that adds data to projects MUST extend the "Test Project" seed with its own situations.

Rationale: such data belongs to the person who asked for it and is created on demand, which a script
that runs on publish cannot do.

### EF Core mapping onto the domain

`AppDomainContext` derives from `DddDbContext`, registers configurations from its assembly, and
writes the audit shadow properties:

```csharp
public class AppDomainContext(DbContextOptions<AppDomainContext> options, TimeProvider timeProvider)
    : DddDbContext(options)
{
    public DbSet<Faq> Faqs { get; set; }

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDomainContext).Assembly);

        // Audit columns exist on every aggregate table but not in the domain model
        foreach (var entityType in modelBuilder.Model.GetAggregateRoots().Select(e => e.ClrType))
        {
            modelBuilder.Entity(entityType).Property<DateTimeOffset>("CreatedAt");
            modelBuilder.Entity(entityType).Property<DateTimeOffset>("UpdatedAt");
        }
    }

    /// <inheritdoc />
    protected override void OnAggregatesSave(IEnumerable<EntityEntry> entityEntries)
    {
        base.OnAggregatesSave(entityEntries);
        // Set CreatedAt/UpdatedAt from timeProvider.GetUtcNow() for Added and Modified entries
    }
}
```

One sealed configuration per aggregate or entity in `Infrastructure/Configurations`:

```csharp
public sealed class FaqConfiguration : IEntityTypeConfiguration<Faq>
{
    public void Configure(EntityTypeBuilder<Faq> builder)
    {
        builder.ToTable("Faq", "content");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id)
               .HasColumnType("uniqueidentifier")
               .ValueGeneratedNever();

        // Single-value value object: shared converter + the domain's length constant
        builder.Property(x => x.Question)
               .HasConversion(FaqQuestionConversion.Converter)
               .HasMaxLength(FaqQuestion.ValueMaxLength)
               .IsRequired();

        // Multi-value value object: complex property mapped to prefixed columns
        builder.ComplexProperty(x => x.Answer, answer =>
        {
            answer.Property(a => a.Markdown).HasColumnName("AnswerMarkdown").HasMaxLength(FaqAnswer.MarkdownMaxLength).IsRequired();
            answer.Property(a => a.Html).HasColumnName("AnswerHtml").HasMaxLength(FaqAnswer.HtmlMaxLength).IsRequired();
        });

        builder.Property(x => x.Visibility)
               .HasConversion(EnumerationConversion<Visibility>.Converter)
               .HasMaxLength(EnumerationConversion<Visibility>.MaxLength)
               .IsRequired();
    }
}
```

Conversions live in `Infrastructure/Conversions`, one `internal static` class per value object:

```csharp
internal static class FaqQuestionConversion
{
    public static ValueConverter<FaqQuestion, string> Converter { get; } = new(
        question => question.Value,
        value => FaqQuestion.Create(value));
}
```

Child collections are owned by the root and loaded with it:

```csharp
builder.HasMany(x => x.Items)
       .WithOne()
       .HasForeignKey("PaymentId")
       .IsRequired()
       .OnDelete(DeleteBehavior.Cascade);

builder.Navigation(x => x.Items)
       .UsePropertyAccessMode(PropertyAccessMode.Field)
       .AutoInclude();
```

Rules:

- `ValueGeneratedNever()` on every key; the domain creates ids.
- Single-value value objects use a `ValueConverter` (add `ConverterNullable` for optional ones).
  Multi-value value objects use `ComplexProperty`; optional ones call `IsRequired(false)`.
- All `StaticEnumeration<T>` properties use the generic `EnumerationConversion<T>`.
- Foreign keys to the parent are shadow properties; the domain does not hold parent ids on children.
- Computed domain members are `Ignore()`d explicitly.
- Concurrency tokens use `IsConcurrencyToken()`.
- No EF attributes or EF types in the domain project.
- Follow the `dotnet-data:optimizing-ef-core-queries` guidance for list queries (no N+1, no
  tracking on reads).

### Server tests

- `Drozdimate.Domain.Tests`: plain xUnit v3 unit tests. Value object tests cover accepted input,
  rejected input (`Assert.ThrowsAny<BusinessRuleException>`), normalisation (trim, case) and
  equality (`EqualityAssert.TestEqualityComparer` + `TestEqualityOperators<ValueObject>`). Aggregate
  tests cover each factory and behaviour, including the rejected transitions.
- `Drozdimate.Server.Tests`: integration tests through a project `TestedAppBuilder<Program>`
  subclass pointing at the Tests database.
  - One `[Theory]` per controller drives `EndpointSmokeTester` with every action and
    `AcceptableCodes = [HttpStatusCode.Unauthorized]` (and `Forbidden` for a user without the role).
  - Success, edge and failure tests call the HTTP API (`PostJsonAsync`, `GetJsonAsync`, ...) and
    assert on the response and on persisted state read through `GetScopedService<AppDomainContext>()`.
  - Validation failures assert the problem-details error code.
  - Tests authenticate with `WithUserAndRoles` or `WithClaimsPrincipal`, never against a real
    identity provider. Anonymous calls expect 401, calls with the wrong role expect 403, and calls
    for data of other people expect 404 (see "Data access rules").
  - Tests read stored projects through `AllProjects()`, because nobody is signed in outside a request.
  - State-changing requests in tests send the `X-CSRF` header; one test per controller checks
    that a request without it is rejected.
  - Use `WithFakeTime` for time-dependent behaviour and `RunRecurringTaskAsync<T>` for recurring
    tasks.
  - Each test removes the data it created, or uses unique data, so tests can run in any order.
  - Required base suites: `WebApplicationSmokeTests`, `OpenApiSmokeTests`, `ErrorHandlingTests`,
    `SqlDbContextIntegrationTests<AppDomainContext>`, one `EnumerationStructMappingTests` per API
    enum, one `RecurringTaskSmokeTests` per recurring task.
- Test names are snake_case sentences (`PUT_stores_the_answer_as_markdown_and_rendered_html`), test
  classes end in `Tests`, and bodies use `// Arrange`, `// Act`, `// Assert`.
- Every `TestedApp` is disposed (`await using var app = ...Build();`).

### Frontend structure

```
src/
├── app/            # providers, router (route tree), config
├── features/
│   └── <feature>/
│       ├── api/        # query keys, TanStack Query hooks, DTO -> view model mapping
│       ├── components/ # feature-specific components
│       ├── hooks/
│       ├── pages/      # route components
│       ├── types/
│       └── index.ts    # the only file other code may import from
├── components/
│   ├── ui/         # generic design-system components (Button, Dialog, Field, Table, ...)
│   └── layout/     # app shell, page layouts
├── hooks/          # shared hooks
├── lib/            # api client, error handling, utilities
├── styles/         # tokens, mixins, breakpoints, reset, global typography
└── assets/
```

- A feature imports another feature only through its `index.ts`. `components/ui` never imports
  from `features/`.
- Code moves to a shared folder when a second consumer appears, not before.
- Components are function components. Logic beyond presentation goes into hooks or plain functions
  that can be tested without rendering.
- Avoid `useEffect` for derived state, data fetching or event responses. Use derived values, event
  handlers, TanStack Query and router loaders.
- Do not add `useMemo`, `useCallback` or `React.memo` without a measured or explained reason.
- Never mutate state. List keys are stable ids, never array indexes for lists that can change.
- Prefer composition and slots (`children`, compound components following Base UI parts) over
  boolean-prop matrices. More than three boolean props on one component is a design smell to
  discuss.

### Frontend API layer

- `src/lib/api/schema.d.ts` is generated by `openapi-typescript` from the server's OpenAPI
  document; an npm script regenerates it. Never edit it by hand.
- `src/lib/api/client.ts` creates the single `openapi-fetch` client with the base URL, credentials
  and the shared error handling.
- Components never call `fetch` or the client directly. Each feature's `api/` folder exposes
  TanStack Query hooks (`useFaqList`, `useUpdateFaq`) and query keys.
- Every call checks the error result. Problem details are converted into one typed `ApiError` and
  surfaced through the shared notification and form-error mechanisms.
- The client sends cookies (`credentials: 'same-origin'`) and the `X-CSRF: 1` header on every
  request. It never stores or reads tokens.
- 401 responses are handled once, centrally: a full-page navigation to
  `/api/auth/login?returnUrl=<current path>`. 403 shows a permission message.
- The current user comes from `GET /api/auth/me` through one shared `useCurrentUser` query.
  Protected routes check it in TanStack Router `beforeLoad`. Role checks in the UI only hide or show
  controls; the server enforces access.
- The Vite dev proxy forwards `/api` with the browser's host headers, so the dev app, the API and
  the OIDC callbacks share one origin.
- Map DTOs to view models only when the view needs a different shape; otherwise use the generated
  types directly.
- Mutations invalidate or update the affected queries; server data is never copied into
  `useState` or context.

### Forms and client validation

- Forms use TanStack Form with a Zod schema per form, passed directly as the form's validator.
  Limits in the schema match the server's `*Limits` constants; the server remains authoritative.
- One `useAppForm` hook, built with `createFormHook` in `src/lib/forms`, binds the
  `components/ui` field components (text field, checkbox, switch, select, ...). Feature forms use
  `useAppForm` and its bound fields; they do not wire value, change and error props by hand.
- Exception, quick editing: where people change many entries one after another, a value in a list row
  MAY be edited in place with `InlineEdit`, `InlineInput` or a comparable reviewed component instead
  of a TanStack form. This covers one value, or a few that are only valid together, such as the three
  numbers of an estimate. All of these apply:
  - It is stored when the input is left or Enter is pressed, and Escape restores the stored value.
  - It is checked with the same Zod schema or reader and the same limits as a form would use.
  - Text that is refused or could not be stored stays on the screen with the reason.
  - Everything else, including the details that unfold below a row, uses `useAppForm`.
- Field components render label, description, error and ARIA state through Base UI `Field` parts.
  TanStack Form owns values, touched state and validation.
- Default values are fully typed; field names are never built from strings at runtime.
- Async field validation (for example uniqueness checks) uses the built-in debounce, and the
  server still re-validates on submit.
- Server validation errors (problem details) are returned from the submit handler as field errors
  by property name, with a form-level message for the rest.
- Submit buttons are disabled and show progress while a mutation is pending, to prevent duplicate
  submissions.

### Error handling and feedback

- Every async operation renders explicit loading, error, empty and success states.
- Errors are never swallowed. Each failure produces visible feedback: an inline error for forms and
  sections, a toast (Base UI Toast) for background or global actions.
- Destructive or irreversible actions require a confirmation dialog.
- Route-level and app-level React Error Boundaries isolate rendering failures and offer a retry.

### Design system (Neo-Brutalist)

Reference: https://dribbble.com/shots/26102599-Neo-Brutalism-Fintech-UI. Simple Neo-Brutalism:
flat surfaces, thick solid borders, hard offset shadows without blur, strong contrast, saturated
accents, bold type, little or no radius.

Tokens:

- All colors, typography, spacing, border widths, shadows, radii, z-indexes and motion durations
  are CSS custom properties defined in `src/styles/tokens`. Components never contain raw values
  (hex colors, sizes, font names).
- Two tiers: palette tokens (`--palette-yellow-400`) and semantic tokens (`--color-surface`,
  `--color-text`, `--color-primary`, `--color-border`, `--color-danger`, `--shadow-offset`,
  `--border-width`). Components use semantic tokens only.
- Themes override semantic tokens under a `[data-theme="..."]` selector. One theme ships first.
- Spacing and typography follow fixed scales (`--space-1` ... `--space-8`, `--font-size-xs` ...
  `--font-size-3xl`).
- SCSS variables and maps are for build-time values only (breakpoints, mixin parameters). Runtime
  design values stay in CSS custom properties so theming works.

Units:

- All lengths use relative units: `rem` for tokens (spacing, type, borders, shadows, radii, focus
  rings, control and icon sizes), `em` or `rem` in media and container queries, `%`, `ch`,
  `vw`/`vh`/`dvh`/`svh` and `fr` for layout. Line heights are unitless.
- `px` is forbidden in every style file and token, including borders, shadows, focus rings,
  breakpoints and media queries. `0` needs no unit. SVG `viewBox` and path coordinates are not
  CSS lengths and are exempt.
- Stylelint enforces the rule (`unit-disallowed-list: ['px']` for all `.scss` files).

Rationale: relative units follow the user's font-size setting and zoom, so the whole interface
scales together and stays proportional.

SCSS:

- Each component has its own `Component.module.scss` next to `Component.tsx`.
- Global styles are limited to reset, tokens, base typography and truly global rules.
- Shared Neo-Brutalist mixins live in `src/styles/mixins` (for example `brutal-surface`,
  `brutal-interactive`, `focus-ring`). Components compose them instead of repeating border and
  shadow declarations.
- Nesting depth is at most three levels. `!important` and inline `style` for visual styling are
  forbidden except for values computed at runtime.

Visual rules:

- One border width token and one shadow offset pattern used consistently.
- Every interactive element has distinct hover, active (pressed into its shadow), focus-visible and
  disabled styles.
- Typography hierarchy is deliberate: a small set of sizes and weights defined by tokens.
- No decorative elements without a functional or visual purpose.

### Accessibility

- Semantic HTML first; ARIA only where native semantics are insufficient.
- Every interactive element is keyboard operable with a visible focus indicator.
- Inputs and icon-only controls have accessible labels.
- Text and essential UI meet WCAG 2.2 AA contrast. Information is never conveyed by color alone.
- Animations respect `prefers-reduced-motion`.
- Dialogs, menus and popovers manage focus (Base UI provides this; do not break it).
- Storybook's a11y addon runs on every story; violations are fixed or justified.

### Responsive design

- Mobile-first, with breakpoints defined once in `src/styles/breakpoints` and used through a mixin.
- No fixed widths without a specific reason. No horizontal page overflow at any breakpoint.
- Breakpoints, sizes and spacing use relative units only (see Design system, Units); never `px`.
- Tables and complex layouts define their small-screen behaviour explicitly (stacked cards,
  horizontal scroll container, or column hiding).
- Key workflows are checked at mobile, tablet and desktop widths before a feature is done.

### Breadcrumbs

- Every page of the signed-in application MUST have breadcrumbs. Its route declares its own crumb (icon and text) in
  `staticData.breadcrumb`; parent crumbs follow from the route tree.
- The application shell shows the breadcrumbs. Pages MUST NOT render their own, nor a separate back link above the
  heading. Ways out of an error, such as "Go to your projects", are not affected.
- `'none'` is for pages outside the application, such as sign-in errors. `'inherited'` is for index routes and
  redirects. A new `'none'` needs the user's approval.

### Project settings

- A setting of a project MUST stand on the settings page of its topic, or on a new one. The entry of a page in
  `settingsPages` gives it its heading, its menu entry, its crumb and its card on the Settings overview.
- A settings page MUST offer "Use default", or "Use defaults" when it has several settings. The action fills in the
  values of a new project, stores nothing before "Save", and is unavailable while the fields already hold them.
- The defaults stand in the server's `*Limits` and are repeated in the feature's `limits.ts`.
- Values without a default, such as the project name, and pages for reading only are exempt from "Use default".

### Numbers

- A number for a reader MUST be shown with `formatNumber` of `src/lib/numbers`, directly or through a
  function that knows its decimals, such as those in `effort.ts`. The language of the app decides
  about separators, never the browser.
- An input field for a number shows it without thousands separators, and reads typed text with
  `parseDecimal`. A number that is typed with thousands separators is refused, never corrected.
- Lint reports every other way to turn a number into text. Numbers that are not for readers, such as
  ids and CSS values, use `plainNumber`.

### Frontend tests

- Vitest with React Testing Library and user-event; MSW mocks the API at the network level.
- Test hooks and functions that contain logic, form validation and submission, API error handling,
  and the interaction states of `components/ui` components.
- Query elements by role and label, not by class name or test id, unless no accessible handle
  exists.

## Development Workflow & Quality Gates

Feature flow (with Spec Kit):

1. Specify and clarify. Open questions go to the user (Principle VII).
2. Plan. The plan passes the Constitution Check below.
3. Database: change the SQL project, then ask the user to publish (Principle III) and wait.
4. Domain with unit tests.
5. Infrastructure mapping, Business.Api contracts, commands and queries, endpoints, integration
   tests including auth tests.
6. Regenerate the frontend API types.
7. UI components and Storybook stories; ask the user to review them (Principle V) and wait.
8. Feature pages, hooks and frontend tests.
9. Gates: `dotnet build` with no new warnings, `dotnet test` green, `npm run lint`, `npm run build`
   and `npm run test` green.

Constitution Check for every plan:

- [ ] Business rules live in domain types; aggregates cannot become invalid.
- [ ] Every write is a command, every read is a query; API contracts are separate types.
- [ ] Schema changes are in the SQL project; the plan contains a user publish checkpoint.
- [ ] Unit tests for new domain types; integration tests for every endpoint with success, edge,
      failure and auth cases.
- [ ] Endpoints are API controller actions, not minimal APIs.
- [ ] Every action has a named policy or an explicit `[AllowAnonymous]`; no provider-specific
      auth code; new roles exist in the Keycloak realm import and are documented for Entra ID.
- [ ] Every access rule has a general guard and must-have guards; new entities have a query filter or
      a stated reason, and new endpoints are in the membership tests (Principle IX).
- [ ] Needed UI components are listed, with Storybook and a review checkpoint before pages.
- [ ] Styles and tokens use relative units only; no `px` anywhere in styles.
- [ ] Every new page declares its breadcrumb; the plan lists text, icon and parent.
- [ ] Every new project setting has a settings page with "Use default"; the plan names the page and the default.
- [ ] Numbers for readers have the shared number format; new number fields read typed text with
      `parseDecimal`.
- [ ] Frontend uses generated API types, TanStack Query, no `any`, no business rules in components.
- [ ] Open decisions are listed as questions for the user, not assumed.

## Governance

- This constitution overrides other project guidance. `CLAUDE.md`, specs and plans MUST NOT
  contradict it; on conflict, the constitution wins until amended.
- Amendments go through `/speckit-constitution`, need the user's approval, and record a new
  version and date below.
- Versioning follows semantic versioning: MAJOR for removed or redefined principles, MINOR for new
  principles or materially expanded sections, PATCH for clarifications and wording.
- Every plan runs the Constitution Check. A deviation is allowed only when the plan names the
  principle, explains why, and the user approves it.
- Reviews (human or `/code-review`) check changes against these principles.

**Version**: 1.11.0 | **Ratified**: 2026-12-17 | **Last Amended**: 2026-12-30
