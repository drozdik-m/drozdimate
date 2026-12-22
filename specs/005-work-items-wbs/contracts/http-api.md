# HTTP API: Work Items

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md)

`ProjectWorkItemsController : ApiControllerBase`, route `api/projects/{projectId:guid}/work-items`,
`[Tags("Project work items")]`. Policy, CSRF header and "404 for outsiders" are as for areas
([feature 004](../../004-project-areas/contracts/http-api.md)). No anonymous action.

Every action can also answer 401, 403, 404 (unknown project, or not a member) and 503. Every action has
`[EndpointName]`, `[EndpointSummary]` and a `[ProducesResponseType]` per status.

| Method and path | `EndpointName` | Request | 200 answer | Further statuses |
| --- | --- | --- | --- | --- |
| `GET /` | `GetProjectWorkItems` | | `ProjectWorkItemsModel`, ordered by area, parent, position | |
| `POST /` | `AddProjectWorkItem` | `AddWorkItemRequest` | The new `ProjectWorkItemModel` | 400 name, limit, depth; 404 area or parent; 409 busy |
| `PUT /{itemId}/name` | `RenameProjectWorkItem` | `RenameWorkItemRequest` | The item, new version | 400 name; 404 item; 409 changed, busy |
| `PUT /{itemId}/description` | `DescribeProjectWorkItem` | `DescribeWorkItemRequest` | The item, new version | 400 description; 404 item; 409 changed, busy |
| `PUT /{itemId}/place` | `MoveProjectWorkItem` | `MoveWorkItemRequest` | The moved item | 400 into itself, depth; 404 item or area; 409 target changed, busy |
| `POST /{itemId}/duplicate` | `DuplicateProjectWorkItem` | | `ProjectWorkItemsModel` with the copies, root first | 400 limit; 404 item; 409 busy |
| `DELETE /{itemId}` | `DeleteProjectWorkItem` | | `DeletedWorkItemsModel` | 404 item; 409 busy |
| `POST /restore` | `RestoreProjectWorkItems` | `RestoreWorkItemsRequest` | `RestoredWorkItemsModel` | 400 limit, invalid copy, values; 404 area; 409 busy |

Every change can also answer 400 for the [`Idempotency-Key`](#idempotency-key) header.

Answers contain only created or changed items. Siblings whose position shifted are not listed; the client shifts them
itself ([R-07](../research.md#r-07-changes-answer-with-the-affected-items-only)).

Creating answers 200, not 201, because no endpoint reads a single item.

### `Idempotency-Key`

Every action except `GET /` requires the header `Idempotency-Key` with a UUID ([R-17](../research.md#r-17-idempotency-keys)).

- Missing or not a UUID: 400 `IdempotencyKeyRequired`.
- Repeated with the same request within 24 hours: 200 with the first answer, and nothing changes.
- Repeated with another request: 400 `IdempotencyKeyReused`.
- Access is checked first: a person who is no longer a member gets 404, not the stored answer.

The header is part of the OpenAPI document, so the generated client types require it.

### Refusals the client has to explain

| Answer | What the member sees |
| --- | --- |
| 409 `WorkBreakdownBusy` | Nothing was changed, please try again. Typed text stays with "Retry" |
| 400 `WorkItemLimitReached` | The limit of 1,000 items is reached |
| 400 `WorkItemTooDeep` | The tree allows 8 levels |

## Changed: `DELETE /api/projects/{projectId}/areas/{areaId}`

New query parameter `workItemCount` (integer, default 0): how many items the person agreed to delete. New status:
409 `ProjectAreaWorkItemsChanged` when the area has more. Fewer is accepted.

## Test matrix

One test class per endpoint in `Drozdimate.Server.Tests/Projects/WorkItems`, asserting the answer and the stored state.

| Endpoint | Success | Edge | Failure |
| --- | --- | --- | --- |
| Get | Items of two areas on three levels, in order, `isBranch` right | No items; maximum lengths | |
| Add | Top level; child | Level 8; item 1,000; two simultaneous adds both stored with different positions | Empty and long name; level 9; item 1,001; unknown area; parent in another area |
| Rename, describe | Stored; new version | 200 and 5,000 characters; pasted line breaks; empty description; changes to different items at once | Outdated version; unknown item |
| Move | Within siblings; under another item; to the top level; into another area with its subtree | First and last place; same place; into an empty area; to level 8 exactly | Into its own subtree; too deep; neighbor or parent gone |
| Duplicate | Subtree with descriptions, new ids, next sibling | Leaf; exactly 1,000 afterwards | 1,001 afterwards: nothing copied |
| Delete | Subtree gone, gap closed, answer complete | Last child, so the parent becomes a leaf | Unknown item |
| Restore | Identical subtree in its place; id map right | Earlier siblings partly gone; parent gone or too deep: top level | Area gone; over the limit; invalid copy |
| Area delete | Items deleted with the area | Count higher than actual | Count missing or too low: nothing deleted |
| Project delete | Items and breakdown gone, through the API and through SQL cascade | | |
| Every change | Repeat with the same key: first answer, stored state unchanged | Two equal requests at once: one result; same key used by two people | Key missing; key with another request; repeat after leaving the project: 404 |
| Clean-up task | Entries older than 24 hours deleted | Newer entries kept | |
| Access | | | One theory over all actions: 401, 403, outsider 404, missing `X-CSRF` |
