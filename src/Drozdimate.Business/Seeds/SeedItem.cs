namespace Drozdimate.Business.Seeds;

/// <summary>
/// A work item of a seeded project, with everything below it.
/// </summary>
/// <param name="Name">The item's name.</param>
/// <param name="Description">The item's description; may be empty.</param>
internal sealed record SeedItem(string Name, string Description = "")
{
    /// <summary>
    /// Gets the items directly below this one, in their order.
    /// </summary>
    public IReadOnlyList<SeedItem> Children { get; init; } = [];
}
