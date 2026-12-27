# Data Model: Project Boundaries

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

## Domain (`Drozdimate.Domain/Projects`, new types in `Projects/Boundaries`)

### Value objects

| Type | Rules, in this order | Codes |
|------|----------------------|-------|
| `BoundaryText` | Every line break becomes a space; trimmed; not empty; at most 500 | `BoundaryTextEmpty`, `BoundaryTextTooLong` |
| `BoundaryDescription` | At most 5,000, kept as entered; empty means none | `BoundaryDescriptionTooLong` |
| `BoundaryType` | `StaticEnumeration`: `Constraint` (`constraint`), `Assumption` (`assumption`), `Exclusion` (`exclusion`) | |

Lengths count UTF-16 code units. The rules carry the property names `Text` and `Description`.

### `ProjectBoundary` (child entity)

| Member | Meaning |
|--------|---------|
| `Id` | Version 7 GUID |
| `Type` | `BoundaryType` |
| `Position` | 1 to the number of boundaries of its type, gap-free |
| `Text`, `Description` | See above |
| `SourceDocumentId` | `Guid?`, a document of the same project |
| `ConcurrencyToken` | Regenerated when a member changes the text, description or source |

### `BoundaryList` (child entity, 1:1 with `Project`)

`MaxBoundaries = 500`, `Id`, `Boundaries`, `ConcurrencyToken` ([R-03](./research.md#r-03-versions-and-races)). Its mutators are `internal`.

**Invariants** after every method: at most `MaxBoundaries` in all; positions of each type are exactly 1..n.

### `Project` (changed)

Added: `BoundaryList? BoundaryList`, created in `Project.Create` and `null` when not loaded. An unknown boundary is a
`BusinessNotFoundException` (404).

| Method | Behaviour | Refusals |
|--------|-----------|----------|
| `AddBoundaries(type, texts)` → boundaries | Appends all to the type, in order, or none | `BoundaryLimitReached` |
| `ChangeBoundaryText(id, text, expectedVersion)` | New version | 409 `BoundaryChanged` |
| `DescribeBoundary(id, description, expectedVersion)` | New version | 409 `BoundaryChanged` |
| `SetBoundarySource(id, documentId?, expectedVersion)` | New version, new list version. Needs the documents | 409 `BoundaryChanged`; `BoundarySourceNotFound` |
| `MoveBoundary(id, type, afterBoundaryId?)` | After the neighbor, or first. Closes the gap in the former type. The same place changes nothing | 409 `BoundaryMoveTargetChanged` |
| `ChangeBoundaryType(id, type)` | Last of the type. The same type changes nothing | |
| `RemoveBoundary(id)` → `DeletedBoundary` | Closes the gap | |
| `RestoreBoundary(DeletedBoundary)` → `RestoredBoundary` | New id; place of [R-07](./research.md#r-07-undo-of-a-delete). Needs the documents | `BoundaryLimitReached` |
| `RemoveDocument(id, expectedVersion)` | **Changed**: also removes it as a source and always renews the list version. Needs the boundaries | As before |
| `ComposeContext()` | **Changed**: includes the boundaries. Needs them | `ProjectContextEmpty` without a current document **and** without a boundary |

- A move after itself is `BoundaryMoveTargetChanged`, because the neighbor is not in the list without the moved boundary.
- `DeletedBoundary` (record): `Type`, `PreviousBoundaryIds` (nearest first), `Text`, `Description`, `SourceDocumentId`.
- `RestoredBoundary` (record): `Boundary`, `SourceRemoved`.
- `ProjectContext` gains `BoundaryCount`. The part with the boundaries is built in `Boundaries/BoundaryContext.cs`.
- A test compares the properties of `ProjectBoundary` with those of `DeletedBoundary`, so a property added later is not forgotten in the undo.

### Error codes

| Code | Status |
|------|--------|
| `BoundaryTextEmpty`, `BoundaryTextTooLong`, `BoundaryDescriptionTooLong`, `BoundaryLimitReached`, `BoundarySourceNotFound` | 400 |
| `BoundaryChanged`, `BoundaryMoveTargetChanged`, `BoundaryListBusy` | 409 |

`IdempotencyKeyRequired` and `IdempotencyKeyReused` exist already.

### Changes over time

```text
add ──> constraint / assumption / exclusion ──move──> any other type, any number of times
           └── remove ──> gone ──restore (same visit)──> new boundary with the same content
source: none ──set──> document ──set──> other document or none
                         └── document deleted ──> none
```

## Database (`db/DrozdimateDb/projects`)

**`BoundaryList.sql`** (new)

| Column | Type | Constraint |
|--------|------|------------|
| `Id` | `UNIQUEIDENTIFIER NOT NULL` | PK |
| `ProjectId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_BoundaryList_Project_ProjectId`, cascade; `UX_BoundaryList_ProjectId` |
| `ConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | |

**`ProjectBoundary.sql`** (new)

| Column | Type | Constraint |
|--------|------|------------|
| `Id` | `UNIQUEIDENTIFIER NOT NULL` | PK |
| `BoundaryListId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectBoundary_BoundaryList_BoundaryListId`, cascade |
| `Type` | `NVARCHAR(32) NOT NULL` | `CK_ProjectBoundary_Type`: one of the three |
| `Position` | `INT NOT NULL` | `CK_ProjectBoundary_Position`: `>= 1` |
| `Text` | `NVARCHAR(500) NOT NULL` | `CK_ProjectBoundary_Text`: `LEN > 0` |
| `Description` | `NVARCHAR(MAX) NOT NULL` | `CK_ProjectBoundary_Description`: `DATALENGTH <= 10000` |
| `SourceDocumentId` | `UNIQUEIDENTIFIER NULL` | `FK_ProjectBoundary_ProjectDocument_SourceDocumentId`, **no** cascade ([R-04](./research.md#r-04-the-source-in-the-database)) |
| `ConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | |

Indexes: `IX_ProjectBoundary_BoundaryListId` (load of a project's boundaries) and `IX_ProjectBoundary_SourceDocumentId` (check of the foreign key when
a document is deleted). As for work items, no unique index covers the position, because a move rewrites positions row by row.

Both files need a `<Build Include>` in `DrozdimateDb.sqlproj`, after `ProjectDocument.sql`. `Project.sql` does not change.

## EF Core mapping

- `ProjectConfiguration`: `HasOne(BoundaryList)` with the shadow key `ProjectId`, cascade, **no** `AutoInclude`.
- `BoundaryListConfiguration`: version as concurrency token; `Boundaries` over the backing field, cascade, `AutoInclude`.
- `ProjectBoundaryConfiguration`: conversions and lengths of the domain, `EnumerationConversion<BoundaryType>`, version as concurrency token, and
  `HasOne<ProjectDocument>()` without a navigation, `ClientNoAction`.
- Neither entity gets a `DbSet`; both are read through `Project`, which has the membership filter.
- Queries use `IgnoreAutoIncludes()`, so they name the items: `Include(e => e.BoundaryList!.Boundaries)`. With the list alone, the project would
  look as if it had no boundaries.

## Loading per use case

| Use case | Boundaries | Documents | Contents |
|----------|-----------|-----------|----------|
| Any other project request | No | As before | As before |
| List | All | No | No |
| Add; text; description; move; type; delete | All | No | No |
| Source; restore | All | All | No |
| Delete a document | All | All | No |
| Context | All | All | All |
| Delete the project | None (database cascade) | None | None |

`ProjectLoading` gains `ChangeBoundariesAsync`, with the idempotency key and the retries of `ChangeWorkBreakdownAsync`. The shared part of both
moves into one private method. For a source and a restore it also loads the documents. `ChangeDocumentsAsync` gets a variant that loads the boundaries, for the delete.

## Contracts (`Drozdimate.Business.Api/Projects/Boundaries`)

`ProjectBoundaryLimits`, `ProjectBoundaryErrorCodes`, `ProjectBoundaryTypeModel`, and the models and requests of
[http-api.md](./contracts/http-api.md). Each request has its validator in the same file.
