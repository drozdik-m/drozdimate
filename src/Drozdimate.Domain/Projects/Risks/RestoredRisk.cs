namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// The result of putting a removed risk back.
/// </summary>
/// <param name="Risk">The new risk.</param>
/// <param name="WorkItemRemoved">Whether it returned without its work item, because the work item no longer exists.</param>
/// <param name="BoundaryRemoved">Whether it returned without its boundary, because the boundary no longer exists.</param>
/// <param name="ModuleRemoved">Whether it returned without its own module, because the module no longer exists.</param>
public sealed record RestoredRisk(ProjectRisk Risk, bool WorkItemRemoved, bool BoundaryRemoved, bool ModuleRemoved);
