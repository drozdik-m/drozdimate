# Data Model: Project Risks

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

## Domain (`Drozdimate.Domain/Projects`, new types in `Projects/Risks`)

### Value objects and enumerations

| Type | Rules, in this order | Codes |
|------|----------------------|-------|
| `RiskText` | Every line break becomes a space; trimmed; not empty; at most 500 | `RiskTextEmpty`, `RiskTextTooLong` |
| `RiskDescription` | At most 5,000, kept as entered; empty means none | `RiskDescriptionTooLong` |
| `RiskResponseNote` | At most 5,000, kept as entered; empty means none | `RiskResponseNoteTooLong` |
| `RiskImpactMh` (`decimal`) | 0 to 10,000; at most 2 decimals | `RiskImpactMhOutOfRange`, `RiskImpactMhTooPrecise` |
| `RiskLikelihood` | `StaticEnumeration` with `Probability`: `Rare` 0.05, `Unlikely` 0.20, `Possible` 0.40, `Likely` 0.70 | |
| `RiskImpact` | `StaticEnumeration` with `ProjectShare`: `Minor` 0.01, `Moderate` 0.03, `Major` 0.10, `Severe` 0.25 | |
| `RiskResponse` | `StaticEnumeration`: `Avoid`, `Reduce`, `Transfer`, `Accept` | |
| `RiskRating` | `Likelihood` and `Impact`, always both. `Level` → `RiskLevel` by the table of FR-010 | |

`RiskLevel` is an enum: `Low`, `Medium`, `High`. Lengths count UTF-16 code units.

### `ProjectRisk` (child entity)

| Member | Meaning |
|--------|---------|
| `Id` | Version 7 GUID |
| `Position` | 1 to the number of risks, gap-free |
| `Text`, `Description`, `ResponseNote` | See above |
| `Rating` | `RiskRating?`; `null` is not rated |
| `ImpactMh` | `RiskImpactMh?` |
| `Response` | `RiskResponse?` |
| `WorkItemId`, `BoundaryId` | `Guid?`, entries of the same project |
| `ConcurrencyToken` | [R-03](./research.md#r-03-versions) |
| `EffortIn(double? projectEffort)` → `RiskEffort` | `Impact` and `Expected` (both `double?`), by FR-013. Calculated, not mapped |

| Rating | Own impact | Project effort | `Impact` | `Expected` |
|---|---|---|---|---|
| any or none | set | any | own impact | probability × own impact; `null` without a rating |
| set | none | known | share × project effort | probability × impact |
| set | none | `null` | `null` | `null` |
| none | none | any | `null` | `null` |

### `RiskList` (child entity, 1:1 with `Project`)

`MaxRisks = 500`, `Id`, `Risks` (by position), `ConcurrencyToken`. Its mutators are `internal`.

**Invariants** after every method: at most `MaxRisks`; positions are exactly 1..n.

### `RiskReserve` (record)

`RiskCount`, `NotRatedCount`, `WithoutImpactCount` (rated, but without an own impact while nothing is estimated), `Effort` (`double?`, `null` when no risk counts).

### `Project` (changed)

Added: `RiskList? RiskList`, created in `Project.Create` and `null` when not loaded. An unknown risk is a `BusinessNotFoundException` (404). Every method
with `expectedVersion` refuses an outdated one with 409 `RiskChanged` and gives the risk a new version.

| Method | Behaviour | Refusals |
|--------|-----------|----------|
| `AddRisks(texts)` → risks | Appends all, in order, or none | `RiskLimitReached` |
| `ChangeRiskText`, `DescribeRisk`, `NoteRiskResponse` `(id, value, expectedVersion)` | Replaces the text | |
| `RateRisk(id, rating?, expectedVersion)` | Sets or removes the rating | |
| `SetRiskImpactMh(id, impactMh?, expectedVersion)` | Sets or removes it | |
| `RespondToRisk(id, response?, expectedVersion)` | Sets or removes it; the note stays | |
| `LinkRiskToWorkItem(id, itemId?, expectedVersion)` | Needs the work items | `RiskWorkItemNotFound` |
| `LinkRiskToBoundary(id, boundaryId?, expectedVersion)` | Needs the boundaries | `RiskBoundaryNotFound` |
| `MoveRisk(id, afterRiskId?)` | After the neighbor, or first. The same place changes nothing | 409 `RiskMoveTargetChanged` |
| `DuplicateRisk(id)` → risk | Copy with everything, directly after the original | `RiskLimitReached` |
| `RemoveRisk(id)` → `DeletedRisk` | Closes the gap | |
| `RestoreRisk(DeletedRisk)` → `RestoredRisk` | New id, after the nearest former neighbor. Drops links to entries that are gone. Needs work items and boundaries | `RiskLimitReached` |
| `CalculateRiskReserve()` → `RiskReserve` | From `CalculateEffort()`. Needs the work items | |
| `RemoveWorkItem(id)`, `RemoveBoundary(id)` | **Changed**: also clear the links and return them. Need the risks | As before |
| `RestoreWorkItems(deleted)`, `RestoreBoundary(deleted)` | **Changed**: also return the links ([R-06](./research.md#r-06-links-return-with-an-undo)). Need the risks | As before |
| `RemoveArea(…)` | **Changed**: also clears the links to its items. Needs the risks | As before |

Records:

| Record | Properties |
|---|---|
| `DeletedRisk` | `PreviousRiskIds` (nearest first), and every value of the risk |
| `RestoredRisk` | `Risk`, `WorkItemRemoved`, `BoundaryRemoved` |
| `DeletedWorkItems` | + `RiskLinks`: list of `RiskLink(RiskId, WorkItemId)` with the former item ids |
| `DeletedBoundary` | + `LinkedRiskIds` |

- `WorkBreakdown` and `BoundaryList` know nothing about risks; `Project` adds the links to their records.
- A test compares the properties of `ProjectRisk` with those of `DeletedRisk` and of a copy, so a value added later is not forgotten.
- Duplicating a work item or a boundary does not touch risks (FR-023).

### Error codes

| Code | Status |
|------|--------|
| `RiskTextEmpty`, `RiskTextTooLong`, `RiskDescriptionTooLong`, `RiskResponseNoteTooLong`, `RiskImpactMhOutOfRange`, `RiskImpactMhTooPrecise`, `RiskLimitReached`, `RiskWorkItemNotFound`, `RiskBoundaryNotFound` | 400 |
| `RiskChanged`, `RiskMoveTargetChanged`, `RiskListBusy` | 409 |

### Changes over time

```text
rating:  none <──set / remove──> one cell           own impact, response: the same
link:    none ──link──> entry ──link──> other entry or none
                          └── entry deleted ──> none ──delete undone, no other link──> entry (new id)
risk:    add ──> exists ──remove──> gone ──restore (same visit)──> new risk with the same content
```

## Database (`db/DrozdimateDb/projects`)

**`RiskList.sql`** (new): `Id` PK; `ProjectId`, `FK_RiskList_Project_ProjectId` with cascade and `UX_RiskList_ProjectId`; `ConcurrencyToken`. All
`UNIQUEIDENTIFIER NOT NULL`.

**`ProjectRisk.sql`** (new)

| Column | Type | Constraint |
|--------|------|------------|
| `Id` | `UNIQUEIDENTIFIER NOT NULL` | PK |
| `RiskListId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectRisk_RiskList_RiskListId`, cascade |
| `Position` | `INT NOT NULL` | `CK_ProjectRisk_Position`: `>= 1` |
| `Text` | `NVARCHAR(500) NOT NULL` | `CK_ProjectRisk_Text`: `LEN > 0` |
| `Description` | `NVARCHAR(MAX) NOT NULL` | `CK_ProjectRisk_Description`: `DATALENGTH <= 10000` |
| `Likelihood` | `NVARCHAR(32) NULL` | `CK_ProjectRisk_Likelihood`: one of the four |
| `Impact` | `NVARCHAR(32) NULL` | `CK_ProjectRisk_Impact`: one of the four |
| | | `CK_ProjectRisk_Rating`: `Likelihood` and `Impact` are both `NULL` or both set |
| `ImpactMh` | `DECIMAL(7, 2) NULL` | `CK_ProjectRisk_ImpactMh`: 0 to 10,000 |
| `Response` | `NVARCHAR(32) NULL` | `CK_ProjectRisk_Response`: one of the four |
| `ResponseNote` | `NVARCHAR(MAX) NOT NULL` | `CK_ProjectRisk_ResponseNote`: `DATALENGTH <= 10000` |
| `WorkItemId` | `UNIQUEIDENTIFIER NULL` | `FK_ProjectRisk_ProjectWorkItem_WorkItemId`, **no** cascade ([R-04](./research.md#r-04-the-links-in-the-database)) |
| `BoundaryId` | `UNIQUEIDENTIFIER NULL` | `FK_ProjectRisk_ProjectBoundary_BoundaryId`, **no** cascade |
| `ConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | |

Indexes: `IX_ProjectRisk_RiskListId` (load of a project's risks), `IX_ProjectRisk_WorkItemId` and `IX_ProjectRisk_BoundaryId` (checks of the foreign keys when an
entry is deleted). No unique index covers the position, as for boundaries. Both files need a `<Build Include>` in `DrozdimateDb.sqlproj` after
`ProjectBoundary.sql`.

## EF Core mapping

- `ProjectConfiguration`: `HasOne(RiskList)` with the shadow key `ProjectId`, cascade, **no** `AutoInclude`.
- `RiskListConfiguration`: version as concurrency token; `Risks` over the backing field, cascade, `AutoInclude`.
- `ProjectRiskConfiguration`: conversions and lengths of the domain; `Rating` as an optional complex property on `Likelihood` and `Impact`, as `Estimate` of a work
  item; version as concurrency token; `HasOne<ProjectWorkItem>()` and `HasOne<ProjectBoundary>()` without navigations, `ClientNoAction`. It holds the names of the two
  constraints as constants.
- Neither entity gets a `DbSet`; both are read through `Project`, which has the membership filter.

## Loading per use case

| Use case | Risks | Work items | Boundaries |
|----------|-------|------------|------------|
| List of risks | All | No | No |
| Every change of a risk except the next two rows | All | No | No |
| Link to a work item; to a boundary | All | All; no | No; all |
| Restore a risk | All | All | All |
| Delete or restore a work item; delete an area; delete the project | **All** | All | No |
| Delete or restore a boundary | **All** | No | All |
| Any other request | No | As before | As before |

`ProjectLoading` gains `ChangeRisksAsync`, with a parameter for the lists to load besides the risks, and the changes of [R-05](./research.md#r-05-a-link-against-a-delete-at-the-same-moment).

## Contracts (`Drozdimate.Business.Api/Projects/Risks`)

`ProjectRiskLimits`, `ProjectRiskErrorCodes`, the enums `RiskLikelihoodModel`, `RiskImpactModel` and `RiskResponseModel`, and the models and requests of
[http-api.md](./contracts/http-api.md). Each request has its validator in the same file.
