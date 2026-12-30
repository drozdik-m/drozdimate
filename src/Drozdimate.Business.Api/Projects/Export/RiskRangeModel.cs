namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// How much effort a project may take with its risks.
/// </summary>
public class RiskRangeModel
{
    /// <summary>
    /// Gets the case in which no risk happens.
    /// </summary>
    public required RiskCaseModel NoneHappens { get; init; }

    /// <summary>
    /// Gets the average of all outcomes, whose extra effort is the risk reserve.
    /// </summary>
    public required RiskCaseModel OnAverage { get; init; }

    /// <summary>
    /// Gets the case in which every risk happens.
    /// </summary>
    public required RiskCaseModel AllHappen { get; init; }
}
