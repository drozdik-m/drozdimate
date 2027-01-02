namespace Drozdimate.Business.Seeds;

/// <summary>
/// A module of a seeded project. The domain gives it its color.
/// </summary>
/// <param name="Name">The name.</param>
/// <param name="Description">What it contains; may be empty.</param>
internal sealed record SeedModule(string Name, string Description = "")
{
    /// <summary>
    /// Gets the work items with this module, each by the names that lead to it, from its area down.
    /// </summary>
    /// <remarks>
    /// Everything below a branch follows it, so it is not listed.
    /// </remarks>
    public IReadOnlyList<IReadOnlyList<string>> WorkItems { get; init; } = [];

    /// <summary>
    /// Gets the texts of the risks with this module.
    /// </summary>
    public IReadOnlyList<string> Risks { get; init; } = [];

    /// <summary>
    /// Gets the texts of the boundaries with this module.
    /// </summary>
    public IReadOnlyList<string> Boundaries { get; init; } = [];
}
