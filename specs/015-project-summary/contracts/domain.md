# Domain contract: Project Summary

**Feature**: [../spec.md](../spec.md) | **Types**: [../data-model.md](../data-model.md) | **Research**: [../research.md](../research.md)

The only new entry point is a method of the aggregate. There is no query and no endpoint ([R-02](../research.md#r-02-no-endpoint-yet)).

```csharp
/// <summary>
/// Calculates everything an overview of the project shows: totals by area, the final numbers, the risk range, what stands out and what is left to do.
/// </summary>
public ProjectSummary CalculateSummary()
```

| Aspect | Contract |
| --- | --- |
| Needs | `WorkBreakdown`, `RiskList`, `BoundaryList`, `Documents` without their contents |
| Not loaded | `InvalidOperationException` that names the missing part, as in `CalculateEffort` |
| Changes | None. No version and no value of the project changes |
| Numbers | Exact, in man-hours. The caller rounds and converts |
| Texts | None. Kinds and counts only |

**How the export will use it**: a query handler includes the four parts with `AsNoTracking`, calls the method and maps the result to its own model.

## Tests

| File | Covers |
| --- | --- |
| `Domain.Tests/Projects/Summary/AreaSummaryTests.cs` | FR-006 to FR-009: the numbers, an area without items and one without estimates, a project with 0 MH, all cases of the share status |
| `Domain.Tests/Projects/Summary/FinalNumbersTests.cs` | FR-010, FR-011: a warranty of 0, 20 and 100 %, nothing estimated, no risk that counts |
| `Domain.Tests/Projects/Summary/StandoutTests.cs` | FR-013 to FR-016: each row, order of equal entries, a project with 0 MH and one without estimates |
| `Domain.Tests/Projects/Summary/SummaryTodosTests.cs` | FR-012: each kind with and without its reason, order |
| `Domain.Tests/Projects/Summary/SummaryLoadingTests.cs` | Each missing part is refused; nothing in the project changes |
| `Domain.Tests/Projects/WorkItems/WorkBreakdownTests.cs` | Leaves in the order of areas and tree |
| `Server.Tests/Admin/SeedTestProjectTests.cs` | The summary of the seeded project equals FR-028 |
