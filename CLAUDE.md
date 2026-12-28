# Working on Drozdimate

## Use MartinDrozdik.DDD directly

- Keep app-side helpers and extension classes for the library to a minimum. Use its primitives as
  they are: throw a `BusinessRuleValidationException` through `ErrorBuilder`, let the library's
  exception handlers answer, call `UseAppMiddlewares()`.
- Before you add a helper or an extension, check whether the library covers it. The
  `/martin-drozdik-ddd:*` skills describe its API.
- When the library lacks something, suggest the change to the developer instead of wrapping it in
  Drozdimate. Do not edit the library repository unasked: a change there means a NuGet release.

## Self-host linked files

- Host our own copy of the files the app links or loads, fonts included, because the originals may
  move. The main link opens our copy, and a second link "Original" leads to the publisher.
- Check the rights first. Only link copyrighted books and sold papers, never copy them. Tell the
  developer when a requested file cannot be copied legally.
- Record origin, rights and SHA-256 of each copied document in
  `src/frontend/src/assets/sources/README.md`.

## Ask for reviews one by one

- At a Storybook checkpoint, ask about one component per question and one question per dialog. Keep
  it short, with the story link and what to look at.
- Do the same for other reviews of several things.

## Keep Docker running

- When the work needs Docker (AppHost, Keycloak, browser checks), start Docker Desktop if it is not
  running. Leave it running when you are done, even if you started it: stopping it also stops the
  developer's other containers.
- During clean-up, stop only the AppHost and the containers that you started, by id.
