# Data Model: Work Items and Work Breakdown Structure

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

Extends the `Project` aggregate of features 003 and 004
([data model](../004-project-areas/data-model.md)).

## Domain (`Drozdimate.Domain/Projects`, new types in `Projects/WorkItems`)

### Value objects (`TextValueObject`)

| Type | Rules | Codes (detail key) |
| --- | --- | --- |
| `WorkItemName` | Line breaks become spaces (`Normalize`), then trimmed; 1 to 200 characters | `WorkItemNameEmpty`, `WorkItemNameTooLong` (`Name`) |
| `WorkItemDescription` | Stored as entered; empty allowed; at most 5,000 | `WorkItemDescriptionTooLong` (`Description`) |

### `ProjectWorkItem` (child entity)

| Member | Type | Notes |
| --- | --- | --- |
| `Id` | `Guid` | `CreateVersion7` |
| `AreaId` | `Guid` | An area of the project; equal to the parent's |
| `ParentWorkItemId` | `Guid?` | `null` at the top level |
| `Position` | `int` | 1..n among items with the same `AreaId` and `ParentWorkItemId` |
| `Name` | `WorkItemName` | |
| `Description` | `WorkItemDescription` | |
| `ConcurrencyToken` | `Guid` | Regenerated when the name or description changes, not by moves |

Private constructor; `internal` factory and mutators.

### `WorkBreakdown` (child entity, 1:1 with `Project`)

| Member | Notes |
| --- | --- |
| `MaxItems = 1_000`, `MaxLevels = 8` | Constants |
| `Id`, `Items`, `ConcurrencyToken` | The token changes with every structural change ([R-05](./research.md#r-05-versions-and-races)) |
| `IsBranch(itemId)`, `LevelOf(itemId)`, `CountInArea(areaId)` | Derived |

**Invariants** after every method:

- at most `MaxItems` items and `MaxLevels` levels;
- a parent exists, is in the same area, and no item is its own ancestor;
- positions of siblings are exactly 1..n.

### `Project`: additions

`WorkBreakdown? WorkBreakdown`: created in `Project.Create`, `null` when not loaded
([R-02](./research.md#r-02-aggregate-workbreakdown-is-a-child-entity-of-project)). All methods below throw
`InvalidOperationException` when it is `null`. An unknown area or item is a `BusinessNotFoundException` (404).

| Method | Behaviour |
| --- | --- |
| `AddWorkItem(areaId, parentWorkItemId, name)` → item | Appends after the last sibling. Limit and depth checked. A parent in another area counts as unknown |
| `RenameWorkItem(itemId, name, expectedVersion)` | 409 `WorkItemChanged` on an outdated version |
| `DescribeWorkItem(itemId, description, expectedVersion)` | As above |
| `MoveWorkItem(itemId, areaId, parentWorkItemId, afterItemId)` | Moves the subtree. The same place changes nothing, not even the token |
| `DuplicateWorkItem(itemId)` → items | Copies the subtree with new ids as the next sibling. The limit is checked before anything is copied |
| `RemoveWorkItem(itemId)` → `DeletedWorkItems` | Removes the subtree and closes the gap |
| `RestoreWorkItems(DeletedWorkItems)` → `RestoredWorkItems` | New ids, order and fallback of [R-06](./research.md#r-06-undo-of-a-delete) |
| `RemoveArea(areaId, expectedVersion, expectedWorkItemCount)` | **Changed**: 409 `ProjectAreaWorkItemsChanged` when the area has more items than expected; removes them with the area |

`DeletedWorkItems` (record): `AreaId`, `ParentWorkItemId`, `PreviousSiblingIds` (nearest first), and `Items` in tree order,
each with `Id`, `ParentWorkItemId`, `Name` and `Description`. The first item is the subtree's root.
`RestoredWorkItems` (record): the new items, the map of old to new ids, `AtTopLevel`.

### Error codes

| Code | Status | Thrown by |
| --- | --- | --- |
| `WorkItemNameEmpty`, `WorkItemNameTooLong`, `WorkItemDescriptionTooLong` | 400 | Value objects |
| `WorkItemLimitReached` | 400 | Add, duplicate, restore |
| `WorkItemTooDeep` | 400 | Add, move |
| `WorkItemMoveIntoItself` | 400 | Move under itself or its subtree, or after itself |
| `WorkItemRestoreInvalid` | 400 | Restore: no items, duplicate ids, an item whose parent does not come before it, or more than 8 levels |
| `WorkItemChanged` | 409 | Rename, describe |
| `WorkItemMoveTargetChanged` | 409 | Move: the parent is gone or in another area, or the neighbor is not under it |
| `WorkBreakdownBusy` | 409 | The save lost the race three times |
| `ProjectAreaWorkItemsChanged` | 409 | Area deletion |
| `IdempotencyKeyRequired` | 400 | A change of items without a valid `Idempotency-Key` header |
| `IdempotencyKeyReused` | 400 | The key was already used by this person for a different request |

## Database (`db/DrozdimateDb/projects`)

### `WorkBreakdown.sql`

| Column | Type | Constraint |
| --- | --- | --- |
| `Id` | `UNIQUEIDENTIFIER NOT NULL PRIMARY KEY` | |
| `ProjectId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_WorkBreakdown_Project_ProjectId`, `ON DELETE CASCADE`; `UX_WorkBreakdown_ProjectId` |
| `ConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | |

### `ProjectWorkItem.sql`

| Column | Type | Constraint |
| --- | --- | --- |
| `Id` | `UNIQUEIDENTIFIER NOT NULL PRIMARY KEY` | |
| `WorkBreakdownId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectWorkItem_WorkBreakdown_WorkBreakdownId`, `ON DELETE CASCADE` |
| `AreaId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectWorkItem_ProjectArea_AreaId`, no cascade ([R-15](./research.md#r-15-database-cascades)) |
| `ParentWorkItemId` | `UNIQUEIDENTIFIER NULL` | `FK_ProjectWorkItem_ProjectWorkItem_ParentWorkItemId`, no cascade; `CK_ProjectWorkItem_ParentWorkItemId`: not its own `Id` |
| `Name` | `NVARCHAR(200) NOT NULL` | `CK_ProjectWorkItem_Name`: `LEN([Name]) > 0` |
| `Description` | `NVARCHAR(MAX) NOT NULL` | `CK_ProjectWorkItem_Description`: `DATALENGTH <= 10000` (5,000 UTF-16 units; `NVARCHAR(n)` ends at 4,000) |
| `Position` | `INT NOT NULL` | `CK_ProjectWorkItem_Position`: `>= 1` |
| `ConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | |

Indexes: `IX_ProjectWorkItem_WorkBreakdownId` (load of a project's items), `IX_ProjectWorkItem_AreaId` and
`IX_ProjectWorkItem_ParentWorkItemId` (foreign key checks on delete).

### `idempotency/IdempotentRequest.sql`

New schema `idempotency` in `Security/Schemas.sql` ([R-17](./research.md#r-17-idempotency-keys)).

| Column | Type | Constraint |
| --- | --- | --- |
| `Id` | `UNIQUEIDENTIFIER NOT NULL PRIMARY KEY` | |
| `UserId` | `UNIQUEIDENTIFIER NOT NULL` | The person's record id; no foreign key, because entries live for a day only |
| `Key` | `UNIQUEIDENTIFIER NOT NULL` | `UX_IdempotentRequest_UserId_Key` on (`UserId`, `Key`) |
| `Operation` | `NVARCHAR(100) NOT NULL` | Name of the command |
| `RequestHash` | `BINARY(32) NOT NULL` | SHA-256 |
| `Answer` | `NVARCHAR(MAX) NOT NULL` | JSON |
| `CreatedAt` | `DATETIMEOFFSET(7) NOT NULL` | `IX_IdempotentRequest_CreatedAt` (clean-up) |

All three table files are added to `DrozdimateDb.sqlproj`.

## EF Core mapping

- `ProjectConfiguration`: `HasOne(x => x.WorkBreakdown).WithOne()` with the shadow key `ProjectId`, required on the
  dependent, cascade. **No `AutoInclude`.**
- `WorkBreakdownConfiguration`: `ConcurrencyToken.IsConcurrencyToken()`; `Items` over the backing field,
  shadow key `WorkBreakdownId`, cascade, `AutoInclude`.
- `ProjectWorkItemConfiguration`: converters and lengths from the domain, `IsConcurrencyToken()`, and relationships
  without navigations to `ProjectArea` (`AreaId`) and `ProjectWorkItem` (`ParentWorkItemId`), both `ClientNoAction`.
- `ProjectLoading` gains loading with the breakdown (split query) and `ChangeWorkBreakdownAsync`
  ([R-05](./research.md#r-05-versions-and-races)). `DeleteProjectCommand` and `DeleteProjectAreaCommand` load with it.
- `IdempotentRequestConfiguration`: the `IdempotentRequest` class of `Drozdimate.Infrastructure/Idempotency`. It is not an
  aggregate, so it gets no audit columns.

## Contracts (`Drozdimate.Business.Api/Projects/WorkItems`)

| Type | Fields |
| --- | --- |
| `WorkItemLimits` | `NameMaxLength = 200`, `DescriptionMaxLength = 5_000`, `MaxItems = 1_000`, `MaxLevels = 8` |
| `WorkItemErrorCodes` | The work item codes above. `ProjectAreaWorkItemsChanged` is in `ProjectAreaErrorCodes`; the idempotency codes are in `Idempotency/IdempotencyErrorCodes` |
| `ProjectWorkItemModel` | `Id`, `AreaId`, `ParentWorkItemId?`, `Position`, `Name`, `Description`, `IsBranch`, `Version` |
| `ProjectWorkItemsModel` | `Items` |
| `AddWorkItemRequest` | `AreaId`, `ParentWorkItemId?`, `Name` |
| `RenameWorkItemRequest` | `Name`, `Version` |
| `DescribeWorkItemRequest` | `Description`, `Version` |
| `MoveWorkItemRequest` | `AreaId`, `ParentWorkItemId?`, `AfterItemId?` |
| `DeletedWorkItemsModel` | `AreaId`, `ParentWorkItemId?`, `PreviousSiblingIds`, `Items` (`DeletedWorkItemModel`: `Id`, `ParentWorkItemId?`, `Name`, `Description`). The answer of a delete |
| `RestoreWorkItemsRequest` | The same fields, with `Items` as `RestoreWorkItemRequest`. The request of a restore |
| `RestoredWorkItemsModel` | `Items` (`ProjectWorkItemModel`), `Ids` (`OldId`, `NewId`), `AtTopLevel` |

Every request has its validator in the same file. Validators check shape only; the domain checks the rules.
