# HTTP API: Project Warranty

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md)

One new action in `ProjectsController`. Policy, CSRF header and "404 for outsiders" are as for the estimation settings
([feature 008](../../008-pert-estimates/spec.md)).

| Method and path | `EndpointName` | Summary | Request | 200 answer |
| --- | --- | --- | --- | --- |
| `PUT /api/projects/{id}/warranty` | `UpdateProjectWarranty` | Edit a project's warranty | `UpdateProjectWarrantyRequest` | `ProjectModel` |

```json
{ "warranty": 30, "version": "0193f0d0-0000-7000-8000-000000000001" }
```

`version` is the `warrantyVersion` of the project the member started editing from.

`ProjectModel` gains two fields. They are in every answer with a project: get, create, rename, estimation settings and the seed.

```json
{ "warranty": 20, "warrantyVersion": "0193f0d0-0000-7000-8000-000000000001" }
```

## Refusals

| Status | Code | When | Shown to the member |
| --- | --- | --- | --- |
| 400 | `ProjectWarrantyOutOfRange`, message under `Warranty` | Below 0 or above 100 | At the field: "The warranty must be a whole number from 0 to 100." |
| 400 | Not specified | A decimal number, a text or no number; no version | The form refuses such values before sending them |
| 401, 403 | | Not signed in; without the user role; without the CSRF header | As everywhere |
| 404 | | Unknown project, or not a member | "This project no longer exists, or you are no longer a member. …" |
| 409 | `ProjectWarrantyChanged` | The warranty changed since that version | Message with "Load latest version" |
| 409 | `ProjectBusy` | Lost three times against other changes | "Others are changing this project right now. …" |

The action also declares 503, as its neighbours do.

## Test matrix

`UpdateProjectWarrantyTests` asserts the answer and the stored state.

| Success | Edge | Failure |
| --- | --- | --- |
| Stored with a new version; versions of the project and the estimation settings stay; another project stays | 0 and 100 | -1 and 101: 400 with code and field, nothing stored |
| Estimates, work items, risks, expected effort and reserve stay | A rename and a change of the estimation settings in between: no conflict | 2.5, a text, no number, no version: 400, nothing stored |
| | A rename at the same moment does not refuse the warranty | Outdated version: 409, nothing stored |
| | | Every attempt lost: 409 `ProjectBusy`, nothing stored |
| | | Without `X-CSRF`: nothing stored |

Other tests:

- `ProjectEndpoints` gets the endpoint. `ProjectMembershipTests` then covers member, outsider, administrator without membership, 401 and 403.
- `ProjectEndpointScenario` describes a project with its warranty and the version, so an unwanted change is noticed.
- `ProjectOutsiderTests` gets the endpoint and the unchanged value.
- `CreateProjectTests`, `GetProjectTests` and `SeedTestProjectTests` assert 20 and the version.
