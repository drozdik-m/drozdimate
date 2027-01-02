# HTTP API: Project Areas

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md) |
**Research**: [../research.md](../research.md)

Controller `Drozdimate.Server/Projects/ProjectAreasController.cs`:

- route `api/projects/{projectId:guid}/areas`, `[Tags("Project areas")]`;
- derives from `ApiControllerBase`, so callers must be signed in with the `user` role;
- no anonymous endpoint;
- state-changing requests require the `X-CSRF: 1` header (feature 002).

Every action acts for `CurrentUserId`. A project the caller is not a member of answers 404, as if
it did not exist (FR-008).

Common answers on every action:

| Status | When |
| --- | --- |
| 401 | No session |
| 403 | Session without the `user` role |
| 404 | Unknown project, or the caller is not a member |
| 503 | The database is unavailable |

Every action has `[EndpointName]`, `[EndpointSummary]` and a `[ProducesResponseType]` for each
status in its table and the common ones.

Every successful call answers with `ProjectAreasModel`:

```json
{
  "version": "0193f6c2-…",
  "shareTotal": 90,
  "sharesComplete": false,
  "items": [
    { "id": "0193f6c2-…", "name": "Analysis", "description": "Gathering and refining requirements, …",
      "targetWorkloadShare": 15, "position": 1, "version": "0193f6c2-…" }
  ]
}
```

`items` are ordered by `position`, which runs from 1 to n with no gaps. `version` at the top is the
list version; each item's `version` is that area's version ([R-03](../research.md#r-03-two-levels-of-versions)).

## `GET /api/projects/{projectId}/areas`: the project's areas

`EndpointName`: `GetProjectAreas`, query `GetProjectAreasQuery`.

| Status | Body |
| --- | --- |
| 200 | `ProjectAreasModel`; `items` empty, `shareTotal` 0 and `sharesComplete` false for a new project |

## `POST /api/projects/{projectId}/areas/setup`: first areas, from a template

`EndpointName`: `SetUpProjectAreas`, command `SetUpProjectAreasCommand`.

Request `SetUpProjectAreasRequest`:

```json
{ "areas": [ { "name": "Implementation", "description": "…", "targetWorkloadShare": 100 },
             { "name": "Others", "description": "…", "targetWorkloadShare": 0 } ] }
```

| Status | Body / code |
| --- | --- |
| 200 | `ProjectAreasModel` with the areas in request order, positions 1..n |
| 400 | `ProjectAreasRequired` (empty list), `ProjectAreaLimitReached` (more than 20), `ProjectAreaNameTaken` (duplicate names in the request), or a value error (`ProjectAreaNameEmpty`, `…TooLong`, `ProjectAreaDescriptionTooLong`, `ProjectAreaShareOutOfRange`) under `Areas[i].<Field>` |
| 409 | `ProjectAreasNotEmpty`: the project already has areas; nothing is added |
| 409 | `ProjectBusy`: others kept changing the project at the same moment; nothing is stored |

Either all the areas are stored or none are.

## `POST /api/projects/{projectId}/areas`: add one area

`EndpointName`: `AddProjectArea`, command `AddProjectAreaCommand`.

Request `ProjectAreaContentRequest`: `{ "name": "Support", "description": "", "targetWorkloadShare": 0 }`

| Status | Body / code |
| --- | --- |
| 200 | `ProjectAreasModel`; the new area is last |
| 400 | `ProjectAreaNameEmpty`, `ProjectAreaNameTooLong`, `ProjectAreaNameTaken` (`Name`); `ProjectAreaDescriptionTooLong` (`Description`); `ProjectAreaShareOutOfRange` (`TargetWorkloadShare`); `ProjectAreaLimitReached` (no field); a non-integer share fails binding (400, no domain code) |
| 409 | `ProjectBusy`: others kept changing the project at the same moment; nothing is stored |

Returns 200 rather than 201: there is no single-area resource to point `Location` at
([R-09](../research.md#r-09-use-cases-and-endpoints)).

## `PUT /api/projects/{projectId}/areas/{areaId}`: save a row

`EndpointName`: `UpdateProjectArea`, command `UpdateProjectAreaCommand`.

Request `UpdateProjectAreaRequest`:
`{ "name": "Support", "description": "…", "targetWorkloadShare": 10, "version": "<area version>" }`

| Status | Body / code |
| --- | --- |
| 200 | `ProjectAreasModel` with the area's new values and new version |
| 400 | Same value and name codes as add (the name check skips the area itself, so a change of letter case is allowed); `version` missing or empty (`InvalidObject`) |
| 404 | Unknown area (no domain code) |
| 409 | `ProjectAreaChanged`: the area changed since `version`; nothing is stored |
| 409 | `ProjectBusy`: others kept changing the project at the same moment; nothing is stored |

## `DELETE /api/projects/{projectId}/areas/{areaId}?version=<area version>`: delete

`EndpointName`: `DeleteProjectArea`, command `DeleteProjectAreaCommand`.

| Status | Body / code |
| --- | --- |
| 200 | `ProjectAreasModel` without the area; later areas moved up by one |
| 400 | `version` missing or empty (`InvalidObject`) |
| 404 | Unknown area |
| 409 | `ProjectAreaChanged`: someone edited the area since `version` |
| 409 | `ProjectBusy`: others kept changing the project at the same moment; nothing is stored |

Returns 200 with the list rather than 204, so the client gets the new list version. Feature 003's
`DELETE /api/projects/{id}` keeps its 204: nothing remains to return after a project is deleted.

## `PUT /api/projects/{projectId}/areas/{areaId}/position`: move

`EndpointName`: `MoveProjectArea`, command `MoveProjectAreaCommand`.

Request `MoveProjectAreaRequest`: `{ "position": 2, "version": "<list version>" }`

| Status | Body / code |
| --- | --- |
| 200 | `ProjectAreasModel` in the new order. Moving to the current position answers 200 with the version unchanged |
| 400 | `ProjectAreaPositionOutOfRange` (`Position`): below 1 or above the number of areas; `version` missing or empty (`InvalidObject`) |
| 404 | Unknown area |
| 409 | `ProjectAreasChanged`: the list changed since `version` (add, delete, move or row save) |
| 409 | `ProjectBusy`: others kept changing the project at the same moment; nothing is stored |

## Changed endpoint: `DELETE /api/projects/{id}`

There is no contract change. Deleting a project now also deletes its areas, through the SQL cascade
and the loaded aggregate.

## Error body

The same problem-details shape as feature 003 ([003 http-api](../../003-project-basics/contracts/http-api.md#error-body)):

```json
{
  "status": 400,
  "title": "...",
  "code": "ProjectAreaNameTaken",
  "errors": { "Name": ["Another area of this project is already called \"Design\"."] },
  "traceId": "00-..."
}
```

The client matches on `code` and maps `errors` keys to row fields by their last path segment
(`Name` → `name`, `TargetWorkloadShare` → `targetWorkloadShare`). Two answers carry no field:

- **A non-integer share** (`12.5`) fails JSON binding with 400 and no domain code. The client
  rejects decimals at the share field before sending, so this answer appears only for other
  clients. The row shows it as a row-level message.
- **Set-up errors** (`Areas[i].<Field>`) are shown as one message at the template picker
  ([R-12](../research.md#r-12-row-editing-dirty-state-and-conflicts)).

## Test matrix

`Drozdimate.Server.Tests/Projects/Areas`. Projects come from `ProjectTestData`, extended with a
helper that stores areas through the domain (`Project.SetUpAreas`).

| Class | Success | Edge | Failure |
| --- | --- | --- | --- |
| `GetProjectAreasTests` | Areas by position with versions, total, completeness | New project: empty list, total 0, not complete; total 100 is complete; shared project read by the second member | Non-member 404; unknown project 404 |
| `SetUpProjectAreasTests` | Both templates' content stored in order, total 100, list version set | 20 areas; one area at 100 % | Non-empty project 409 `ProjectAreasNotEmpty`, nothing added; empty list 400 `ProjectAreasRequired`; 21 areas 400 `ProjectAreaLimitReached`; duplicate names (different case) 400 `ProjectAreaNameTaken`; bad value under `Areas[i]`; nothing stored after any failure |
| `AddProjectAreaTests` | Appended last, persisted, list version changes, project `Version` (name/description) unchanged | 100-character name, 1,000-character description, shares 0 and 100, trimmed name, Unicode, a name and description that look like HTML (`<script>`) stored and returned exactly, the 20th area | 21st area 400 `ProjectAreaLimitReached`; taken name in other case or width 400 `ProjectAreaNameTaken`; empty or long name, long description, share -1 or 101 400 with code and field; share `12.5` 400; non-member 404 |
| `UpdateProjectAreaTests` | All three fields stored; area and list versions change; other areas' versions unchanged | Rename to a different letter case of its own name; saving row B with its original version after row A was saved | Stale area version 409 `ProjectAreaChanged`, nothing stored; name of another area 400; value errors 400; unknown area 404; area of another project 404; non-member 404 |
| `DeleteProjectAreaTests` | Removed; positions closed up; list version changes | Deleting the only area gives an empty list; deleting the first and the last | Stale area version 409 `ProjectAreaChanged`; missing version 400; unknown area 404 (also a second delete); non-member 404 and the area stays |
| `MoveProjectAreaTests` | Moved up and down; others shift; list version changes; area versions unchanged | To position 1 and to n; to its current position (no change, same version); in a one-area list | Stale list version (after another add, move or row save) 409 `ProjectAreasChanged`; position 0 and n + 1 400 `ProjectAreaPositionOutOfRange`; unknown area 404; non-member 404 |
| `ProjectAreasAccessTests` | none | none | A method-and-path theory over every action: no session 401, no `user` role 403 (as `ProjectsAccessTests`). A theory over the five actions that change data: a member's request without `X-CSRF` answers 400 `CsrfHeaderMissing`, and nothing is stored (FR-031) |
| `DeleteProjectTests` (extended) | Areas deleted with the project | none | none |

Existing base suites (`OpenApiSmokeTests`, `SqlDbContextIntegrationTests<AppDomainContext>`) cover
the new endpoints and mappings. The model check confirms the EF model matches the published schema.
