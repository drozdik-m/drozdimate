namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Limits of boundaries; equal to the domain constants and the <c>[projects].[ProjectBoundary]</c> columns.
/// </summary>
/// <remarks>
/// Lengths count UTF-16 code units, as .NET, JavaScript and <c>NVARCHAR</c> do. The frontend repeats them in <c>features/projects/limits.ts</c>.
/// </remarks>
public static class ProjectBoundaryLimits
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
    /// The most boundaries a project can have, all types together.
    /// </summary>
    public const int MaxBoundaries = 500;
}
