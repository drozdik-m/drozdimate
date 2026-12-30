using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Boundaries;

/// <summary>
/// What a boundary says about the limits of a project.
/// </summary>
/// <param name="name">The name the type is stored under.</param>
public sealed class BoundaryType(EnumerationName name) : StaticEnumeration<BoundaryType>(name)
{
    /// <summary>
    /// Something given, or requested by the client.
    /// </summary>
    public static readonly BoundaryType Constraint = new(new EnumerationName("constraint"));

    /// <summary>
    /// Something believed but not confirmed, on which the estimate relies.
    /// </summary>
    public static readonly BoundaryType Assumption = new(new EnumerationName("assumption"));

    /// <summary>
    /// Something the project will not do.
    /// </summary>
    public static readonly BoundaryType Exclusion = new(new EnumerationName("exclusion"));

    /// <summary>
    /// Gets all types in the order in which people see their groups.
    /// </summary>
    public static IReadOnlyList<BoundaryType> InOrder { get; } = [Constraint, Assumption, Exclusion];
}
