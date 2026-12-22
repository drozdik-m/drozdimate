namespace Drozdimate.Business.Api.Projects.Areas;

/// <summary>
/// Limits of project areas; equal to the domain constants and the <c>[projects].[ProjectArea]</c> columns.
/// </summary>
/// <remarks>
/// Lengths count UTF-16 code units, as .NET, JavaScript and <c>NVARCHAR</c> do. The frontend repeats them in <c>features/projects/limits.ts</c>.
/// </remarks>
public static class ProjectAreaLimits
{
    /// <summary>
    /// The longest area name, after trimming.
    /// </summary>
    public const int NameMaxLength = 100;

    /// <summary>
    /// The longest area description.
    /// </summary>
    public const int DescriptionMaxLength = 1_000;

    /// <summary>
    /// The smallest share, in whole percent.
    /// </summary>
    public const int ShareMin = 0;

    /// <summary>
    /// The largest share, in whole percent.
    /// </summary>
    public const int ShareMax = 100;

    /// <summary>
    /// The most areas a project can have.
    /// </summary>
    public const int MaxAreas = 20;
}
