namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// The effort of the project in one case of the risk range, in man-hours.
/// </summary>
public class RiskCaseModel
{
    /// <summary>
    /// Gets what the risks add.
    /// </summary>
    public required double ExtraEffort { get; init; }

    /// <summary>
    /// Gets the expected effort with the extra effort.
    /// </summary>
    public required double WithoutWarranty { get; init; }

    /// <summary>
    /// Gets the same with the warranty, which does not grow with the risks.
    /// </summary>
    public required double WithWarranty { get; init; }
}
