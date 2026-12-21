# Data Model: Project Basics

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

## Domain

Module `Projects`, folder `Drozdimate.Domain/Projects`.

### `ProjectName` (value object)

| Member | Meaning |
| --- | --- |
| `const int ValueMaxLength = 100` | Longest name, in UTF-16 code units, after trimming |
| `string Value` | The trimmed name |
| `static ProjectName Create(string value)` | Trims, then validates |

| Rule | Error code |
| --- | --- |
| Not empty after trimming (`null` counts as empty) | `ProjectNameEmpty` |
| At most 100 characters after trimming | `ProjectNameTooLong` |

Equality: ordinal on `Value`. Two projects may share a name; equality only matters for tests and
change detection.

### `ProjectDescription` (value object)

| Member | Meaning |
| --- | --- |
| `const int ValueMaxLength = 50_000` | Longest description, in UTF-16 code units |
| `string Value` | The Markdown text, exactly as given; empty allowed |
| `static ProjectDescription Create(string? value)` | `null` becomes empty; no trimming |
| `static ProjectDescription Empty` | The description of a new project |

| Rule | Error code |
| --- | --- |
| At most 50,000 characters | `ProjectDescriptionTooLong` |

### `ProjectMember` (child entity, `IDomainEntity<Guid>`)

| Member | Meaning |
| --- | --- |
| `Guid Id` | `Guid.CreateVersion7()` |
| `Guid UserId` | The member's `User` record (reference by id to the `Users` module) |

Created only through `Project`. The foreign key to the project is an EF shadow property
(`ProjectId`); the domain does not hold it. Later features add the member's rights here.

### `Project` (aggregate root, `IAggregateRoot<Guid>`)

| Member | Meaning |
| --- | --- |
| `Guid Id` | `Guid.CreateVersion7()` |
| `ProjectName Name` | Current name |
| `ProjectDescription Description` | Current description |
| `IReadOnlyList<ProjectMember> Members` | Over a private `List<ProjectMember>`; never empty |
| `Guid ConcurrencyToken` | Regenerated on every mutation; exposed on the API as `version` |

| Behaviour | Effect | Rejects |
| --- | --- | --- |
| `static Create(ProjectName name, Guid creatorUserId)` | New project, empty description, creator as the only member | `Guid.Empty` creator (`ArgumentException`) |
| `Rename(ProjectName name, Guid expectedVersion)` | Sets the name, new token | Stale version: `ProjectChanged` |
| `UpdateDescription(ProjectDescription description, Guid expectedVersion)` | Sets the description, new token | Stale version: `ProjectChanged` |
| `AddMember(Guid userId)` | Adds a member, new token. No endpoint uses it yet (FR-007); tests seed shared projects with it | Already a member: `ProjectMemberAlreadyAdded`; `Guid.Empty` (`ArgumentException`) |
| `bool IsMember(Guid userId)` | Whether the user is a member | none |

Invariants: name and description are always valid value objects; `Members` holds at least one
entry and no `UserId` twice. A private parameterless constructor with placeholder values exists
for EF only.

Not in this feature: removing members (needs the "last member" rule), per-member rights, soft
delete. Deletion is the handler removing the aggregate; members go with it by cascade.

### Error codes

All are PascalCase, stable, and listed in `Drozdimate.Business.Api/Projects/ProjectErrorCodes.cs`:
`ProjectNameEmpty`, `ProjectNameTooLong`, `ProjectDescriptionTooLong`, `ProjectChanged`,
`ProjectMemberAlreadyAdded`.

## Database

SSDT project `db/DrozdimateDb`. New schema in `Security/Schemas.sql`: `CREATE SCHEMA [projects];`

### `projects.Project` (`db/DrozdimateDb/projects/Project.sql`)

| Column | Type | Rule |
| --- | --- | --- |
| `Id` | `UNIQUEIDENTIFIER NOT NULL` PK | Supplied by the domain |
| `Name` | `NVARCHAR(100) NOT NULL` | `CK_Project_Name`: `LEN([Name]) > 0` |
| `Description` | `NVARCHAR(MAX) NOT NULL` | `CK_Project_Description`: `DATALENGTH([Description]) <= 100000` (50,000 UTF-16 units) |
| `CreatedAt` | `DATETIMEOFFSET(7) NOT NULL` | Audit |
| `UpdatedAt` | `DATETIMEOFFSET(7) NOT NULL` | Audit |
| `ConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | Concurrency |

No index beyond the primary key: projects are read by id, and the list joins from
`ProjectMember`.

### `projects.ProjectMember` (`db/DrozdimateDb/projects/ProjectMember.sql`)

| Column | Type | Rule |
| --- | --- | --- |
| `Id` | `UNIQUEIDENTIFIER NOT NULL` PK | Supplied by the domain |
| `ProjectId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectMember_Project_ProjectId` → `projects.Project(Id)` `ON DELETE CASCADE` |
| `UserId` | `UNIQUEIDENTIFIER NOT NULL` | `FK_ProjectMember_User_UserId` → `users.User(Id)`, no cascade (R-03) |

| Index | Columns | Serves |
| --- | --- | --- |
| `UX_ProjectMember_ProjectId_UserId` | `ProjectId, UserId` (unique) | The membership check on every project request; one membership per user per project; the FK to the project |
| `IX_ProjectMember_UserId` | `UserId` include `ProjectId` | The home page list of a user's projects |

Child table, so no audit columns (the constitution requires them on aggregate tables).

## EF Core mapping

`Drozdimate.Infrastructure`:

- `AppDomainContext`: `DbSet<Project> Projects => Set<Project>();`
- `Configurations/Projects/ProjectConfiguration.cs`: table `Project` in schema `projects`;
  `ValueGeneratedNever()` key; `Name` and `Description` through converters with the domain's
  `ValueMaxLength`; `Description` column type `nvarchar(max)`; `ConcurrencyToken` with
  `IsConcurrencyToken()`; `HasMany(x => x.Members).WithOne().HasForeignKey("ProjectId")`
  `.IsRequired().OnDelete(DeleteBehavior.Cascade)`; navigation with field access and
  `AutoInclude()`.
- `Configurations/Projects/ProjectMemberConfiguration.cs`: table `ProjectMember`;
  `ValueGeneratedNever()` key; `UserId` required; unique index name constant
  `UX_ProjectMember_ProjectId_UserId`. No navigation to `User`; the foreign key to `users.User`
  exists in SQL only, because the domain does not navigate across modules.
- `Conversions/Projects/ProjectNameConversion.cs`, `ProjectDescriptionConversion.cs`:
  `internal static` converters.

`AutoInclude` loads members with every project. Projects have few members, and the list query
projects to `{ Id, Name }` with `Select`, so the include does not reach it.

## Business.Api contracts

Folder `Drozdimate.Business.Api/Projects`.

| Type | Members |
| --- | --- |
| `ProjectLimits` | `NameMaxLength = 100`, `DescriptionMaxLength = 50_000` |
| `ProjectErrorCodes` | The codes listed under Domain |
| `CreateProjectRequest` (+ validator) | `required string Name` (not null) |
| `RenameProjectRequest` (+ validator) | `required string Name` (not null), `required Guid Version` (not empty) |
| `UpdateProjectDescriptionRequest` (+ validator) | `required string Description` (not null; may be empty), `required Guid Version` (not empty) |
| `ProjectListModel` | `required Guid Id`, `required string Name` |
| `ProjectModel` | `required Guid Id`, `required string Name`, `required string Description`, `required Guid Version` |

Request validators check the shape only: present, and a version that is not empty. The name and
description rules (empty after trim, too long) live in the domain alone, which answers with the
codes listed under Domain on the `Name` or `Description` field. A FluentValidation failure carries
the library's `InvalidObject` code, so repeating the length rules in the validators would hide those
codes from the client (found during implementation, [R-19](./research.md#r-19-deviations-found-during-implementation)).
The domain stays authoritative (constitution II).

## State and lifecycle

```text
          Create (creator becomes the only member)
               │
               ▼
   ┌──────── Project ────────┐
   │  Rename / UpdateDescription (version must match; new version)
   │  AddMember (tests only in this feature)
   └──────────┬──────────────┘
              │ Delete (any member, two-step confirmed in the UI)
              ▼
        removed with its memberships
```
