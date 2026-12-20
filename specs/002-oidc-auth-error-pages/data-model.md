# Data Model: Sign-In, Roles and Error Pages

**Feature**: `002-oidc-auth-error-pages` | **Date**: 2026-12-20 | **Plan**: [plan.md](./plan.md)

Module: **Users** (namespace `Drozdimate.*.Users`, SQL schema `users`).

## Domain

### `User` (aggregate root, `Drozdimate.Domain/Users/User.cs`)

A person who has signed in at least once.

| Member | Type | Rules |
| --- | --- | --- |
| `Id` | `Guid` | `Guid.CreateVersion7()`, set by the domain |
| `Identity` | `ExternalIdentity` | Required. Never changes after creation |
| `Email` | `EmailAddress` | Required. Unique across users (enforced by the handler and `UX_User_Email`) |
| `DisplayName` | `DisplayName?` | Optional |
| `FirstSignInAt` | `DateTimeOffset` | UTC. Set once by `Register` |
| `LastSignInAt` | `DateTimeOffset` | UTC. `>= FirstSignInAt`, never moves backwards |
| `ConcurrencyToken` | `Guid` | Regenerated on every mutation |

Behaviour:

- `static User Register(ExternalIdentity identity, EmailAddress email, DisplayName? displayName, DateTimeOffset now)`
  sets `FirstSignInAt = LastSignInAt = now`.
- `void RecordSignIn(EmailAddress email, DisplayName? displayName, DateTimeOffset now)`:
  - replaces e-mail and display name with what the provider reports now; a missing name clears
    the stored one;
  - sets `LastSignInAt = max(LastSignInAt, now)`, so a late, out-of-order completion cannot move
    it back;
  - regenerates `ConcurrencyToken`.

E-mail uniqueness spans aggregates, so the domain cannot enforce it alone. `RecordSignInCommand`
checks it and the unique index is the backstop (research R-07).

### `ExternalIdentity` (value object)

How the identity provider names the person. Equality is ordinal (case-sensitive) on both parts.

| Part | Rules |
| --- | --- |
| `Issuer` | Required, absolute URI, max `IssuerMaxLength = 300` |
| `Subject` | Required, max `SubjectMaxLength = 255`, kept exactly as sent |

A violation is the library's `InvalidObject` code, with the message under `Issuer` or `Subject`.

### `EmailAddress` (value object)

| Rule |
| --- |
| Trimmed, then lower-cased (invariant culture), so `Jan@x.cz` equals `jan@x.cz` |
| Not empty |
| Valid format (FluentValidation `EmailAddress()`) |
| Max `ValueMaxLength = 254` |

Every violation is code `UserEmailInvalid` (`EmailAddress.InvalidErrorCode`), with the rule's message under `Value`.

### `DisplayName` (value object, optional)

| Rule |
| --- |
| `CreateOptional(string?)`: null or whitespace → no name (`null`) |
| Trimmed. Longer than `ValueMaxLength = 200` → cut to 200 (a provider name never blocks sign-in) |
| `Create(string)` (strict, for future use) rejects empty or too long: `InvalidObject`, the message under `Value` |

### Business errors used by sign-in

| Code | Raised when | Sign-in failure reason |
| --- | --- | --- |
| `UserEmailInvalid` | E-mail claim missing, blank, not an address, or longer than 254 characters | `email-missing` |
| `UserEmailTaken` | Another user (different issuer + subject) holds the e-mail | `email-taken` |
| any other code (`InvalidObject` for a bad issuer or subject, unexpected) | Malformed token data | `provider-error` |

The sign-in event reads one thing: `BusinessRuleException.Code`. MartinDrozdik.DDD keeps one code per error, on
the exception, and puts each message under its property in the details. It drops the `ErrorCode` of a
FluentValidation failure, so a code that a caller reacts to belongs to the whole error, not to one rule.
`RecordSignInRequestValidator` leaves the e-mail to the domain for this reason. Its own failures, like those of the
mediator's validation pipeline, are `InvalidObject`. No code is parsed out of a message.

## Database (`db/DrozdimateDb`)

`Security/Schemas.sql` gains `CREATE SCHEMA [users];`.

`users/User.sql`:

| Column | Type | Notes |
| --- | --- | --- |
| `Id` | `UNIQUEIDENTIFIER NOT NULL PRIMARY KEY` | Supplied by the domain |
| `Issuer` | `NVARCHAR(300) COLLATE Latin1_General_100_BIN2 NOT NULL` | `CK_User_Issuer` `LEN > 0` |
| `Subject` | `NVARCHAR(255) COLLATE Latin1_General_100_BIN2 NOT NULL` | `CK_User_Subject` `LEN > 0` |
| `Email` | `NVARCHAR(254) NOT NULL` | Database default collation (case-insensitive). `CK_User_Email` `LEN > 0` |
| `DisplayName` | `NVARCHAR(200) NULL` | |
| `FirstSignInAt` | `DATETIMEOFFSET(7) NOT NULL` | |
| `LastSignInAt` | `DATETIMEOFFSET(7) NOT NULL` | `CK_User_SignInOrder` `LastSignInAt >= FirstSignInAt` |
| `CreatedAt`, `UpdatedAt` | `DATETIMEOFFSET(7) NOT NULL` | Audit, written by `AppDomainContext` |
| `ConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | |

Indexes:

- `UX_User_Issuer_Subject` on `(Issuer, Subject)`, unique: how sign-in finds the person, and the
  guard against duplicate records from simultaneous first sign-ins.
- `UX_User_Email` on `(Email)`, unique: e-mail lookup by people and later features, and the
  backstop for e-mail uniqueness. The column's case-insensitive collation makes the index
  case-insensitive even before the domain lower-cases values.

`Issuer` and `Subject` use a binary collation because identity providers treat subjects as
case-sensitive (Entra ID subjects are base64url). Under the database's case-insensitive default,
two subjects differing only in case would collide.

## EF Core mapping (`Drozdimate.Infrastructure`)

- `AppDomainContext.Users` (`DbSet<User>`).
- `Configurations/Users/UserConfiguration.cs`:
  - `ToTable("User", "users")` and `ValueGeneratedNever()` on `Id`.
  - `ComplexProperty(Identity)` maps to the columns `Issuer` and `Subject`, with the domain max
    lengths.
  - `Email` uses `EmailAddressConversion` with max length 254.
  - `DisplayName` uses `DisplayNameConversion.ConverterNullable` with max length 200.
  - `ConcurrencyToken` is marked with `IsConcurrencyToken()`.
- `Conversions/Users/EmailAddressConversion.cs` and `DisplayNameConversion.cs`.
- `Databases/SqlUniqueViolation.cs`: recognises SQL errors 2601/2627 and returns the index name
  (`UX_User_Issuer_Subject` or `UX_User_Email`).

## Business.Api contracts (`Drozdimate.Business.Api/Users`)

```text
UserLimits             IssuerMaxLength = 300, SubjectMaxLength = 255,
                       EmailMaxLength = 254, DisplayNameMaxLength = 200

RecordSignInRequest    Issuer (string), Subject (string), Email (string?), DisplayName (string?)
  + RecordSignInRequestValidator
                       Issuer/Subject not empty, within limits (InvalidObject);
                       the e-mail is checked by the domain (UserEmailInvalid)

CurrentUserModel       Id (Guid), Email (string), DisplayName (string?), Roles (string[])

AdminSummaryModel      UserCount (int)
```

`RecordSignInRequest` is not an HTTP contract. It is the input of a command invoked by the
sign-in event, so it never appears in the OpenAPI document.

## Business (`Drozdimate.Business/Users`)

| Use case | Type | Returns | Notes |
| --- | --- | --- | --- |
| `RecordSignInCommand(RecordSignInRequest Data)` | command | `Guid` user id | Upsert with the race handling in research R-07. Time from `TimeProvider` |
| `GetCurrentUserQuery(Guid Id, IReadOnlyList<string> Roles)` | query | `CurrentUserModel` | `AsNoTracking()` read by `User.Id`; e-mail and name from the row, roles passed in from the session. Missing row → `BusinessNotFoundException` (research R-18) |
| `GetAdminSummaryQuery` | query | `AdminSummaryModel` | `AsNoTracking().CountAsync()`. Backs the admin placeholder page |

## Session (cookie, not stored)

| Claim | Source | Used for |
| --- | --- | --- |
| `iss` | ID token issuer | Diagnostics, logging |
| `sub` | ID token | Diagnostics, logging |
| `name` | ID token (optional) | Logging. `/me` reads the name from the row |
| `email` | ID token, normalised | Logging. `/me` reads the e-mail from the row |
| `roles` (0..n) | ID token, only `user` and `admin` (`AppRoles.Known`); Keycloak's built-in roles are dropped | Policies; passed to `GetCurrentUserQuery` |
| `drozdimate:user_id` | `RecordSignInCommand` result | `GetCurrentUserQuery` id |

The identity's name claim type is `name` and its role claim type is `roles`, both from options.
Lifetime: sliding, 8 hours idle (`App:Authentication:Session:IdleTimeout`).

## Frontend view types

| Type | Shape | Source |
| --- | --- | --- |
| `CurrentUser` | generated `CurrentUserModel` | `GET /api/auth/me` |
| `ApiError` | `{ status, code?, title?, referenceCode? }` | problem details from any failed call (`traceId` → `referenceCode`) |
| `SignInFailureReason` | `'cancelled' \| 'provider-error' \| 'provider-unreachable' \| 'email-missing' \| 'email-taken'` | `/sign-in-failed?reason=` (unknown → `provider-error`) |
| `ForbiddenError` | `Error` subclass | thrown by role guards |
