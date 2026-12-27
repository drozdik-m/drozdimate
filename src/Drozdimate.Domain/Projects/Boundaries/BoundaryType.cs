using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Boundaries;

/// <summary>
/// What a boundary says about the limits of a project.
/// </summary>
/// <param name="name">The name the type is stored under.</param>
/// <param name="heading">The name of the group that holds all boundaries of the type.</param>
/// <param name="explanation">One or two sentences that say what belongs to the group.</param>
public sealed class BoundaryType(EnumerationName name, string heading, string explanation) : StaticEnumeration<BoundaryType>(name)
{
    /// <summary>
    /// Something given, or requested by the client.
    /// </summary>
    public static readonly BoundaryType Constraint = new(
        new EnumerationName("constraint"),
        "Constraints",
        "What we must respect, because it is given or the client asks for it.");

    /// <summary>
    /// Something believed but not confirmed, on which the estimate relies.
    /// </summary>
    public static readonly BoundaryType Assumption = new(
        new EnumerationName("assumption"),
        "Assumptions",
        "What we believe but nobody has confirmed. The estimate relies on it.");

    /// <summary>
    /// Something the project will not do.
    /// </summary>
    public static readonly BoundaryType Exclusion = new(
        new EnumerationName("exclusion"),
        "Exclusions",
        "What we will not do.");

    /// <summary>
    /// Gets all types in the order in which people see their groups.
    /// </summary>
    public static IReadOnlyList<BoundaryType> InOrder { get; } = [Constraint, Assumption, Exclusion];

    /// <summary>
    /// Gets the name of the group that holds all boundaries of the type.
    /// </summary>
    public string Heading { get; } = heading;

    /// <summary>
    /// Gets one or two sentences that say what belongs to the group.
    /// </summary>
    public string Explanation { get; } = explanation;
}
