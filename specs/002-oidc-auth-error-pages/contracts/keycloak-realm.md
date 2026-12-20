# Contract: Local Keycloak (realm, theme, orchestration)

**Feature**: `002-oidc-auth-error-pages`

Checked automatically by `KeycloakRealmTests` (FR-042) and the theme drift test (research R-05).

## Files

```text
src/Drozdimate.AppHost/keycloak/
├── README.md                          # what is here, dev credentials, how to reset
├── realms/
│   └── drozdimate-realm.json          # imported on first start
└── themes/
    └── drozdimate/
        └── login/
            ├── theme.properties       # parent=keycloak.v2, styles=<parent styles> css/drozdimate.css
            ├── messages/messages_en.properties   # optional: loginTitle "Sign in to Drozdimate"
            └── resources/
                ├── css/drozdimate.css
                ├── fonts/SpaceGrotesk-VariableFont_wght.ttf (+ OFL.txt)
                └── img/bird.svg
```

## Realm `drozdimate`

| Setting | Value |
| --- | --- |
| `realm` / `enabled` | `drozdimate` / `true` |
| `displayName` | `Drozdimate` |
| `loginTheme` | `drozdimate` |
| `registrationAllowed` | `false` |
| `loginWithEmailAllowed` | `true` |
| `duplicateEmailsAllowed` | `false` |
| `resetPasswordAllowed`, `rememberMe`, `verifyEmail` | `false` |
| `sslRequired` | `external` (HTTP allowed on localhost) |

### Roles

| Role | Description | Default for new accounts |
| --- | --- | --- |
| `user` | May use Drozdimate | Yes, via the `default-roles-drozdimate` composite |
| `admin` | May open administrator pages | No |

### Client `drozdimate-web`

| Setting | Value |
| --- | --- |
| `protocol` | `openid-connect` |
| `publicClient` | `false` |
| `secret` | `drozdimate-dev-secret` (development only; the AppHost passes the same value) |
| `standardFlowEnabled` | `true` |
| `implicitFlowEnabled`, `directAccessGrantsEnabled`, `serviceAccountsEnabled` | `false` |
| `attributes.pkce.code.challenge.method` | `S256` |
| `redirectUris` | `http://localhost:5173/api/auth/signin-oidc`, `https://localhost:7504/api/auth/signin-oidc` |
| `attributes.post.logout.redirect.uris` | `http://localhost:5173/api/auth/signout-callback-oidc##https://localhost:7504/api/auth/signout-callback-oidc` |
| `webOrigins` | `+` |

Protocol mapper `roles`:

| Field | Value |
| --- | --- |
| `protocolMapper` | `oidc-usermodel-realm-role-mapper` |
| `config.claim.name` | `roles` |
| `config.multivalued` | `true` |
| `config.jsonType.label` | `String` |
| `config.id.token.claim` / `access.token.claim` / `userinfo.token.claim` | `true` |

Default client scopes include `profile` and `email`, so `name` and `email` reach the ID token.

### Seeded accounts (development credentials only)

| Username | Password | E-mail | Realm roles | Exercises |
| --- | --- | --- | --- | --- |
| `admin` | `admin` | `admin@drozdimate.test` | `user`, `admin` | Admin page |
| `user` | `user` | `user@drozdimate.test` | `user` | Hello page, "no permission" on `/admin` |
| `noaccess` | `noaccess` | `noaccess@drozdimate.test` | none | "No access" page |

All three accounts have `enabled: true` and `emailVerified: true`; their passwords are not
temporary.

## Orchestration (AppHost)

| Resource | Configuration |
| --- | --- |
| `keycloak` | `AddKeycloak("keycloak", port: 8180, adminUsername: admin, adminPassword: <param keycloak-admin-password, default "admin">)`. Persistent lifetime, data volume, realm import from `./keycloak/realms`, read-only bind mount `./keycloak/themes/drozdimate` → `/opt/keycloak/themes/drozdimate` |
| `server` | `WithReference(keycloak)`, `WaitFor(keycloak)`, env vars from [configuration.md](./configuration.md) |
| `webfrontend` | `http` endpoint pinned to port 5173 with `IsProxied = false`; Vite reads `PORT` and uses `strictPort` (research R-12). Its `/api` proxy needs `SERVER_HTTPS`/`SERVER_HTTP` |

## Automated checks (`KeycloakRealmTests`)

1. The realm JSON parses, and its name is `drozdimate`.
2. Client `drozdimate-web` exists, is confidential, uses standard flow only, requires PKCE `S256`,
   and lists the redirect and post-logout URIs above.
3. Realm roles `user` and `admin` exist, and `default-roles-drozdimate` contains `user`.
4. The client has a mapper with `claim.name = roles` and `id.token.claim = true`.
5. `loginTheme` is `drozdimate`, and `themes/drozdimate/login/theme.properties` exists with
   `parent=keycloak.v2` and `drozdimate.css` in `styles`.
6. Each seeded account has an e-mail, and its realm roles match the table above.
7. `registrationAllowed` is `false`.
8. The client secret equals the AppHost's default dev value; there is exactly one source of the dev
   secret.
