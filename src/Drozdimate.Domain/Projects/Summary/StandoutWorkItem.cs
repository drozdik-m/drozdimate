using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// A work item whose estimate is so wide that it can move the whole project.
/// </summary>
/// <param name="Item">The work item, which has an estimate.</param>
/// <param name="Gap">Its pessimistic minus its optimistic effort in man-hours.</param>
/// <param name="Expected">Its expected effort in man-hours.</param>
/// <param name="ShareOfProject">The gap in percent of the expected effort of the project.</param>
public sealed record StandoutWorkItem(ProjectWorkItem Item, double Gap, double Expected, double ShareOfProject);
