namespace Drozdimate.Business.Api.Projects.Areas;

/// <summary>
/// Stable error codes of project areas that callers react to, sent as the <c>code</c> of the problem details.
/// </summary>
/// <remarks>
/// They repeat the domain's codes, which the API contracts cannot reference. An unknown area answers 404 without a code of its own.
/// </remarks>
public static class ProjectAreaErrorCodes
{
    /// <summary>
    /// The name is empty after trimming. The message is under <c>Name</c>.
    /// </summary>
    public const string NameEmpty = "ProjectAreaNameEmpty";

    /// <summary>
    /// The name is longer than <see cref="ProjectAreaLimits.NameMaxLength"/>. The message is under <c>Name</c>.
    /// </summary>
    public const string NameTooLong = "ProjectAreaNameTooLong";

    /// <summary>
    /// Another area of the project has the name, ignoring letter case and character width. The message is under <c>Name</c>.
    /// </summary>
    public const string NameTaken = "ProjectAreaNameTaken";

    /// <summary>
    /// The description is longer than <see cref="ProjectAreaLimits.DescriptionMaxLength"/>. The message is under <c>Description</c>.
    /// </summary>
    public const string DescriptionTooLong = "ProjectAreaDescriptionTooLong";

    /// <summary>
    /// The share is outside <see cref="ProjectAreaLimits.ShareMin"/> to <see cref="ProjectAreaLimits.ShareMax"/>. The message is under <c>TargetWorkloadShare</c>.
    /// </summary>
    public const string ShareOutOfRange = "ProjectAreaShareOutOfRange";

    /// <summary>
    /// The project would have more than <see cref="ProjectAreaLimits.MaxAreas"/> areas.
    /// </summary>
    public const string LimitReached = "ProjectAreaLimitReached";

    /// <summary>
    /// A set-up request holds no areas.
    /// </summary>
    public const string AreasRequired = "ProjectAreasRequired";

    /// <summary>
    /// A move names a position outside 1 to the number of areas. The message is under <c>Position</c>.
    /// </summary>
    public const string PositionOutOfRange = "ProjectAreaPositionOutOfRange";

    /// <summary>
    /// Someone changed the area since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string AreaChanged = "ProjectAreaChanged";

    /// <summary>
    /// Someone changed the area list since the caller loaded the version it sent, or another area change won a race. Answered with 409 Conflict.
    /// </summary>
    public const string AreasChanged = "ProjectAreasChanged";

    /// <summary>
    /// A set-up was sent for a project that already has areas. Answered with 409 Conflict.
    /// </summary>
    public const string AreasNotEmpty = "ProjectAreasNotEmpty";

    /// <summary>
    /// The area holds more work items than the caller agreed to delete with it. Answered with 409 Conflict.
    /// </summary>
    public const string WorkItemsChanged = "ProjectAreaWorkItemsChanged";
}
