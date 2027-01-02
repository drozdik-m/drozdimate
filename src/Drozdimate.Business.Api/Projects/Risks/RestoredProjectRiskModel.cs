namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// The risk an undo put back.
/// </summary>
public class RestoredProjectRiskModel
{
    /// <summary>
    /// Gets the risk, with a new id.
    /// </summary>
    public required ProjectRiskModel Risk { get; init; }

    /// <summary>
    /// Gets a value indicating whether the risk returned without its work item, because the work item no longer exists.
    /// </summary>
    public required bool WorkItemRemoved { get; init; }

    /// <summary>
    /// Gets a value indicating whether the risk returned without its boundary, because the boundary no longer exists.
    /// </summary>
    public required bool BoundaryRemoved { get; init; }

    /// <summary>
    /// Gets a value indicating whether the risk returned without its own module, because the module no longer exists.
    /// </summary>
    public required bool ModuleRemoved { get; init; }
}
