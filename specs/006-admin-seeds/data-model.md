# Data Model: Administration Seeds

**Feature**: [spec.md](./spec.md) | **Content**: [seed-content.md](./seed-content.md)

No table, column, aggregate or domain rule changes. There is nothing to publish.

## What one run stores

| Entity (existing) | Rows | Values |
| --- | --- | --- |
| `Project` | 1 | Name "Test project", Markdown description |
| `ProjectMember` | 1 | The administrator who ran the seed |
| `ProjectArea` | 12 | Positions 1 to 12, shares total 100 |
| `WorkBreakdown` | 1 | |
| `ProjectWorkItem` | 128 | 8 levels at most, 26 with a description |

Items per area, in order: 11, 13, 5, 35, 28, 11, 4, 8, 8, 4, 1, 0.

All numbers here are counted from seed-content.md. When its wording is edited before the implementation, count them
again. The text on the seed card names no exact numbers.

## Seed definition (business layer, not stored)

Internal records in `Drozdimate.Business/Seeds/`; the content and its builder are in `Seeds/TestProject/`.

| Record | Fields |
| --- | --- |
| `SeedArea` | `Name`, `Description` (may be empty), `Share`, `Items` |
| `SeedItem` | `Name`, `Description` (may be empty), `Children` |

`TestProjectContent` holds the name, the description and the areas. `TestProjectSeed.Create(Guid userId)` turns
them into a `Project` through the domain ([R-02](./research.md#r-02-building-the-project-through-the-domain)):

1. Create the project with the user as its only member, then set the description.
2. Set up all areas at once.
3. For each area, add its items depth first, each parent before its children and siblings in order. Describe an
   item right after adding it when it has a description.

Limits come from the domain. The content stays within them: name 200 characters, area description 1,000, item
description 5,000, 20 areas, 1,000 items, 8 levels.

## State

A run has no stored state. Either the whole project exists afterwards or none of it.
