namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Limits of variants; equal to the domain constants and the <c>[projects].[ProjectVariant]</c> columns.
/// </summary>
/// <remarks>
/// Lengths count UTF-16 code units, as .NET, JavaScript and <c>NVARCHAR</c> do. The frontend repeats them in <c>features/projects/limits.ts</c>.
/// </remarks>
public static class ProjectVariantLimits
{
    /// <summary>
    /// The longest name, after trimming.
    /// </summary>
    public const int NameMaxLength = 60;

    /// <summary>
    /// The most variants a project can have.
    /// </summary>
    public const int MaxVariants = 10;
}
