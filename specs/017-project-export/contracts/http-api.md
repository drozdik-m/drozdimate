# HTTP API: Project Export

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md) | **Research**: [../research.md](../research.md)

## New: `GET /api/projects/{id:guid}/export`

On `ProjectsController`, `EndpointName` `GetProjectExport`, summary "Everything an export of a project can contain".

| Aspect | Contract |
| --- | --- |
| Query | `documents` (boolean, default `false`): whether current documents come with their contents |
| 200 | `ProjectExportModel` |
| Other answers | 401, 403, 404 (unknown project, or not a member), 503. An unreadable `documents` answers 400 |
| Empty project | 200 with empty lists. The browser decides that there is nothing to export |
| Policy | `AppUser`, from `ApiControllerBase`. Data is limited by the membership filter |
| CSRF, idempotency key | None, as for every read |

`GetProjectExportQuery(Guid ProjectId, bool WithDocuments)` in `Business/Projects/Export`. The handler reads with `AsNoTracking`, `AsSplitQuery` and `IgnoreAutoIncludes`, calls `CalculateSummary()` and maps the result.
`ExportedAt` comes from `TimeProvider`.

## Models

In `Business.Api/Projects/Export`. No versions, because nothing is sent back. Numbers are exact and in MH; shares are in percent.

```jsonc
// ProjectExportModel
{
  "exportedAt": "2026-12-30T10:15:00+00:00",
  "name": "Test project",
  "warranty": 20,
  "rangeConfidence": 80,
  "leafCount": 100,
  "estimatedLeafCount": 86,
  "estimate": {                              // null when nothing is estimated
    "finalWithoutWarranty": { "expected": 2529.0, "low": 0, "high": 0 },
    "finalWithWarranty": { "expected": 3034.9, "low": 0, "high": 0 },
    "withoutWarranty": { "min": 0, "mostLikely": 0, "max": 0, "expected": 0 },     // EffortNumbersModel
    "warranty": { },                         // EffortNumbersModel
    "withWarranty": { }                      // EffortNumbersModel
  },
  "riskRange": {                             // null when nothing is estimated or no risk counts
    "noneHappens": { "extraEffort": 0, "withoutWarranty": 0, "withWarranty": 0 },
    "onAverage": { },
    "allHappen": { }
  },
  "areaShareTotal": 100,
  "hasCompleteAreaShares": true,
  "areas": [
    { "id": "0197…", "name": "Analysis", "targetShare": 8, "leafCount": 9, "estimatedLeafCount": 9,
      "numbers": { }, "actualShare": 8.3, "status": "on-target" }                  // numbers, actualShare and status may be null
  ],
  "workItems": [                             // in reading order
    { "id": "0197…", "areaId": "0197…", "parentWorkItemId": null, "level": 1, "isBranch": true, "name": "…", "description": "",
      "leafCount": 5, "estimatedLeafCount": 3, "numbers": { } }
  ],
  "widestEstimates": [ { "workItemId": "0197…", "gap": 0, "shareOfProject": 0 } ],
  "risks": [                                 // in their order
    { "id": "0197…", "text": "…", "description": "", "rating": { "likelihood": "possible", "impact": "major" }, "level": "high",
      "impact": 0, "isImpactEntered": false, "expected": 0, "response": "reduce", "responseNote": "", "workItemId": null, "boundaryId": null }
  ],
  "riskTotals": { "reserve": 404.6, "reserveShare": 16.0, "lowCount": 4, "mediumCount": 2, "highCount": 3, "notRatedCount": 2, "withoutImpactCount": 0 },
  "costliestRisks": [ { "riskId": "0197…", "shareOfProject": 0 } ],
  "todos": [ { "kind": "estimate-work-items", "count": 14, "outOf": 100 } ],
  "boundaries": [ { "id": "0197…", "type": "exclusion", "text": "…", "description": "", "sourceDocumentId": null } ],
  "documents": [                             // all of them, in their order
    { "id": "0197…", "name": "Client brief", "state": "current", "shortDescription": "", "origin": "",
      "lastChangedAt": "2026-12-30T10:15:00+00:00", "content": null }              // null when it was not asked for, and for an outdated one
  ]
}
```

Values shown as 0 or `{ }` are placeholders for the shape.

- **Reused**: `RiskRatingModel`, `RiskResponseModel`, `ProjectBoundaryTypeModel`, `ProjectDocumentStateModel`.
- **New enums**: `ShareStatusModel`, `RiskLevelModel` and `SummaryTodoKindModel`, with the names of the [data model](../data-model.md#server-drozdimatedomainprojectssummary). Their domain types become `StaticEnumeration`, as the constitution
  asks for an enumeration on the API, and each pair gets its `EnumerationStructMappingTests`.
- **Risks**: `rating` and `level` are `null` while a risk is not rated. `impact` and `expected` are `null` while the effort is not known, because the risk is not rated or nothing is estimated.
- **Links**: `workItemId`, `boundaryId` and `sourceDocumentId` are `null` when their target is not in the same answer ([R-02](../research.md#r-02-one-endpoint)).

## Removed

`GET /api/projects/{projectId}/documents/context` (`GetProjectContext`), `ProjectContextModel` and the code `ProjectContextEmpty` ([R-06](../research.md#r-06-the-marks-around-documents)). The browser is its only caller, and both are deployed together.

## Tests

| File | Covers |
| --- | --- |
| `Domain.Tests/Projects/Summary/WorkItemSummaryTests.cs` | Reading order over areas and levels; sums of branches on several levels; a branch with nothing, some and everything estimated; a kept estimate of a branch; a leaf with 0; 8 levels |
| `Server.Tests/Projects/Export/GetProjectExportTests.cs` | Every list in its order with all values; an empty project; nothing estimated; documents with and without contents; an unreadable `documents`; no content for an outdated one, but its name; links; a change stored just before; the clock |
| `Server.Tests/Projects/Export/ShareStatusMappingTests.cs`, `RiskLevelMappingTests.cs`, `SummaryTodoKindMappingTests.cs` | Each pair of enumeration and model |
| `Server.Tests/Projects/ProjectEndpoints.cs` | The new endpoint in the membership tests, instead of the removed one |
| `Server.Tests/Projects/ProjectsAccessTests.cs` | 401 without a session, 403 without the role |
| `Server.Tests/Admin/SeedTestProjectTests.cs` | The answer for the seeded project has the values of FR-029 |

Removed with their code: `GetProjectContextTests`, `ComposeContextTests`, `BoundaryContextTests`, and the entries for `ComposeContext` in `BoundariesLoadingTests` and `DocumentsLoadingTests`. `LineBreaks.Split` loses its only caller and goes too.
