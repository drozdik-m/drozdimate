# HTTP API: PERT Estimates

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md)

Two new actions on existing controllers. Policy, CSRF header and "404 for outsiders" are as in
[feature 005](../../005-work-items-wbs/contracts/http-api.md). No anonymous action, no new role.

Both can also answer 401, 403, 404 (unknown project, or not a member) and 503. Both have `[EndpointName]`,
`[EndpointSummary]` and a `[ProducesResponseType]` per status.

| Method and path | `EndpointName` | Request | 200 answer | Further statuses |
| --- | --- | --- | --- | --- |
| `PUT /api/projects/{projectId}/work-items/{itemId}/estimate` | `EstimateProjectWorkItem` | `EstimateWorkItemRequest`, `Idempotency-Key` | The `ProjectWorkItemModel` with its new `estimateVersion` | 400 numbers, order, branch, key; 404 item; 409 changed, busy |
| `PUT /api/projects/{id}/estimation-settings` | `UpdateProjectEstimationSettings` | `UpdateEstimationSettingsRequest` | The `ProjectModel` with the new `estimation.version` | 400 numbers; 409 changed |

The first is in `ProjectWorkItemsController`, the second in `ProjectsController`.

## Storing an estimate

```json
{ "estimate": { "optimistic": 1, "pessimistic": 6, "mostLikely": 2 }, "version": "0197…" }
```

- `version` is the item's `estimateVersion`, not its `version`.
- `"estimate": null` removes the estimate. A request without the property answers 400, so a forgotten field cannot delete
  one.
- One or two of the three numbers answer 400.
- Storing the same numbers again is allowed and creates a new version.

## Changed answers and requests

| Contract | Change |
| --- | --- |
| `ProjectModel` (get, create, rename, description) | `estimation`: `correlation`, `spreadDivisor`, `rangeConfidence`, `version` |
| `ProjectWorkItemModel` (every work item action) | `estimate` (or `null`) and `estimateVersion`. A branch returns its kept estimate |
| Delete an item | Every copied item has its `estimate` |
| Restore items | Takes these estimates and checks them like typed ones |

The API returns no totals ([R-05](../research.md#r-05-totals-are-calculated-in-the-domain-and-repeated-in-the-browser)).

## Refusals the client has to explain

| Answer | What the member sees |
| --- | --- |
| 409 `WorkItemEstimateChanged` | Someone changed this estimate. The typed numbers stay, with "Load latest" |
| 400 `WorkItemIsBranch` | This item has children now, so it is not estimated itself. The typed numbers stay, with "Discard" |
| 409 `EstimationSettingsChanged` | Someone changed the settings. The typed values stay, with "Load latest" |
| 400 of a number or the order | The message of the server, at the field where there is one |

The client checks numbers and order before it sends them, so the last row appears only when the two disagree.

## Test matrix

New classes `EstimateProjectWorkItemTests` and `UpdateEstimationSettingsTests`; the others extend existing classes. Each
asserts the answer and the stored state.

| Endpoint | Success | Edge | Failure |
| --- | --- | --- | --- |
| Estimate | Stored; replaced; removed; new `estimateVersion`, same `version` | 0 / 0 / 0; three equal; 1,000; two decimals; leaf on level 8; an item that is a leaf again; two items at once; estimate and rename of one item at once: both stored | Each number below 0, above 1,000, with 3 decimals; P below O; M outside; one number missing; `estimate` missing; branch, also when removing its kept estimate; outdated version; unknown item |
| Settings | Stored; new `estimation.version`, same `version`; estimates and work items unchanged | Lowest and highest allowed values; each confidence; saved after someone renamed the project; settings and rename at once: settings stored; another project unchanged | Each number outside its limits or too precise; confidence 70; outdated version |
| Get and create project | A new project has 0.2, 6 and 80 | | |
| Get items | Estimates and versions of leaves; `null` without one | Kept estimate on a branch | |
| Add | The parent's estimate is kept and its `estimateVersion` unchanged | | |
| Move | Subtree keeps its estimates, in another area too | The last child leaves: the parent's estimate is there | |
| Duplicate | Copies have equal estimates and new versions, kept ones included | Changing the copy leaves the original | |
| Delete, restore | The answer has all estimates; restoring gives them back, kept ones included | Items without an estimate | An invalid estimate in the request: nothing restored |
| Idempotency | Repeated estimate: first answer, one change | | Key missing; key with other numbers |
| Access | | | Both actions join the theories for 401, 403 and outsider 404. A missing `X-CSRF` is refused: for estimates in the theory of work items, for settings in the new class |
| Seed | The situations of FR-028; the totals of [seed-estimates.md](../seed-estimates.md), through `CalculateEffort` | A second run | |
| Database | | The check refuses one or two missing numbers and a wrong order, written past the domain | |
