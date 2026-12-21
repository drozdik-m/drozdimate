# HTTP API: Projects

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md)

Controller `Drozdimate.Server/Projects/ProjectsController.cs`, route `api/projects`,
`[Tags("Projects")]`, derives from `ApiControllerBase` (signed in with the `user` role). No
endpoint is anonymous. State-changing requests require the `X-CSRF: 1` header (feature 002).

Common answers on every action:

| Status | When |
| --- | --- |
| 401 | No session |
| 403 | Session without the `user` role |
| 503 | The database is unavailable (feature 002) |

Every action has `[EndpointName]`, `[EndpointSummary]` and a `[ProducesResponseType]` for each
status in its table, plus the three above.

## `GET /api/projects`: my projects

`EndpointName`: `GetProjectList`

| Status | Body |
| --- | --- |
| 200 | `ProjectListModel[]`, sorted by name (case-insensitive, Czech rules), then id |

Only projects the caller is a member of. An empty array when there are none.

## `POST /api/projects`: create

`EndpointName`: `CreateProject`

Request `CreateProjectRequest`:

```json
{ "name": "Garden" }
```

| Status | Body |
| --- | --- |
| 201 | `ProjectModel`; `Location: /api/projects/{id}` |
| 400 | Validation problem: `ProjectNameEmpty`, `ProjectNameTooLong` (field `Name`); missing `X-CSRF` |

The caller becomes the only member. The name is trimmed. The description starts empty.

## `GET /api/projects/{id}`: one project

`EndpointName`: `GetProject`

| Status | Body |
| --- | --- |
| 200 | `ProjectModel` |
| 404 | Unknown id, or the caller is not a member (same answer) |

```json
{
  "id": "0193f0b6-...",
  "name": "Garden",
  "description": "# Plan\n\n- beds\n- paths",
  "version": "0193f0c2-..."
}
```

## `PUT /api/projects/{id}/name`: rename

`EndpointName`: `RenameProject`

Request `RenameProjectRequest`:

```json
{ "name": "Garden 2027", "version": "0193f0c2-..." }
```

| Status | Body |
| --- | --- |
| 200 | `ProjectModel` with the new name and a new `version` |
| 400 | `ProjectNameEmpty`, `ProjectNameTooLong` (field `Name`); empty `version`; missing `X-CSRF` |
| 404 | Unknown id, or not a member |
| 409 | `ProjectChanged` (version differs) |

## `PUT /api/projects/{id}/description`: edit the description

`EndpointName`: `UpdateProjectDescription`

Request `UpdateProjectDescriptionRequest`:

```json
{ "description": "# Plan\n\n- beds", "version": "0193f0c2-..." }
```

| Status | Body |
| --- | --- |
| 200 | `ProjectModel` with the stored description (byte for byte as sent) and a new `version` |
| 400 | `ProjectDescriptionTooLong` (field `Description`); empty `version`; missing `X-CSRF` |
| 404 | Unknown id, or not a member |
| 409 | `ProjectChanged` (version differs) |

An empty string is valid and clears the description.

## `DELETE /api/projects/{id}`: delete

`EndpointName`: `DeleteProject`

| Status | Body |
| --- | --- |
| 204 | none; the project and all its memberships are gone |
| 400 | Missing `X-CSRF` |
| 404 | Unknown id, already deleted, or not a member |

## Error body

Problem details from MartinDrozdik.DDD.Web. Validation and business-rule failures:

```json
{
  "status": 400,
  "title": "...",
  "code": "ProjectNameTooLong",
  "errors": { "Name": ["A project name cannot be longer than 100 characters."] },
  "traceId": "00-..."
}
```

The client matches on `code` and maps `errors` keys to form fields by their last path segment
(research R-12). A conflicting save answers 409 with code `ProjectChanged` and no field errors
(research R-05).

## Test matrix

`Drozdimate.Server.Tests/Projects`. Each class uses `ProjectTestData` and sessions from
`WithSession([AppRoles.User], userId)`.

| Class | Success | Edge | Failure |
| --- | --- | --- | --- |
| `ProjectListTests` | Lists the caller's projects only | No projects gives `[]`; order ignores case (`alpha`, `Beta`, `gamma`); duplicate names both listed; shared project listed for both members | Another user's project is absent |
| `CreateProjectTests` | 201, `Location`, model; caller stored as the only member; description empty | Name of exactly 100 characters; name trimmed; Unicode name (diacritics, emoji) | Empty, whitespace-only and 101-character names give 400 with code and `Name` field error; missing `X-CSRF` gives 400 and creates nothing |
| `GetProjectTests` | Member gets the model | Second member of a shared project gets it | Unknown id 404; non-member 404; malformed id 404 or 400 per route constraint (`{id:guid}` gives 404) |
| `RenameProjectTests` | Name and version change, persisted | 100-character name; trimmed | Empty or long name 400; stale version gives 409 `ProjectChanged` and changes nothing; non-member 404; unknown 404 |
| `UpdateProjectDescriptionTests` | Stored exactly (line breaks, leading and trailing blank lines, Markdown, `<script>` text) | Exactly 50,000 characters; empty clears it; a 4,001+ character text (beyond `NVARCHAR(4000)`) | 50,001 characters 400 with `ProjectDescriptionTooLong`; stale version 409 `ProjectChanged`; two saves with the same version: the second fails; non-member 404 |
| `DeleteProjectTests` | 204; project and memberships gone; gone from the other member's list | Delete of a shared project by either member | Second delete 404; non-member 404 and the project stays; missing `X-CSRF` 400 and the project stays |
| `ProjectsAccessTests` | none | none | A theory over every action: no session 401, no `user` role 403 ([R-19](../research.md#r-19-deviations-found-during-implementation)) |

Existing base suites (`OpenApiSmokeTests`, `SqlDbContextIntegrationTests<AppDomainContext>`)
cover the new endpoints and mappings without changes; the model check confirms the EF model
matches the published schema.
