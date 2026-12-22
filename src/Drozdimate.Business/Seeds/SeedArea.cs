namespace Drozdimate.Business.Seeds;

/// <summary>
/// An area of a seeded project.
/// </summary>
/// <param name="Name">The area's name.</param>
/// <param name="Description">The area's description; may be empty.</param>
/// <param name="Share">The area's share of the project's effort, in percent.</param>
internal sealed record SeedArea(string Name, string Description, int Share)
{
    /// <summary>
    /// Gets the top-level work items, in their order.
    /// </summary>
    public IReadOnlyList<SeedItem> Items { get; init; } = [];
}
