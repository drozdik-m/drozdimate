namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// A risk that costs much on average.
/// </summary>
public class CostliestRiskModel
{
    /// <summary>
    /// Gets the id of the risk, which is in the same answer.
    /// </summary>
    public required Guid RiskId { get; init; }

    /// <summary>
    /// Gets its expected extra effort in percent of the expected effort of the project.
    /// </summary>
    public required double ShareOfProject { get; init; }
}
