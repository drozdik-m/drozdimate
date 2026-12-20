# Local Keycloak

The AppHost starts Keycloak as the local identity provider.

Everything here is for development only: none of these credentials may be used anywhere else.

## What is here

| Path | What it is |
| --- | --- |
| `realms/drozdimate-realm.json` | The `drozdimate` realm: the `drozdimate-web` application registration, the `user` and `admin` roles, `user` as the default role for new accounts, the mapper that puts roles into the sign-in token, and three test accounts. Keycloak imports it on the first start. |
| `themes/drozdimate/login/` | The Drozdimate look for the sign-in page. It extends Keycloak's own theme (`keycloak.v2`) and only adds `resources/css/drozdimate.css`, the brand font and the logo. |

`src/Drozdimate.Server.Tests/Keycloak/KeycloakRealmTests.cs` checks the realm file, and
`src/frontend/src/keycloakTheme.test.ts` checks that the theme's colors match the frontend palette.

## Addresses and credentials

| What | Value |
| --- | --- |
| Admin console | https://localhost:8180 (HTTPS with the ASP.NET development certificate), user `admin`, password `admin` (AppHost parameter `keycloak-admin-password`) |
| Realm | `drozdimate` |
| Application client | `drozdimate-web`, secret `drozdimate-dev-secret` (AppHost parameter `oidc-client-secret`) |

Seeded accounts (password = username):

| Username | E-mail | Roles | Use it to see |
| --- | --- | --- | --- |
| `admin` | `admin@drozdimate.test` | `user`, `admin` | the home page and the administration page |
| `user` | `user@drozdimate.test` | `user` | the home page; "No permission" on `/admin` |
| `noaccess` | `noaccess@drozdimate.test` | none | the "No access" page |

An account you create in the admin console gets the `user` role automatically. Give it `admin`
under *Users → (account) → Role mapping → Assign role*. Keycloak asks for a missing e-mail
address, first name or last name at the first sign-in.

How sign-in works, and how to switch to Microsoft Entra ID: [`docs/authentication.md`](../../../docs/authentication.md).

## Changing the sign-in page style

Edit `themes/drozdimate/login/resources/css/drozdimate.css` and reload the sign-in page. Keycloak
runs in development mode, which does not cache themes. Run `npm run lint:css` and
`npm run test:unit` in `src/frontend` afterwards.

## Resetting the realm

Keycloak imports `drozdimate-realm.json` only when the realm does not exist yet. Your accounts and
changes are kept in a Docker volume and survive restarts. To load an edited realm file, or to start
from a clean realm:

1. Stop the AppHost.
2. Remove the Keycloak container and its volume. Their names start with `keycloak`:

   ```sh
   docker ps -a --filter "name=keycloak"
   docker rm -f <container>
   docker volume ls --filter "name=keycloak"
   docker volume rm <volume>
   ```

3. Start the AppHost again. The realm is imported fresh, and every account made by hand is gone.

Sign-in records in the Drozdimate database stay. They are keyed on the Keycloak address and the
account's id, so a re-created `user` is a new person to Drozdimate. Its e-mail still belongs to
the old record, so its sign-in is refused as "e-mail taken" until you delete the old row from
`users.User` in your local database.
