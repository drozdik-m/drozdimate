namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// A change of the own module of one work item.
/// </summary>
public class WorkItemModuleChangeModel
{
    /// <summary>
    /// Gets the work item.
    /// </summary>
    public required Guid WorkItemId { get; init; }

    /// <summary>
    /// Gets its own module now, or <see langword="null"/>.
    /// </summary>
    public required Guid? ModuleId { get; init; }

    /// <summary>
    /// Gets its own module before, or <see langword="null"/>.
    /// </summary>
    public required Guid? PreviousModuleId { get; init; }

    /// <summary>
    /// Gets the new version of its module. The next assignment sends it back, and so does the undo.
    /// </summary>
    public required Guid ModuleVersion { get; init; }
}
