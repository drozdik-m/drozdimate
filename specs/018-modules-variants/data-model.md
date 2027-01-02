# Data Model: Modules and Variants

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

## Domain (`Drozdimate.Domain/Projects`, new types in `Projects/Variants`)

### Value objects and enumerations

| Type | Rules, in this order | Codes |
|------|----------------------|-------|
| `ModuleName`, `VariantName` | Trimmed; line breaks become spaces; not empty; at most 60 | `ModuleNameEmpty`, `ModuleNameTooLong`; `VariantNameEmpty`, `VariantNameTooLong` |
| `ModuleDescription` | At most 1,000, kept as entered; empty means none | `ModuleDescriptionTooLong` |
| `ModuleColor` | `StaticEnumeration`: `violet`, `indigo`, `blue`, `cyan`, `teal`, `olive`, `orange`, `brown`, `pink`, `gray`, in this order | |

Lengths count UTF-16 code units. Names are compared with `Project.IsSameName`, as those of areas.

### `VariantPlan` (child entity, 1:1 with `Project`)

`MaxModules = 30`, `MaxVariants = 10`, `Id`, `Modules` and `Variants` (by position), `ConcurrencyToken`. Its mutators are `internal`.

**Invariants** after every method: both limits; positions of each list are exactly 1..n; names are unique within each list; a variant contains only modules of this plan, each at most once.

The token changes with every change of either list. Only EF checks it, and it is not on the API. A lost race runs again, up to 3 times.

### `ProjectModule` and `ProjectVariant` (child entities)

| Member | `ProjectModule` | `ProjectVariant` |
|--------|-----------------|------------------|
| `Id` | Version 7 GUID | Version 7 GUID |
| `Position` | 1 to the number of modules | 1 to the number of variants |
| `Name` | `ModuleName` | `VariantName` |
| `Color`, `Description` | `ModuleColor`, `ModuleDescription` | – |
| `ModuleIds` | – | The modules it contains. Stored as `ProjectVariantModule` rows (`Id`, `ModuleId`) |
| `ConcurrencyToken` | New with name, description and color | New with the name. A tick keeps it, because adding a module twice has one result |

### Entries (changed)

`ProjectWorkItem`, `ProjectRisk` and `ProjectBoundary` gain `ModuleId` (`Guid?`), the own module, and `ModuleConcurrencyToken`. Each change of the own module gives the entry a new
`ModuleConcurrencyToken` and keeps its other versions. For work items it also gives `WorkBreakdown` a new version ([R-04](./research.md#r-04-two-members-assign-the-same-entry)).

**Invariant** of `WorkBreakdown`: on the way from the top of an area to any leaf, at most one item has an own module ([R-06](./research.md#r-06-one-own-module-on-each-way-to-a-leaf)).

### Derived (never stored)

| Value | Rule |
|-------|------|
| Module of a work item | Its own, else that of the nearest item above that has one, else none |
| Module of a risk | That of its linked work item if it has one, else its own, else none |
| Module of a boundary | Its own, else none |

### `VariantContent`

Created by `Project.ContentOf(Guid? variantId)`. Without a variant it contains everything.

| Entry | Contained when |
|-------|----------------|
| Leaf, risk, boundary | It has no module, or the variant contains it |
| Branch | At least one leaf below it is contained |

Whether an item is a leaf follows from all items ([R-08](./research.md#r-08-what-a-variant-contains)).

### `Project` (changed)

Added: `VariantPlan? VariantPlan`, created in `Project.Create` and `null` when not loaded. Unknown modules, variants and entries in the path are a `BusinessNotFoundException` (404).

| Method | Behaviour | Refusals |
|--------|-----------|----------|
| `AddModule(name)` → module | Last place; the first color that the fewest modules have | `ModuleLimitReached`, `ModuleNameTaken` |
| `RenameModule`, `DescribeModule`, `RecolorModule` `(id, value, expectedVersion)` | Replaces the value | `ModuleNameTaken`; 409 `ModuleChanged` |
| `MoveModule(id, afterModuleId?)` | After the neighbor, or first. The same place changes nothing | 409 `ModuleMoveTargetChanged` |
| `RemoveModule(id, ModuleEntryCounts expected)` | Clears it at every entry and in every variant, closes the gap. Needs all lists | 409 `ModuleEntriesChanged` when one of the three counts has grown |
| `AddVariant(name)` → variant | Last place, without modules | `VariantLimitReached`, `VariantNameTaken` |
| `RenameVariant(id, name, expectedVersion)` | Replaces the name | `VariantNameTaken`; 409 `VariantChanged` |
| `IncludeModule(variantId, moduleId, isIncluded)` | Adds or removes the module. The same state changes nothing | `ModuleNotFound` |
| `MoveVariant(id, afterVariantId?)` | As for modules | 409 `VariantMoveTargetChanged` |
| `DuplicateVariant(id)` → variant | Directly after the original, same modules, free name ([R-21](./research.md#r-21-names-of-copies)) | `VariantLimitReached` |
| `RemoveVariant(id)` | Closes the gap. Entries do not change | |
| `AssignWorkItem(itemId, moduleId?, expectedVersion)` → changes | Sets or removes the own module; removes those below | `ModuleNotFound`; 409 `EntryModuleChanged`, `WorkItemFollowsModule` |
| `RestoreWorkItemModules(itemId, moduleId?, expectedVersion, below)` → changes | [R-07](./research.md#r-07-undo-of-an-assignment-to-a-branch-and-of-a-move) | 409 `EntryModuleChanged`, `WorkItemFollowsModule` |
| `AssignRisk(riskId, moduleId?, expectedVersion)` | Needs the work items, because a risk that follows its work item cannot be assigned | `ModuleNotFound`; 409 `EntryModuleChanged`, `RiskFollowsWorkItem` |
| `AssignBoundary(boundaryId, moduleId?, expectedVersion)` | Sets or removes it | `ModuleNotFound`; 409 `EntryModuleChanged` |
| `CountEntries(moduleId)` → `ModuleEntryCounts` | Leaves, risks and boundaries that have or follow it. A risk whose own module is inactive does not count | |
| `ContentOf(variantId?)`, `CalculateSummary(variantId?)` | Share-based impacts use the effort of the variant. Needs the plan. Without a variant: the numbers of before | `ExportVariantNotFound` |
| `MoveWorkItem` | **Changed**: returns the own modules it removed | As before |
| `DuplicateWorkItem`, `DuplicateRisk`, `DuplicateBoundary` | **Changed**: copy the own modules | As before |
| `RemoveWorkItem`, `RemoveRisk`, `RemoveBoundary` | **Changed**: the copy contains the own modules | As before |
| `RestoreWorkItems`, `RestoreRisk`, `RestoreBoundary` | **Changed**: restore the own modules and say when one is gone. Need the plan | As before |

Records:

| Record | Properties |
|---|---|
| `ModuleEntryCounts` | `WorkItems`, `Risks`, `Boundaries` |
| `ModuleChange` | `WorkItemId`, `ModuleId`, `PreviousModuleId`, `Version` (the new `ModuleConcurrencyToken`) |
| `ModuleToRestore` | `WorkItemId`, `ModuleId`, `ExpectedVersion`; the items of `below` |
| `DeletedWorkItem`, `DeletedRisk`, `DeletedBoundary` | + `ModuleId` |
| `RestoredWorkItems`, `RestoredRisk`, `RestoredBoundary` | + `ModuleRemoved`: at least one own module no longer exists |

Tests compare all properties of an entry with those of its duplicate and of its deleted copy, so the copies gain `ModuleId` in the same step as the entries. `ModuleConcurrencyToken` joins the versions that these tests list as not copied.

### `SummaryCalculator` (changed)

It gets a `VariantContent`. Areas, work items, totals, final numbers, risks, what stands out and the to-dos 1, 3, 5, 6, 7, 9 and 10 use the contained entries. The to-dos 2, 4, 8 and 11 use all entries.

`SummaryTodoKind` gains `describe-modules` (number 12): the number of modules without a description, in the whole project. `ProjectSummary` gains `Content`, the `VariantContent` it was calculated from. The export takes its boundaries, risks and left-out modules from there.

### Error codes

| Code | Status |
|------|--------|
| The codes of the value objects, `ModuleLimitReached`, `ModuleNameTaken`, `VariantLimitReached`, `VariantNameTaken`, `ModuleNotFound`, `ExportVariantNotFound` | 400 |
| `ModuleChanged`, `ModuleMoveTargetChanged`, `ModuleEntriesChanged`, `VariantChanged`, `VariantMoveTargetChanged`, `EntryModuleChanged`, `WorkItemFollowsModule`, `RiskFollowsWorkItem` | 409 |

### Changes over time

```text
own module of a work item:  none ──assign──> module ──assign──> other module or none
                              ^                 │
                              └─────────────────┴── an item above gets a module, or the item moves below one that has it; the module is deleted
risk with an own module:    active ──link to an item with a module──> inactive ──link removed, or the item has no module any more──> active
```

## Database (`db/DrozdimateDb/projects`)

**`VariantPlan.sql`** (new): `Id` PK; `ProjectId`, `FK_VariantPlan_Project_ProjectId` with cascade and `UX_VariantPlan_ProjectId`; `ConcurrencyToken`. All `UNIQUEIDENTIFIER NOT NULL`.

**`ProjectModule.sql`** (new)

| Column | Type | Constraint |
|--------|------|------------|
| `Id` | `UNIQUEIDENTIFIER NOT NULL` | PK |
| `VariantPlanId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectModule_VariantPlan_VariantPlanId`, cascade |
| `Position` | `INT NOT NULL` | `CK_ProjectModule_Position`: `>= 1` |
| `Name` | `NVARCHAR(60) NOT NULL` | `CK_ProjectModule_Name`: `LEN > 0` |
| `Color` | `NVARCHAR(32) NOT NULL` | `CK_ProjectModule_Color`: one of the ten |
| `Description` | `NVARCHAR(1000) NOT NULL` | |
| `ConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | |

**`ProjectVariant.sql`** (new): `Id`, `VariantPlanId` (`FK_ProjectVariant_VariantPlan_VariantPlanId`, cascade), `Position`, `Name` and `ConcurrencyToken` as above.

**`ProjectVariantModule.sql`** (new): `Id` PK; `VariantId` (`FK_ProjectVariantModule_ProjectVariant_VariantId`, cascade); `ModuleId` (`FK_ProjectVariantModule_ProjectModule_ModuleId`, **no** cascade, because it would be a second path from the
plan).

**Changed**: `ProjectWorkItem.sql`, `ProjectRisk.sql` and `ProjectBoundary.sql` gain `ModuleConcurrencyToken UNIQUEIDENTIFIER NOT NULL`, and `ModuleId UNIQUEIDENTIFIER NULL` with `FK_{table}_ProjectModule_ModuleId`, **no** cascade ([R-03](./research.md#r-03-how-an-entry-points-to-its-module)).

| Index | Serves |
|-------|--------|
| `UX_ProjectModule_VariantPlanId_Name`, `UX_ProjectVariant_VariantPlanId_Name` | One name per project; load of the lists; the foreign key |
| `UX_ProjectVariantModule_VariantId_ModuleId` | One tick; load; the foreign key |
| `IX_ProjectVariantModule_ModuleId`, `IX_ProjectWorkItem_ModuleId`, `IX_ProjectRisk_ModuleId`, `IX_ProjectBoundary_ModuleId` | Check of the foreign key when a module is deleted |

No column has a default. No unique index covers a position, as in the other lists. The four files need a `<Build Include>` in `DrozdimateDb.sqlproj` after `ProjectArea.sql`.

## EF Core mapping

- `ProjectConfiguration`: `HasOne(VariantPlan)` with the shadow key `ProjectId`, cascade, **no** `AutoInclude`.
- `VariantPlanConfiguration`: version as concurrency token; `Modules` and `Variants` over their backing fields, cascade, `AutoInclude`. `ProjectVariantConfiguration` includes the modules of a variant.
- The configurations of the three entries gain `HasOne<ProjectModule>()` without a navigation, `ClientNoAction`, and `ModuleConcurrencyToken` as a concurrency token. Each configuration holds the names of its constraints as constants for `ProjectRaces`.
- No new entity gets a `DbSet`. All are read through `Project`, which has the membership filter.

## Loading per use case

| Use case | Plan | Work items | Risks | Boundaries |
|----------|------|------------|-------|------------|
| Lists of modules and variants; every change of them except the next row | Yes | No | No | No |
| Delete a module | Yes | All | All | All |
| Assign a work item; undo of it | Yes | All | No | No |
| Assign a risk | Yes | All | All | No |
| Assign a boundary | Yes | No | No | All |
| Restore a work item, risk or boundary | **Yes** | As before | As before | As before |
| Export | **Yes** | As before | As before | As before |
| Delete the project or an area; move, duplicate or delete an entry; any other request | No | As before | As before | As before |

## Contracts (`Drozdimate.Business.Api/Projects/Variants`)

`ProjectModuleLimits`, `ProjectVariantLimits`, `ProjectVariantErrorCodes`, the enum `ModuleColorModel`, and the models and requests of [http-api.md](./contracts/http-api.md). Each request has its validator in the same file.

## Browser

| Value | Where | Lifetime |
|---|---|---|
| Modules, variants | Query cache, each with its queue | The visit |
| Chosen variant | `localStorage`, `drozdimate.variant.{projectId}`: an id or `all` | The device |
| Mode "Assign several" and its picked choice | State of the page | Until "Done", Escape or leaving the section |
| Undo of an assignment to a branch, or of a move that removed own modules | The message | Ten seconds |
