# HTTP API: Administration Seeds

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md)

`AdminSeedsController : ApiControllerBase`, route `api/admin/seeds`, `[Authorize(Policy = Policies.Admin)]`,
`[Tags("Administration")]`. No anonymous action.

## `POST /api/admin/seeds/test-project`

`EndpointName`: `SeedTestProject`. Creates a new "Test project" for the signed-in administrator. No body.
Requires the `X-CSRF: 1` header.

| Status | Body | When |
| --- | --- | --- |
| 201 | `ProjectModel` (existing), `Location: /api/projects/{id}` | Created. Every call creates another project |
| 400 | `HttpValidationProblemDetails`, code `CsrfHeaderMissing` | The header is missing |
| 401 | `ProblemDetails` | No session |
| 403 | `ProblemDetails` | The `user` or the `admin` role is missing |
| 503 | `ProblemDetails` | The database cannot be reached |

Sent as `SeedTestProjectCommand(Guid UserId) : ICommand<ProjectModel>`. The command has no input besides the
session's user id, so it has no request type and no validator.

## A further seed

A command, its content, and one action on this controller.

## Test matrix

`Drozdimate.Server.Tests/Admin/SeedTestProjectTests.cs`, against the Tests database:

| Kind | Case |
| --- | --- |
| Success | 201, `Location`, name; the caller is the only member; the project is in the caller's list |
| Success | Description contains every kind of formatting of FR-015 |
| Success | 12 areas, shares total 100, the special areas of FR-016 |
| Success | Item count per area as in [data-model](../data-model.md#what-one-run-stores); the situations of FR-017 |
| Edge | No stored text contains `\r` |
| Edge | A second run creates a second project; the first, renamed in between, keeps its name and items |
| Edge | The seeded project accepts a rename of the project, a new item and the delete of an area with items |
| Failure | The database fails after the first inserts: an error answer, and the caller has no project |
| Failure | Missing `X-CSRF`: 400 and no project |

`AccessRulesTests.Matrix` gets three rows: no session 401, no roles 403, `user` only 403
([R-08](../research.md#r-08-tests)).
