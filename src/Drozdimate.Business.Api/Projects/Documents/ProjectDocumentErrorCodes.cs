namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// Stable error codes of project documents that callers react to, sent as the <c>code</c> of the problem details.
/// </summary>
/// <remarks>
/// They repeat the domain's codes, which the API contracts cannot reference. An unknown document answers 404 without a code of its own.
/// </remarks>
public static class ProjectDocumentErrorCodes
{
    /// <summary>
    /// The name is empty after trimming. The message is under <c>Name</c>.
    /// </summary>
    public const string NameEmpty = "ProjectDocumentNameEmpty";

    /// <summary>
    /// The name contains a line break. The message is under <c>Name</c>.
    /// </summary>
    public const string NameNotOneLine = "ProjectDocumentNameNotOneLine";

    /// <summary>
    /// The name is longer than <see cref="ProjectDocumentLimits.NameMaxLength"/>. The message is under <c>Name</c>.
    /// </summary>
    public const string NameTooLong = "ProjectDocumentNameTooLong";

    /// <summary>
    /// Another document of the project has the name, ignoring letter case and character width. The message is under <c>Name</c>.
    /// </summary>
    public const string NameTaken = "ProjectDocumentNameTaken";

    /// <summary>
    /// The short description is longer than <see cref="ProjectDocumentLimits.ShortDescriptionMaxLength"/>. The message is under <c>ShortDescription</c>.
    /// </summary>
    public const string ShortDescriptionTooLong = "ProjectDocumentShortDescriptionTooLong";

    /// <summary>
    /// The origin contains a line break. The message is under <c>Origin</c>.
    /// </summary>
    public const string OriginNotOneLine = "ProjectDocumentOriginNotOneLine";

    /// <summary>
    /// The origin is longer than <see cref="ProjectDocumentLimits.OriginMaxLength"/>. The message is under <c>Origin</c>.
    /// </summary>
    public const string OriginTooLong = "ProjectDocumentOriginTooLong";

    /// <summary>
    /// The content is longer than <see cref="ProjectDocumentLimits.ContentMaxLength"/>. The message is under <c>Content</c>.
    /// </summary>
    public const string ContentTooLong = "ProjectDocumentContentTooLong";

    /// <summary>
    /// The project already has <see cref="ProjectDocumentLimits.MaxDocuments"/> documents.
    /// </summary>
    public const string LimitReached = "ProjectDocumentLimitReached";

    /// <summary>
    /// A move names a position outside 1 to the number of documents. The message is under <c>Position</c>.
    /// </summary>
    public const string PositionOutOfRange = "ProjectDocumentPositionOutOfRange";

    /// <summary>
    /// Someone saved the texts of the document since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string DocumentChanged = "ProjectDocumentChanged";

    /// <summary>
    /// Someone added, deleted or moved a document since the caller loaded the list version it sent with a move. Answered with 409 Conflict.
    /// </summary>
    public const string DocumentsChanged = "ProjectDocumentsChanged";

    /// <summary>
    /// Nothing was stored, because others kept changing the documents at the same moment. Answered with 409 Conflict.
    /// </summary>
    public const string DocumentsBusy = "ProjectDocumentsBusy";

    /// <summary>
    /// The project has neither a current document nor a boundary, so there is no context to build.
    /// </summary>
    public const string ContextEmpty = "ProjectContextEmpty";
}
