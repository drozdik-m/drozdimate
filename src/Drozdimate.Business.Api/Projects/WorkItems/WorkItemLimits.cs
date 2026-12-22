namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// Limits of work items; equal to the domain constants and the <c>[projects].[ProjectWorkItem]</c> columns.
/// </summary>
/// <remarks>
/// Lengths count UTF-16 code units, as .NET, JavaScript and <c>NVARCHAR</c> do. The frontend repeats them in <c>features/projects/limits.ts</c>.
/// </remarks>
public static class WorkItemLimits
{
    /// <summary>
    /// The longest name, after trimming.
    /// </summary>
    public const int NameMaxLength = 200;

    /// <summary>
    /// The longest description.
    /// </summary>
    public const int DescriptionMaxLength = 5_000;

    /// <summary>
    /// The most work items a project can have, in all its areas together.
    /// </summary>
    public const int MaxItems = 1_000;

    /// <summary>
    /// The most levels a tree can have.
    /// </summary>
    public const int MaxLevels = 8;
}
