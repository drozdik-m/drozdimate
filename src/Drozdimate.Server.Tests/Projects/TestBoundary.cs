using Drozdimate.Domain.Projects.Boundaries;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// A boundary of a test project.
/// </summary>
/// <param name="Type">The type.</param>
/// <param name="Text">The statement.</param>
/// <param name="Description">The background.</param>
/// <param name="Source">The name of the document it comes from.</param>
public sealed record TestBoundary(BoundaryType Type, string Text, string Description = "", string? Source = null);
