# HTTP API: Project Risks

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md)

New `ProjectRisksController` at `/api/projects/{projectId:guid}/risks`, tag "Project risks". Policy, CSRF header and "404 for outsiders" are as for areas
([feature 004](../../004-project-areas/contracts/http-api.md)). No anonymous action, no new role.

Every action can also answer 401, 403, 404 (unknown project, or not a member) and 503. Every action has `[EndpointName]`, `[EndpointSummary]` and a
`[ProducesResponseType]` per status. Every change requires an `Idempotency-Key` ([feature 005](../../005-work-items-wbs/contracts/http-api.md#idempotency-key)) and can
answer 400 for it, and 409 `RiskListBusy`.

| Method and path | `EndpointName` | Request | 200 answer | Further statuses |
| --- | --- | --- | --- | --- |
| `GET` | `GetProjectRisks` | | `ProjectRisksModel` | |
| `POST` | `AddProjectRisks` | `AddProjectRisksRequest` | `ProjectRisksModel` with the new ones | 400 texts, limit |
| `PUT /{riskId}/text` | `ChangeProjectRiskText` | `ChangeProjectRiskTextRequest` | The risk, new version | 400 text |
| `PUT /{riskId}/description` | `DescribeProjectRisk` | `DescribeProjectRiskRequest` | The risk, new version | 400 description |
| `PUT /{riskId}/rating` | `RateProjectRisk` | `RateProjectRiskRequest` | The risk, new version | 400 rating |
| `PUT /{riskId}/impact-mh` | `SetProjectRiskImpactMh` | `SetProjectRiskImpactMhRequest` | The risk, new version | 400 number |
| `PUT /{riskId}/response` | `RespondToProjectRisk` | `RespondToProjectRiskRequest` | The risk, new version | 400 response |
| `PUT /{riskId}/response-note` | `NoteProjectRiskResponse` | `NoteProjectRiskResponseRequest` | The risk, new version | 400 note |
| `PUT /{riskId}/work-item` | `LinkProjectRiskToWorkItem` | `LinkProjectRiskToWorkItemRequest` | The risk, new version | 400 `RiskWorkItemNotFound` |
| `PUT /{riskId}/boundary` | `LinkProjectRiskToBoundary` | `LinkProjectRiskToBoundaryRequest` | The risk, new version | 400 `RiskBoundaryNotFound` |
| `PUT /{riskId}/place` | `MoveProjectRisk` | `MoveProjectRiskRequest` | The risk | 409 target changed |
| `POST /{riskId}/duplicate` | `DuplicateProjectRisk` | | The copy | 400 limit |
| `DELETE /{riskId}` | `DeleteProjectRisk` | | `DeletedProjectRiskModel` | |
| `POST /restore` | `RestoreProjectRisk` | `RestoreProjectRiskRequest` | `RestoredProjectRiskModel` | 400 limit, values |

Every path with `{riskId}` also answers 404 for an unknown risk. The first eight `PUT` actions also answer 409 `RiskChanged`.

Answers contain only created or changed risks; the browser shifts the positions of the others itself. They contain no calculated number
([R-09](../research.md#r-09-where-the-numbers-are-calculated)).

## Models

```jsonc
// ProjectRisksModel
{
  "items": [
    {                                       // ProjectRiskModel; ordered by position
      "id": "0197…",
      "position": 2,
      "text": "Because finance changes its bank in spring, …",
      "description": "",
      "rating": { "likelihood": "possible", "impact": "moderate" },   // or null
      "impactMh": 120,                     // man-hours, or null
      "response": "reduce",                 // "avoid", "reduce", "transfer", "accept" or null
      "responseNote": "Build payments last.",
      "workItemId": "0197…",                // or null
      "boundaryId": null,
      "version": "0197…"                    // sent back by every change of the content
    }
  ]
}
```

| Type | Properties |
| --- | --- |
| `AddProjectRisksRequest` | `texts` (1 to 500) |
| `ChangeProjectRiskTextRequest`, `DescribeProjectRiskRequest`, `NoteProjectRiskResponseRequest` | `text`, `description` or `note`; `version` |
| `RateProjectRiskRequest` | `rating` (`RiskRatingModel` with `likelihood` and `impact`, or `null`), `version` |
| `SetProjectRiskImpactMhRequest`, `RespondToProjectRiskRequest` | `impactMh` or `response`, may be `null`; `version` |
| `LinkProjectRiskToWorkItemRequest`, `LinkProjectRiskToBoundaryRequest` | `workItemId` or `boundaryId`, may be `null`; `version` |
| `MoveProjectRiskRequest` | `afterRiskId` (`null` for the first place) |
| `DeletedProjectRiskModel`, `RestoreProjectRiskRequest` | `previousRiskIds`, and every value of the risk without `id`, `position` and `version` |
| `RestoredProjectRiskModel` | `risk`, `workItemRemoved`, `boundaryRemoved` |

Values that may be `null` are required all the same, so a forgotten property cannot remove anything. Validators check the shape only: `null`, empty versions,
unknown names and the number of texts. The domain checks the rules.

## Changed endpoints

| Endpoint | Change |
| --- | --- |
| `DELETE …/work-items/{itemId}` | Answer gains `riskLinks`: a list of `RiskLinkModel` (`riskId`, `workItemId`) with the former ids of the items. Clears these links |
| `POST …/work-items/restore` | Request gains `riskLinks`, required. Sets a link when the risk exists and has none to a work item. Others are ignored, also those that name an item outside the request |
| `DELETE …/boundaries/{boundaryId}` | Answer gains `linkedRiskIds`. Clears these links |
| `POST …/boundaries/restore` | Request gains `linkedRiskIds`, required. As for work items |
| `DELETE …/areas/{areaId}` | Same contract. Clears the links to its items |
| `DELETE /api/projects/{projectId}` | Deletes the risks. Declares the 409 it can answer when others keep changing the project (`ProjectBusy`) |

## Refusals the client has to explain

| Answer | What the member sees |
| --- | --- |
| 409 `RiskChanged` on a typed value | Someone changed this risk. The typed text stays, with "Load latest" |
| 409 `RiskChanged` on a choice | The choice was not stored, because someone changed the risk. The latest version is shown |
| 409 `RiskMoveTargetChanged` | The risk was not moved. The list shows the latest order |
| 409 `RiskListBusy` | Others are changing the risks. Nothing was changed, try again |
| 404 while editing, the project still exists | Someone deleted this risk. The text stays, with "Save as new risk" and "Discard" |
| 400 `RiskLimitReached` | A project can have at most 500 risks |
| 400 `RiskWorkItemNotFound`, `RiskBoundaryNotFound` | The work item or boundary no longer exists. The list to choose from is fetched again |

## Test matrix

One class per action in `Drozdimate.Server.Tests/Projects/Risks`. Each asserts the answer and the stored state.

| Endpoint | Success | Edge | Failure |
| --- | --- | --- | --- |
| List | All values, in order | None; 500 | |
| Add | One; several in order | 500 characters; the 500th; same text twice; line breaks and spaces; two adds at once | No text; empty; 501 characters among valid ones: nothing stored; the 501st: nothing stored |
| Text, description, note | Stored, new version | Limits reached exactly; empty description and note; after a move and after its link was cleared: stored | One over; empty text; old version; unknown risk |
| Rating | Every likelihood and impact; replaced; removed | Own impact stays | Only one of the two; unknown name; old version; property missing |
| Own impact | Set, replaced, removed | 0; 10,000; two decimals; without a rating | -0.01; 10,000.01; three decimals; old version; property missing |
| Response | Every one; removed | The note stays | Unknown name; old version |
| Work item, boundary | Linked, replaced, removed | A branch; two risks to one entry; the entry is deleted at the same moment: refused or cleared, never a 500 | Unknown entry; **entry of another project**; old version; property missing |
| Place | First, middle, last | Same place; version unchanged | Neighbor gone or the risk itself |
| Duplicate | Copy with every value after the original | First, last; a risk with only a text | Limit; unknown risk |
| Delete | Gap closed, complete copy | The only one | Unknown; deleted already |
| Restore | Same content in its place | Neighbors gone; work item gone, boundary gone, both gone: flags | Limit; invalid value |
| Work item delete and restore | Links cleared, then back; versions of the risks unchanged | Branch with links at several levels; risk deleted meanwhile; risk linked elsewhere meanwhile; no links | Links that name a foreign risk or item: ignored |
| Boundary delete and restore | As for work items | As for work items | As for work items |
| Area delete | Links cleared, risks stay | No links; a link is made at the same moment: cleared, never a 500 | |
| Project delete | Risks gone, also linked ones | | |
| Every change | Repeat with the same key: first answer, one effect | | Key missing; key with other content |
| Access | | | All 14 actions in `ProjectEndpoints`; 401, 403; every change without `X-CSRF` |
| Seed | The situations of FR-024 and the [expected numbers](../seed-risks.md#expected-numbers) | A second run | |
| Database | | The checks refuse half a rating, unknown names, an own impact outside its limits and an empty text, written past the domain | |

`ProjectEndpointScenario` gains a risk with every value and both links, and `ReadStoredAsync` describes the risks, so the comparison sees every change.
