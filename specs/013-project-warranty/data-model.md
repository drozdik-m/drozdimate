# Data Model: Project Warranty

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

## Domain (`Drozdimate.Domain/Projects`)

### `Warranty` (new value object)

A `NumberValueObject<Warranty, int>`, built like `WorkloadShare`.

| Member | Value |
| --- | --- |
| `MinPercent`, `MaxPercent` | 0, 100 |
| `Default` | 20 % |
| `OutOfRangeErrorCode` | `ProjectWarrantyOutOfRange` |
| Detail key | `Warranty`, the name of the property and of the request field |
| Message | "The warranty must be a whole number from 0 to 100." |

Its documentation says that it covers fixing defects after delivery, that risks during the project are in `RiskReserve` instead, and that no calculation uses it yet.

### `Project` (changed)

| Member | Rule |
| --- | --- |
| `Warranty` | Starts as `Warranty.Default` |
| `WarrantyConcurrencyToken` | Version of the warranty; a new one with every change of it |
| `WarrantyChangedErrorCode` | `ProjectWarrantyChanged` |
| `WarrantyChangedException()` | Conflict: "Someone changed the warranty since it was loaded." |
| `ChangeWarranty(Warranty warranty, Guid expectedVersion)` | Another version than the current one: throws the conflict and changes nothing. Otherwise sets the value and a new version |

`ChangeWarranty` touches no other version. `CalculateEffort` and `CalculateRiskReserve` do not read the warranty (FR-005).

## Database (`db/DrozdimateDb/projects/Project.sql`)

| Column | Type | Constraint |
| --- | --- | --- |
| `Warranty` | `DECIMAL(3, 0) NOT NULL` | `CK_Project_Warranty`: 0 to 100 |
| `WarrantyConcurrencyToken` | `UNIQUEIDENTIFIER NOT NULL` | |

`Warranty` gets its own `-- Warranty` group after the estimation settings, and the version stands with the other concurrency tokens.
Neither column has a default in the database ([R-04](./research.md#r-04-existing-projects)).

## Mapping (`Drozdimate.Infrastructure`)

- `WarrantyConversion`: `Warranty` ↔ `decimal`, like `WorkloadShareConversion`.
- `ProjectConfiguration`: `Warranty` with the conversion and precision (3, 0), required; `WarrantyConcurrencyToken` as a concurrency token.

## Contracts (`Drozdimate.Business.Api/Projects`)

| Type | Change |
| --- | --- |
| `ProjectModel` | + `int Warranty`, `Guid WarrantyVersion` |
| `UpdateProjectWarrantyRequest` (new) | `int Warranty`, `Guid Version`. The validator only requires a version; the domain checks the number |
| `ProjectLimits` | + `WarrantyMin`, `WarrantyMax`. Its summary speaks of lengths only and is widened |
| `ProjectErrorCodes` | + `WarrantyOutOfRange`, `WarrantyChanged` |

## Seed

No change. The "Test Project" keeps the default, and `SeedTestProjectTests` asserts it.
