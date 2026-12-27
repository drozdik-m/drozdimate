namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// Limits of project documents; equal to the domain constants and the columns of <c>[projects].[ProjectDocument]</c> and <c>[projects].[ProjectDocumentContent]</c>.
/// </summary>
/// <remarks>
/// Lengths count UTF-16 code units, as .NET, JavaScript and <c>NVARCHAR</c> do. The frontend repeats them in <c>features/projects/limits.ts</c>.
/// </remarks>
public static class ProjectDocumentLimits
{
    /// <summary>
    /// The longest document name, after trimming.
    /// </summary>
    public const int NameMaxLength = 100;

    /// <summary>
    /// The longest short description.
    /// </summary>
    public const int ShortDescriptionMaxLength = 1_000;

    /// <summary>
    /// The longest origin, after trimming.
    /// </summary>
    public const int OriginMaxLength = 1_000;

    /// <summary>
    /// The longest content.
    /// </summary>
    public const int ContentMaxLength = 200_000;

    /// <summary>
    /// The most documents a project can have, outdated ones included.
    /// </summary>
    public const int MaxDocuments = 50;
}
