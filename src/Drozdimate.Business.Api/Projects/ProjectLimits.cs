namespace Drozdimate.Business.Api.Projects;

/// <summary>
/// Limits of project data; equal to the domain constants and the <c>[projects].[Project]</c> columns.
/// </summary>
/// <remarks>
/// Lengths count UTF-16 code units, as .NET, JavaScript and <c>NVARCHAR</c> do. The frontend repeats them in <c>features/projects/limits.ts</c>.
/// </remarks>
public static class ProjectLimits
{
    /// <summary>
    /// The longest project name, after trimming.
    /// </summary>
    public const int NameMaxLength = 100;

    /// <summary>
    /// The smallest warranty, in whole percent.
    /// </summary>
    public const int WarrantyMin = 0;

    /// <summary>
    /// The largest warranty, in whole percent.
    /// </summary>
    public const int WarrantyMax = 100;

    /// <summary>
    /// The warranty of a new project, in whole percent.
    /// </summary>
    public const int WarrantyDefault = 20;
}
