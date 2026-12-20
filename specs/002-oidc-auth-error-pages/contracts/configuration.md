# Contract: Configuration

**Feature**: `002-oidc-auth-error-pages`

Options classes live in `Drozdimate.Server/Authentication/` and use `IValidatedAppOptions`
(MartinDrozdik.DDD.Options). A missing or invalid value fails at startup.

## `App:Authentication:Oidc` (`OidcOptions`)

| Key | Required | Default | Validation | Local (AppHost) | Entra ID |
| --- | --- | --- | --- | --- | --- |
| `Authority` | yes | none | absolute URI | `{keycloak endpoint URL}/realms/drozdimate` (https://localhost:8180 when the ASP.NET dev certificate is trusted) | `https://login.microsoftonline.com/<tenant-id>/v2.0` |
| `ClientId` | yes | none | not empty | `drozdimate-web` | Application (client) ID |
| `ClientSecret` | yes | none | not empty | `drozdimate-dev-secret` (parameter `oidc-client-secret`) | user secrets / env var |
| `Scopes` | no | `["openid", "profile", "email"]` | contains `openid` | default | default |
| `NameClaimType` | no | `name` | not empty | default | default |
| `RoleClaimType` | no | `roles` | not empty | default | default |
| `RequireHttpsMetadata` | no | `true` | n/a | `false` | default |

## `App:Authentication:Session` (`SessionOptions`)

| Key | Default | Validation |
| --- | --- | --- |
| `IdleTimeout` | `08:00:00` | between 5 minutes and 7 days |

## Sources per environment

| Environment | Source |
| --- | --- |
| Local (Aspire) | Environment variables set by the AppHost (`App__Authentication__Oidc__*`) |
| Server alone (`dotnet run`) | `dotnet user-secrets` on `Drozdimate.Server` (documented in quickstart) |
| Testing | `ServerAppBuilder.WithOption<OidcOptions>(...)` dummy values; no provider is contacted |
| VPS / corporate | Environment variables or a secret store. Never committed files (FR-026) |

## Provider requirements (any OIDC provider)

- Authorization code flow with PKCE (S256) and a confidential client.
- The ID token contains `sub`, `email`, `name` (optional) and a flat `roles` array with the values
  `user` / `admin`.
- RP-initiated logout (`end_session_endpoint`) accepting `client_id` and
  `post_logout_redirect_uri`.
- Redirect URI `https://<public host>/api/auth/signin-oidc` and post-logout URI
  `https://<public host>/api/auth/signout-callback-oidc` registered.
