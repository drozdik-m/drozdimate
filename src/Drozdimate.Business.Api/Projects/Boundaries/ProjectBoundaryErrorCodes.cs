namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Stable error codes of boundaries that callers react to, sent as the <c>code</c> of the problem details.
/// </summary>
/// <remarks>
/// They repeat the domain's codes, which the API contracts cannot reference. An unknown boundary answers 404 without a code of its own.
/// </remarks>
public static class ProjectBoundaryErrorCodes
{
    /// <summary>
    /// The text is empty after trimming. The message is under <c>Text</c>.
    /// </summary>
    public const string TextEmpty = "BoundaryTextEmpty";

    /// <summary>
    /// The text is longer than <see cref="ProjectBoundaryLimits.TextMaxLength"/>. The message is under <c>Text</c>.
    /// </summary>
    public const string TextTooLong = "BoundaryTextTooLong";

    /// <summary>
    /// The description is longer than <see cref="ProjectBoundaryLimits.DescriptionMaxLength"/>. The message is under <c>Description</c>.
    /// </summary>
    public const string DescriptionTooLong = "BoundaryDescriptionTooLong";

    /// <summary>
    /// The project would have more than <see cref="ProjectBoundaryLimits.MaxBoundaries"/> boundaries.
    /// </summary>
    public const string LimitReached = "BoundaryLimitReached";

    /// <summary>
    /// The chosen source is not a document of the project. The message is under <c>SourceDocumentId</c>.
    /// </summary>
    public const string SourceNotFound = "BoundarySourceNotFound";

    /// <summary>
    /// Someone changed the text, the description or the source since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string BoundaryChanged = "BoundaryChanged";

    /// <summary>
    /// The neighbor a move names is no longer in the target type. Answered with 409 Conflict.
    /// </summary>
    public const string MoveTargetChanged = "BoundaryMoveTargetChanged";

    /// <summary>
    /// Others kept changing the boundaries at the same moment, so nothing was stored. The same request can be sent again. Answered with 409 Conflict.
    /// </summary>
    public const string Busy = "BoundaryListBusy";
}
