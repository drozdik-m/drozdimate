using Drozdimate.Domain.Projects.Boundaries;

namespace Drozdimate.Business.Seeds;

/// <summary>
/// A boundary of a seeded project.
/// </summary>
/// <param name="Type">The boundary's type.</param>
/// <param name="Text">The statement.</param>
/// <param name="Description">The background of the statement; may be empty.</param>
/// <param name="Source">The name of the seeded document it comes from, if any.</param>
internal sealed record SeedBoundary(BoundaryType Type, string Text, string Description = "", string? Source = null);
