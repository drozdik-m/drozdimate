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

## New features

- [x] Risks
	- [x] Risk list, ratings, reserve and matrix
	- [ ] Creating risks from assumptions
	- [ ] Work item hints
	- [ ] Pre-mortem prompts: people, client, technology, integrations, data, legal
- [ ] Estimate variants
- [x] Project summary with all the numbers and charts
- [ ] AI section with comprehensive "Copy for AI" button
- [ ] Export to PDF or Markdown
- [ ] Garance 20 % projektu etc.

## New big chungus features

- [ ] AI integration
- [ ] Finished project closure and data warehousing for future estimation - prehaps second server+db?
