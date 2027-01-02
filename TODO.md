# TODO

## Auth

- [ ] **Guard the admin endpoints.** Both admin controllers add `[Authorize(Policy = Policies.Admin)]` by hand; a new one that forgets it is open to every user, and no test notices.
  Add an `AdminControllerBase` that carries the policy, and a test that every endpoint under `/api/admin` requires it.
- [ ] **Limit the length of a session.** Roles are stored at sign-in and the 8-hour idle timeout restarts with activity, so an active person keeps a removed role indefinitely.
  Add a maximum session length that activity does not extend. To decide: the limit (for example 12 hours).
- [ ] **Filter the stored idempotency answers.** `IdempotentRequests` holds copies of project data, and only the `UserId` comparison in `IdempotencyPipeline` keeps people's answers apart.
  Add a query filter and remove `IdempotentRequest` from the exceptions in `QueryFilterTests`. `IdempotencyCleanupTask` then needs a documented exception, because it deletes everybody's old answers.
- [ ] **Read the acting person from `ICurrentUser` only.** 13 commands still get a `UserId` from the controller, while the query filter reads `ICurrentUser`; a caller could pass a different id and record the wrong person.
  Let the handlers use `ICurrentUser` and drop `UserId` from the commands.

## Technical

- [ ] Review the extra tables for "lazy Include", like `[projects].[VariantPlan]`

## Tech debt

From the backend design review of 2027-01-02, in the suggested order.

- [x] **Handle lost races the same way for every list (bug).** `ServiceExtensions` builds separate pipelines for areas, rename, delete and the other project changes. Adding the area "Straße" next to "Strasse" answers 500, and so does one deadlock while deleting an area. The same two names for modules or variants answer `ProjectBusy` ("try again"), which can never succeed.
  Use one pipeline for all project changes and one table from constraint name to error in `ProjectRaces`. Test the name clashes and the deadlock.
- [ ] **Remove the small duplicates.**
  - [ ] Replace the 22 near-identical value converters with two generic ones, like `EnumerationConversion<T>`.
  - [ ] Add one helper for the loading setup that nine read queries repeat, and public `Loaded…` properties for the "loaded without its…" checks.
  - [ ] Add a test that the 89 error codes in the domain and in Business.Api match.
  - [ ] Find the branches once in `ProjectWorkItemMapping`; now it searches all items for each item.
- [ ] **Write the ordering of lists once.** Areas, documents, risks, boundaries, modules and variants each have their own move and numbering code. Areas and documents move to a position with a list version, the others move "after this entry".
  Add one ordering type with insert, move after, remove and renumber; suggest it for MartinDrozdik.DDD first. Then move areas and documents to "after this entry", which changes the API and the frontend.
- [ ] **Shorten the commands.** 65 command files repeat their interfaces, id and validator, and 76 registrations are written by hand. Each command also lists the ids of its idempotent `Content`; a forgotten one could return another entry's answer, and no general test notices.
  Add a base record for project commands that supplies the validator and derives `Content`. Suggest type inference for `SendCommand` and the registration to MartinDrozdik.DDD.
- [ ] **Shorten the controllers.** 480 of the 955 code lines in the project controllers are `[ProducesResponseType]`, and each action declares the idempotency key twice.
  Add the standard error responses by convention and bind the key as one parameter that documents itself. The generated API types must stay the same. Needs a change of the constitution, which requires the attributes on every action.
- [ ] **Make `Project` smaller.** 31 of its 67 public methods only forward to one part, and areas and documents have no class of their own.
  Call changes of one part on the part, and keep only rules that span parts in `Project`. Keep one aggregate, because those rules need one transaction. Needs a change of the constitution ("changes go through the root").

## New features

- [x] AI section with comprehensive "Copy for AI" button
- [x] Risks
	- [x] Risk list, ratings, reserve and matrix
	- [ ] Creating risks from assumptions
	- [ ] Work item hints
	- [ ] Pre-mortem prompts: people, client, technology, integrations, data, legal
- [x] Estimate variants
- [x] Project summary with all the numbers and charts
- [x] Export to PDF or Markdown
- [x] Garance 20 % projektu etc.

## New big chungus features

- [ ] AI integration
- [ ] Finished project closure and data warehousing for future estimation - prehaps second server+db?
