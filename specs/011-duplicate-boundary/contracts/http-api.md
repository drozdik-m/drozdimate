# HTTP API: Duplicate a Boundary

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md)

One new action in `ProjectBoundariesController`. Policy, CSRF header, `Idempotency-Key`, "404 for outsiders" and the statuses that every action can answer
are as in [feature 010](../../010-project-boundaries/contracts/http-api.md).

| Method and path | `EndpointName` | Request | 200 answer | Further statuses |
| --- | --- | --- | --- | --- |
| `POST /api/projects/{projectId}/boundaries/{boundaryId}/duplicate` | `DuplicateProjectBoundary` | No body | `ProjectBoundaryModel`: the copy | 400 `BoundaryLimitReached`; 404 boundary; 409 `BoundaryListBusy` |

- The summary is "Duplicate a boundary".
- The copy has a new `id` and `version`, and the `position` of the original plus 1.
- Boundaries whose position shifted are not listed, as for the other changes.
- The request contains no version of the original, so it never answers 409 `BoundaryChanged`.

## Refusals the client has to explain

The title is `"…" was not duplicated`. The typed text of the copy stays, see [frontend](./frontend.md#behaviour).

| Answer | Reason shown |
| --- | --- |
| 400 `BoundaryLimitReached` | A project can have at most 500 boundaries. |
| 404, the project still exists | It no longer exists. |
| 409 `BoundaryListBusy` | Others are changing the boundaries right now. Nothing was changed, please try again. |
| No answer after all repeats | The server gave no clear answer. Try again. |

## Test matrix

`DuplicateProjectBoundaryTests` asserts the answer and the stored state.

| Success | Edge | Failure |
| --- | --- | --- |
| All values copied, directly after the original, later ones shifted, other types untouched | First, middle and last place; without details; text of 500 and description of 5,000 characters; outdated source | Unknown boundary; boundary of another project |
| Changing and deleting the copy leaves the original alone | The copy is the 500th | The 501st: nothing stored |
| The version of the original stays, so an edit based on it is stored | Two duplicates at the same moment: both stored, no gap. The source is deleted at the same moment: stored without it, never a 500 | |

The shared tests cover the rest once `BoundaryActions` and `ProjectEndpoints` have the action:

- **Idempotency**: a repeat with the same key gives the first answer and one copy; key missing; key with other content.
- **Access**: member, outsider, 401, 403, foreign project; without `X-CSRF`.
