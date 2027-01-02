namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Limits of modules; equal to the domain constants and the <c>[projects].[ProjectModule]</c> columns.
/// </summary>
/// <remarks>
/// Lengths count UTF-16 code units, as .NET, JavaScript and <c>NVARCHAR</c> do. The frontend repeats them in <c>features/projects/limits.ts</c>.
/// </remarks>
public static class ProjectModuleLimits
{
    /// <summary>
    /// The longest name, after trimming.
    /// </summary>
    public const int NameMaxLength = 60;

    /// <summary>
    /// The longest description.
    /// </summary>
    public const int DescriptionMaxLength = 1_000;

    /// <summary>
    /// The most modules a project can have.
    /// </summary>
    public const int MaxModules = 30;
}
