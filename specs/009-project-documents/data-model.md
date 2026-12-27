# Data Model: Project Documents

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

## Domain (`Drozdimate.Domain/Projects`)

### Value objects (`Documents/`)

| Type | Rules, in this order | Error codes |
|------|----------------------|-------------|
| `ProjectDocumentName` | Trimmed; not empty; one line; at most 100 | `ProjectDocumentNameEmpty`, `ProjectDocumentNameNotOneLine`, `ProjectDocumentNameTooLong` |
| `ProjectDocumentShortDescription` | At most 1,000, kept as entered | `ProjectDocumentShortDescriptionTooLong` |
| `ProjectDocumentOrigin` | Trimmed; one line; at most 1,000 | `ProjectDocumentOriginNotOneLine`, `ProjectDocumentOriginTooLong` |
| `ProjectDocumentText` | At most 200,000, kept as entered | `ProjectDocumentContentTooLong` |
| `DocumentChange` | `At` and a `UserId` that is not empty | (`ArgumentException`) |
| `ProjectDocumentState` | `StaticEnumeration` with `Current` (`current`) and `Outdated` (`outdated`), see [R-19](./research.md#r-19-the-state-of-a-document-is-a-static-enumeration) | |

Lengths count UTF-16 code units. Optional texts are empty, never `null`. The rules carry the property names `Name`, `ShortDescription`,
`Origin` and `Content`, so messages reach the right field.

`ProjectDocumentDefinition(Name, ShortDescription, Origin, Text)` is what a member enters, like `ProjectAreaDefinition`.

### `ProjectDocument` (child entity)

| Member | Meaning |
|--------|---------|
| `Id` | Version 7 GUID |
| `Name`, `ShortDescription`, `Origin` | See above |
| `State` | `ProjectDocumentState`; `Current` for a new document |
| `Position` | 1 to the number of documents, gap-free |
| `LastChange` | `DocumentChange` of the last add, save or mark |
| `ConcurrencyToken` | Regenerated only by saving the texts |
| `Content` | `ProjectDocumentContent?`; `null` when not loaded ([R-03](./research.md#r-03-documents-that-are-not-loaded-are-null)) |

`ProjectDocumentContent` (child entity) has `Id` and `Text`.

### `Project` (changed)

Removed: `Description`, `UpdateDescription`, `ProjectDescription`.

Added: `MaxDocuments = 50`, `IEnumerable<ProjectDocument>? Documents` (sorted; `null` when not loaded), `DocumentsConcurrencyToken`, and:

| Method | Behaviour | Refusals |
|--------|-----------|----------|
| `AddDocument(definition, userId, now)` | Adds it last, new list version | `ProjectDocumentLimitReached`, `ProjectDocumentNameTaken` |
| `UpdateDocument(id, definition, expectedVersion, userId, now)` | Replaces the four texts, new document version and last change, also when the texts are the same. Needs the content of this document | Not found; `ProjectDocumentChanged` (409); `ProjectDocumentNameTaken` |
| `MarkDocument(id, state, userId, now)` | Sets the state. The same state again changes nothing, the last change included | Not found |
| `MoveDocument(id, position, expectedDocumentsVersion)` | Like `MoveArea`. The same position changes nothing | Not found; `ProjectDocumentsChanged` (409); `ProjectDocumentPositionOutOfRange` |
| `RemoveDocument(id, expectedVersion)` | Removes it and closes the gap, new list version | Not found; `ProjectDocumentChanged` (409) |
| `ComposeContext()` | `ProjectContext(Text, DocumentCount, OutdatedCount)` from the current documents. Needs all contents | `ProjectContextEmpty` when no document is current |

Names are compared like area names: `InvariantCulture`, ignoring case and width. The comparison in `Project` is shared by both. The name
of the document itself is skipped, so its letter case can change.

`ProjectContext` builds the text of [http-api.md](./contracts/http-api.md#text-of-the-context).

### Changes over time

```text
add ──> current ──mark──> outdated ──mark──> current
           └──────── remove ────────┘──> gone (permanent)
```

Texts can be saved and the place changed in both states.

## Database (`db/DrozdimateDb/projects`)

**`Project.sql`**: `Description` and `CK_Project_Description` go; `[DocumentsConcurrencyToken] UNIQUEIDENTIFIER NOT NULL` comes. No
default.

**`ProjectDocument.sql`** (new)

| Column | Type | Constraint |
|--------|------|------------|
| `Id` | `UNIQUEIDENTIFIER` | PK |
| `ProjectId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectDocument_Project_ProjectId`, cascade |
| `Name` | `NVARCHAR(100) NOT NULL` | `CK_ProjectDocument_Name`: `LEN > 0` |
| `ShortDescription` | `NVARCHAR(1000) NOT NULL` | |
| `Origin` | `NVARCHAR(1000) NOT NULL` | |
| `State` | `NVARCHAR(32) NOT NULL` | `CK_ProjectDocument_State`: `current` or `outdated` |
| `Position` | `INT NOT NULL` | `CK_ProjectDocument_Position`: `>= 1` |
| `LastChangedAt` | `DATETIMEOFFSET(7) NOT NULL` | |
| `LastChangedByUserId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectDocument_User_LastChangedByUserId`, no cascade |
| `ConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | |

`UX_ProjectDocument_ProjectId_Name (ProjectId, Name)`, unique: one name per project; serves the foreign key and the load of the list. As for
areas, there is no unique index on the position, because a move rewrites positions row by row.

**`ProjectDocumentContent.sql`** (new)

| Column | Type | Constraint |
|--------|------|------------|
| `Id` | `UNIQUEIDENTIFIER` | PK |
| `DocumentId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectDocumentContent_ProjectDocument_DocumentId`, cascade |
| `Text` | `NVARCHAR(MAX) NOT NULL` | `CK_ProjectDocumentContent_Text`: `DATALENGTH <= 400000` |

`UX_ProjectDocumentContent_DocumentId (DocumentId)`, unique: one content per document; serves the foreign key and its load.

Both new files need a `<Build Include>` in `DrozdimateDb.sqlproj`, after `Project.sql` and `User.sql`.

## EF Core mapping

- `ProjectConfiguration`: `HasMany(Documents)` with the field `_documents`, cascade, **no** `AutoInclude`; the new version is a concurrency
  token.
- `ProjectDocumentConfiguration`: `LastChange` as a complex property (`LastChangedAt`, `LastChangedByUserId`); `HasOne(Content)` without
  `AutoInclude`; version as concurrency token; index name as a constant for the race check.
- `ProjectDocumentContentConfiguration`: `Text` as `nvarchar(max)`.
- One conversion class per text value object. `State` uses the generic `EnumerationConversion<T>`, which this feature adds.

The constitution loads child collections with their root. Documents do not, for the reason `WorkBreakdown` does not: size (deviation 1 of the
[plan](./plan.md#complexity-tracking)). A missing include fails loudly ([R-03](./research.md#r-03-documents-that-are-not-loaded-are-null)).

## Loading per use case

| Use case | Documents | Contents |
|----------|-----------|----------|
| Any other project request | No | No |
| List; add; mark; move; delete | All | None |
| One document | That one | That one |
| Save the texts | All | That one |
| Context | All | All |
| Delete the project | None (database cascade) | None |
