namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// A work item whose estimate is so wide that it can move the whole project.
/// </summary>
public class WidestEstimateModel
{
    /// <summary>
    /// Gets the id of the work item, which is in the same answer.
    /// </summary>
    public required Guid WorkItemId { get; init; }

    /// <summary>
    /// Gets its pessimistic minus its optimistic effort in man-hours.
    /// </summary>
    public required double Gap { get; init; }

    /// <summary>
    /// Gets the gap in percent of the expected effort of the project.
    /// </summary>
    public required double ShareOfProject { get; init; }
}
