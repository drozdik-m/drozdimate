namespace Drozdimate.Business.Seeds;

/// <summary>
/// A work item of a seeded project, with everything below it.
/// </summary>
/// <param name="Name">The item's name.</param>
/// <param name="Description">The item's description; may be empty.</param>
/// <param name="Estimate">The item's estimate, if it has one. An item with children keeps it from the time before it had them.</param>
internal sealed record SeedItem(string Name, string Description = "", SeedEstimate? Estimate = null)
{
    /// <summary>
    /// Gets the items directly below this one, in their order.
    /// </summary>
    public IReadOnlyList<SeedItem> Children { get; init; } = [];
}
