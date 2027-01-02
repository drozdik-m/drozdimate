namespace Drozdimate.Domain.Projects.Boundaries;

/// <summary>
/// The result of putting a removed boundary back.
/// </summary>
/// <param name="Boundary">The new boundary.</param>
/// <param name="SourceRemoved">Whether it returned without its source, because the document no longer exists.</param>
/// <param name="ModuleRemoved">Whether it returned without its own module, because the module no longer exists.</param>
public sealed record RestoredBoundary(ProjectBoundary Boundary, bool SourceRemoved, bool ModuleRemoved);
