# Guide for devs

This project is implemented via [spec-kit](https://github.com/github/spec-kit).

The spec-kit files are manually read and fixed up. **No vibecoding!**

## Sign-in and local Keycloak

`aspire run` (from `src`) starts Keycloak with test accounts; sign in as `admin` / `admin`.

- [`docs/authentication.md`](docs/authentication.md): how sign-in works, roles, configuration, and switching to Microsoft Entra ID.
- [`src/Drozdimate.AppHost/keycloak/README.md`](src/Drozdimate.AppHost/keycloak/README.md): the admin console, seeded accounts, the sign-in page style, and resetting the realm.

## New feature workflow

[Spec-Driven Development Quickstart](https://github.github.io/spec-kit/quickstart.html#step-5-speckit-checklist--validate-the-spec)

Need a new feature? You will need to use the standard spec-kit workflow:

```powershell

# Business stuff
/speckit-specify <describe what to build>
/speckit-clarify <resolve ambiguities> # optional

# Technical stuff
/speckit-plan <technical specification>
# optional:
/speckit-checklist
	Check and fix what is clearly wrong.
	For anything that is ambiguous, missing or needs my input, ask via questions for resolution.
	Check all satisfied readiness.md items.

# Implementation stuff
/speckit-tasks # breaks the work down
# optional:
/speckit-analyze
	Check and fix what is clearly wrong.
	For anything that is ambiguous, missing or needs my input, ask via questions for resolution.

# Coding
/speckit-implement # build it
/speckit-converge # verify completeness
```

If you need to add or update new core rule, use update the constitution:

```powershell
/speckit-constitution <ask stuff here>
```
