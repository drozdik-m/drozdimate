namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// The numbers of all risks together.
/// </summary>
public class ExportRiskTotalsModel
{
    /// <summary>
    /// Gets the expected extra effort of all risks in man-hours; <see langword="null"/> when no risk counts.
    /// </summary>
    public required double? Reserve { get; init; }

    /// <summary>
    /// Gets the reserve in percent of the expected effort; <see langword="null"/> without a reserve or without an effort above 0.
    /// </summary>
    public required double? ReserveShare { get; init; }

    /// <summary>
    /// Gets the number of risks with the level Low.
    /// </summary>
    public required int LowCount { get; init; }

    /// <summary>
    /// Gets the number of risks with the level Medium.
    /// </summary>
    public required int MediumCount { get; init; }

    /// <summary>
    /// Gets the number of risks with the level High.
    /// </summary>
    public required int HighCount { get; init; }

    /// <summary>
    /// Gets the number of risks without a rating.
    /// </summary>
    public required int NotRatedCount { get; init; }

    /// <summary>
    /// Gets the number of rated risks without a known impact, while nothing in the project is estimated.
    /// </summary>
    public required int WithoutImpactCount { get; init; }
}
