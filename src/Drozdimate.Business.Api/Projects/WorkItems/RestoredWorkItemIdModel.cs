namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// The new id of a restored work item.
/// </summary>
public class RestoredWorkItemIdModel
{
    /// <summary>
    /// Gets the id the item had before it was deleted.
    /// </summary>
    public required Guid OldId { get; init; }

    /// <summary>
    /// Gets the id it has now.
    /// </summary>
    public required Guid NewId { get; init; }
}
