# Contract: HTTP API

**Feature**: `002-oidc-auth-error-pages`

All responses with a 4xx/5xx status under `/api` are RFC 9457 problem details
(`application/problem+json`) and include `traceId`. `/api` never answers with a redirect, except
the browser-navigation endpoints marked **(navigation)**, which the browser opens directly.

## Cross-cutting rules

| Rule | Behaviour | FR |
| --- | --- | --- |
| No session | 401 problem details | FR-003 |
| Session without the required role | 403 problem details | FR-003, FR-011 |
| Fallback policy | `Policies.SignedIn` on every endpoint without its own metadata (constitution deny-by-default) | FR-001 |
| `/api` route group | `Policies.AppUser` (signed in + `user`) on every module endpoint; `/api/auth` is mapped outside it | FR-011 |
| Authorization metadata | Every endpoint has a policy or `AllowAnonymous()`; a test fails otherwise | SC-004 |
| CSRF | POST/PUT/PATCH/DELETE under `/api` without `X-CSRF: 1` → 400, `code: "CsrfHeaderMissing"`, the message under `errors["X-CSRF"]` | FR-008 |
| Unknown `/api/**` | Anonymous: 401. Without `user`: 403. Signed in with `user`: 404 | Edge case "unknown data address" |
| Unexpected failure | 500. `detail` is generic outside Development. `traceId` is the reference code and is logged | FR-032 |
| Database unreachable | 503 with `Retry-After: 5` | US4-6 |

## Endpoints

### `GET /api/auth/login?returnUrl={path}` **(navigation)**

- Name: `Login`. Auth: `AllowAnonymous`. Included in OpenAPI with `302` responses, as the
  constitution requires for every endpoint. The API client never calls it; the browser navigates
  to it.
- `returnUrl`: optional. Used only when it is a local path (starts with `/`, not `//` or `/\`).
  Otherwise `/`.

| Situation | Response |
| --- | --- |
| Not signed in | 302 to the provider's authorization endpoint (code + PKCE) |
| Already signed in | 302 to `returnUrl` |
| Provider metadata unreachable | 302 `/sign-in-failed?reason=provider-unreachable` |

### `GET|POST /api/auth/signin-oidc` **(navigation, handled by the OIDC handler)**

The provider's return address. Not an endpoint in the routing table. It is reached without a
session, and the CSRF check does not apply: the provider's cross-site `form_post` carries no
`X-CSRF` header, and the authentication middleware consumes the request before the CSRF
middleware runs (research R-11).

| Situation | Response |
| --- | --- |
| Valid code, `RecordSignInCommand` succeeds | Session cookie set; 302 to the stored `returnUrl` |
| `error=access_denied` | 302 `/sign-in-failed?reason=cancelled` |
| Other provider error, bad state/nonce | 302 `/sign-in-failed?reason=provider-error` |
| `UserEmailInvalid` (missing, malformed or too long) | 302 `/sign-in-failed?reason=email-missing`, no record, no cookie |
| `UserEmailTaken` | 302 `/sign-in-failed?reason=email-taken`, no record change, no cookie |

### `GET /api/auth/signout-callback-oidc` **(navigation, handled by the OIDC handler)**

302 to `/`.

### `POST /api/auth/logout`

- Name: `Logout`. Auth: `AllowAnonymous`. CSRF header required.
- Request body: none.
- `200 LogoutModel { signOutUrl: string }`: the session cookie is cleared. `signOutUrl` is the
  provider's end-session URL with `client_id` and `post_logout_redirect_uri`, or `/` when provider
  metadata is unreachable.
- `400` when `X-CSRF` is missing.

### `GET /api/auth/me`

- Name: `GetCurrentUser`. Auth: `Policies.SignedIn` (no role needed, so the "no access" page can
  read the roles).
- Dispatches `GetCurrentUserQuery` (research R-18).
- `200 CurrentUserModel { id, email, displayName?, roles[] }`. E-mail and name come from the
  user row, roles from the session.
- `401` when there is no session.
- `404` when the session's user row no longer exists; the frontend starts sign-in, as for 401.

### `GET /api/admin/summary`

- Name: `GetAdminSummary`. Auth: `Policies.Admin`.
- `200 AdminSummaryModel { userCount }`.
- `401` without a session, `403` without `user` or without `admin`, `503` when the database is
  unreachable.

## Outside `/api`

| Path | Auth | Behaviour |
| --- | --- | --- |
| `/health`, `/health/live`, `/health/ready` | `AllowAnonymous` | Health checks (Aspire probe) |
| `/openapi/v1.json` | `AllowAnonymous`, Development only | API description |
| Static files (`/assets/*`, fonts, `favicon.svg`) | anonymous (served before authorization) | No user data |
| Any other path | `AllowAnonymous` | `index.html` (SPA shell). The SPA performs the sign-in redirect |

## Test matrix (FR-038, FR-039)

| Endpoint | Anonymous | Signed in, no roles | `user` | `user` + `admin` | No CSRF header |
| --- | --- | --- | --- | --- | --- |
| `GET /api/auth/login` | 302 IdP | 302 returnUrl | 302 returnUrl | 302 returnUrl | n/a |
| `POST /api/auth/logout` | 200 | 200 | 200 | 200 | 400 |
| `GET /api/auth/me` | 401 | 200 (roles `[]`) | 200 | 200 | n/a |
| `GET /api/admin/summary` | 401 | 403 | 403 | 200 | n/a |
| `GET /api/does-not-exist` | 401 | 403 | 404 | 404 | n/a |
| `GET /health` | 200 | | | | |
| `GET /some/spa/route` | 200 HTML | | | | |
