# Estimate like a pro (and for free lol)

An estimation app for software projects. Guides the developers to more accurate numbers and provides QoL features.

TODO make some super duper nice docs

## For devs

Check out the [README_DEV.md](./README_DEV.md). Thanks bro.

### Quick setup

1. Publish the database (`db/DrozdimateDb`) to your local SQL Server.
2. Run `aspire run` from `src`. It starts Keycloak, the server and the frontend.
3. Open <http://localhost:5173> and sign in as `admin` / `admin` (or `user` / `user`, `noaccess` / `noaccess`).

More:

- [Sign-in and roles](./docs/authentication.md): how sign-in works, adding users and roles, configuration, switching to Microsoft Entra ID.
- [Local Keycloak](./src/Drozdimate.AppHost/keycloak/README.md): the admin console, the seeded accounts, the sign-in page style, resetting the realm.
- [Sign-in quickstart](./specs/002-oidc-auth-error-pages/quickstart.md): prerequisites, run steps and the scenarios to check.
