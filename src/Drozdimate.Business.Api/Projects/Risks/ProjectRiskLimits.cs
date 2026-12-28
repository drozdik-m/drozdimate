namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Limits of risks; equal to the domain constants and the <c>[projects].[ProjectRisk]</c> columns.
/// </summary>
/// <remarks>
/// Lengths count UTF-16 code units, as .NET, JavaScript and <c>NVARCHAR</c> do. The frontend repeats them in <c>features/projects/limits.ts</c>.
/// </remarks>
public static class ProjectRiskLimits
{
    /// <summary>
    /// The longest text, after trimming.
    /// </summary>
    public const int TextMaxLength = 500;

    /// <summary>
    /// The longest description.
    /// </summary>
    public const int DescriptionMaxLength = 5_000;

    /// <summary>
    /// The longest note about the response.
    /// </summary>
    public const int ResponseNoteMaxLength = 5_000;

    /// <summary>
    /// The largest impact in man-hours. The smallest is 0.
    /// </summary>
    public const decimal ImpactMhMax = 10_000;

    /// <summary>
    /// The most decimal places of an impact in man-hours.
    /// </summary>
    public const int ImpactMhMaxDecimals = 2;

    /// <summary>
    /// The most risks a project can have.
    /// </summary>
    public const int MaxRisks = 500;
}
