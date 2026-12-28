namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// The link of a risk to a work item that was removed, so an undo can set it again.
/// </summary>
/// <param name="RiskId">The risk.</param>
/// <param name="WorkItemId">The id the work item had before it was removed.</param>
public sealed record RiskLink(Guid RiskId, Guid WorkItemId);
