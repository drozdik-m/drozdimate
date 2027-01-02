# HTTP API: Modules and Variants

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md)

Two new controllers, `ProjectModulesController` (tag "Project modules") and `ProjectVariantsController` (tag "Project variants"), and four new actions on the controllers of the entries. Policy, CSRF header and "404 for outsiders" are as for
areas ([feature 004](../../004-project-areas/contracts/http-api.md)). No anonymous action, no new role.

Every action can also answer 401, 403, 404 (unknown project, or not a member) and 503. Every action has `[EndpointName]`, `[EndpointSummary]` and a `[ProducesResponseType]` per status. Every change requires an `Idempotency-Key`
([feature 005](../../005-work-items-wbs/contracts/http-api.md#idempotency-key)), can answer 400 for it, and can answer 409 `ProjectBusy`.

## `/api/projects/{projectId:guid}/modules`

| Method and path | `EndpointName` | Request | Success | Further statuses |
| --- | --- | --- | --- | --- |
| `GET` | `GetProjectModules` | | 200 `ProjectModulesModel` | |
| `POST` | `AddProjectModule` | `AddProjectModuleRequest` | 200 the module, with its color | 400 name, taken, limit |
| `PUT /{moduleId}/name` | `RenameProjectModule` | `RenameProjectModuleRequest` | 200 the module, new version | 400 name, taken; 409 `ModuleChanged` |
| `PUT /{moduleId}/description` | `DescribeProjectModule` | `DescribeProjectModuleRequest` | 200 the module, new version | 400 description; 409 `ModuleChanged` |
| `PUT /{moduleId}/color` | `RecolorProjectModule` | `RecolorProjectModuleRequest` | 200 the module, new version | 400 color; 409 `ModuleChanged` |
| `PUT /{moduleId}/place` | `MoveProjectModule` | `MoveProjectModuleRequest` | 200 the module | 409 `ModuleMoveTargetChanged` |
| `DELETE /{moduleId}?workItems=5&risks=1&boundaries=1` | `DeleteProjectModule` | | 204 | 400 a count is missing; 409 `ModuleEntriesChanged` |

The counts are those the member agreed to. The delete is refused when one of them has grown (FR-007).

## `/api/projects/{projectId:guid}/variants`

| Method and path | `EndpointName` | Request | Success | Further statuses |
| --- | --- | --- | --- | --- |
| `GET` | `GetProjectVariants` | | 200 `ProjectVariantsModel` | |
| `POST` | `AddProjectVariant` | `AddProjectVariantRequest` | 200 the variant | 400 name, taken, limit |
| `PUT /{variantId}/name` | `RenameProjectVariant` | `RenameProjectVariantRequest` | 200 the variant, new version | 400 name, taken; 409 `VariantChanged` |
| `PUT /{variantId}/modules/{moduleId}` | `IncludeModuleInVariant` | `IncludeModuleRequest` | 200 the variant | 400 `ModuleNotFound` |
| `PUT /{variantId}/place` | `MoveProjectVariant` | `MoveProjectVariantRequest` | 200 the variant | 409 `VariantMoveTargetChanged` |
| `POST /{variantId}/duplicate` | `DuplicateProjectVariant` | | 200 the copy | 400 limit |
| `DELETE /{variantId}` | `DeleteProjectVariant` | | 204 | |

## Assigning, below `/api/projects/{projectId:guid}`

| Method and path | `EndpointName` | Request | Success | Further statuses |
| --- | --- | --- | --- | --- |
| `PUT /work-items/{itemId}/module` | `AssignProjectWorkItemToModule` | `AssignModuleRequest` | 200 `WorkItemModuleChangesModel` | 400 `ModuleNotFound`; 409 `EntryModuleChanged`, `WorkItemFollowsModule` |
| `PUT /work-items/{itemId}/module/restore` | `RestoreProjectWorkItemModules` | `RestoreWorkItemModulesRequest` | 200 `WorkItemModuleChangesModel` | 409 `EntryModuleChanged`, `WorkItemFollowsModule` |
| `PUT /risks/{riskId}/module` | `AssignProjectRiskToModule` | `AssignModuleRequest` | 200 the risk, new `moduleVersion` | 400 `ModuleNotFound`; 409 `EntryModuleChanged`, `RiskFollowsWorkItem` |
| `PUT /boundaries/{boundaryId}/module` | `AssignProjectBoundaryToModule` | `AssignModuleRequest` | 200 the boundary, new `moduleVersion` | 400 `ModuleNotFound`; 409 `EntryModuleChanged` |

Every path with an id also answers 404 for an unknown module, variant or entry in the **path**. An unknown module in a body, or in the path of `IncludeModuleInVariant`, is 400 `ModuleNotFound`. A module of another project is unknown.

Answers contain only created or changed entries, and no calculated number ([R-09](../research.md#r-09-where-the-numbers-are-calculated)).

## Models

```jsonc
// ProjectModulesModel
{
  "items": [
    {                                 // ProjectModuleModel; ordered by position
      "id": "0197…",
      "position": 1,
      "name": "Online payments",
      "color": "violet",              // ModuleColorModel
      "description": "",
      "version": "0197…"              // sent back by changes of name, description and color
    }
  ]
}

// ProjectVariantsModel
{
  "items": [
    {                                 // ProjectVariantModel; ordered by position
      "id": "0197…",
      "position": 1,
      "name": "Basic portal",
      "moduleIds": ["0197…"],         // in the order of the modules
      "version": "0197…"              // sent back by a rename only
    }
  ]
}

// WorkItemModuleChangesModel: every item whose own module changed, the assigned one included
{
  "changes": [
    { "workItemId": "0197…", "moduleId": "0197…", "previousModuleId": null, "moduleVersion": "0197…" }
  ]
}
```

| Type | Properties |
| --- | --- |
| `AddProjectModuleRequest`, `AddProjectVariantRequest` | `name` |
| `RenameProjectModuleRequest`, `RenameProjectVariantRequest` | `name`, `version` |
| `DescribeProjectModuleRequest` | `description`, `version` |
| `RecolorProjectModuleRequest` | `color`, `version` |
| `MoveProjectModuleRequest`, `MoveProjectVariantRequest` | `afterModuleId` or `afterVariantId`; `null` for the first place |
| `IncludeModuleRequest` | `isIncluded` |
| `AssignModuleRequest` | `moduleId` (`null` for none) and `version`, the `moduleVersion` of the entry the member saw. Both are required, so a forgotten `moduleId` is 400 and not "none" |
| `RestoreWorkItemModulesRequest` | `moduleId`, `version`, `below`: up to 1,000 of `{ workItemId, moduleId, version }`. All versions are those of the answer that removed the modules |

## Changed endpoints

| Endpoint | Change |
| --- | --- |
| `GET`, and every change that answers with a work item, risk or boundary | The entry gains `moduleId`, its own module or `null`, and `moduleVersion` |
| `MoveProjectWorkItem` | Answers `MovedWorkItemModel`: `item`, and `moduleChanges` with the own modules the move removed, as in `WorkItemModuleChangesModel` |
| `DeleteProjectWorkItem`, `DeleteProjectRisk`, `DeleteProjectBoundary` | The copy contains `moduleId`, for work items at each item |
| `RestoreProjectWorkItems`, `RestoreProjectRisk`, `RestoreProjectBoundary` | The request takes `moduleId` back. The answer gains `moduleRemoved`: an own module no longer exists. Own modules on one way to a leaf: 400 `WorkItemRestoreInvalid` |
| `GET /api/projects/{id}/export` (`GetProjectExport`) | New query parameter `variantId`. Without it: all work. Unknown: 400 `ExportVariantNotFound`. The answer gains `variant` (`{ id, name }` or `null`) and `leftOutModules` (`[{ name, description }]`). Everything else in it is of the variant, and `workItemId` or `boundaryId` of a risk is `null` when that entry is outside it. `SummaryTodoKindModel` gains `describe-modules` |

## Refusals the client explains

| Code | Text |
| --- | --- |
| `ModuleNameTaken`, `VariantNameTaken` | "Another module has this name." "Another variant has this name." |
| `ModuleLimitReached`, `VariantLimitReached` | "A project can have at most 30 modules." "A project can have at most 10 variants." |
| `ModuleNotFound` | "This module no longer exists." The modules are loaded again |
| `ModuleChanged`, `VariantChanged` | "Someone changed this module after you opened it, so your change was not saved." "Someone changed this variant after you opened it, so your change was not saved." |
| `ModuleMoveTargetChanged`, `VariantMoveTargetChanged` | "Someone changed the place it was moved to." |
| `EntryModuleChanged` | "Someone else has changed the module meanwhile." The list is loaded again |
| `WorkItemFollowsModule`, `RiskFollowsWorkItem` | "Its module now comes from “Payment gateway”." The list is loaded again |
| `ModuleEntriesChanged` | "Meanwhile, more entries have this module." The dialog stays open with the new numbers |
| `ExportVariantNotFound` | Leads to Export: "This variant no longer exists." |

## Test matrix

Each action has tests for success, its edge cases, each refusal in its row, and access: signed out, not a member, unknown project. All 18 new endpoints join `ProjectEndpoints`, so the shared tests of membership and CSRF cover them.

| Area | Beyond the rows above |
| --- | --- |
| Lists | Limits of 30 and 10; names that differ in case and width; 60 and 61 characters; 1,000 and 1,001; order after each add, move, duplicate and delete; the chosen color with 0, 9, 10 and 11 modules |
| Another project | A module of another project of the same member is refused in a variant, at each kind of entry, and in each restore |
| Assigning a branch | Own modules below are removed and named in the answer; the undo brings them back; skips of [R-07](../research.md#r-07-undo-of-an-assignment-to-a-branch-and-of-a-move); the same after a move and the move back |
| Separate versions | An outdated `moduleVersion` is refused, also when the module is the same again; assigning does not refuse an edit with the version from before, and an edit does not refuse an assignment |
| Races | Two assignments of one entry; a branch and an item below it; an assignment and the delete of its module, in both orders; a repeated request with the same key |
| Delete | A module with entries of each kind and ticks; a count that has grown; a project, an area and a branch with modules |
| Move, duplicate, restore | Each row of the table in [R-06](../research.md#r-06-one-own-module-on-each-way-to-a-leaf) |
| Export | Each variant of the seed with its [numbers](../seed-modules.md#expected-numbers); a risk linked to an entry outside the variant; the answer without `variantId` equals that of before, except the new properties and to-do 12 |
| Mapping | `ModuleColor` and `SummaryTodoKind` against their API enums |
