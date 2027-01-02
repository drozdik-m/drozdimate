namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// What an assignment or its undo changed.
/// </summary>
public class WorkItemModuleChangesModel
{
    /// <summary>
    /// Gets every work item whose own module changed, the addressed one included.
    /// </summary>
    public required IReadOnlyList<WorkItemModuleChangeModel> Changes { get; init; } = [];
}
