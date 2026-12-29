namespace Drozdimate.Business.Api.Projects;

/// <summary>
/// Stable error codes of the Projects module that callers react to, sent as the <c>code</c> of the problem details.
/// </summary>
/// <remarks>
/// Except for <see cref="Busy"/>, they repeat the domain's codes, which the API contracts cannot reference. Any other failure carries the library's <c>InvalidObject</c> code.
/// </remarks>
public static class ProjectErrorCodes
{
    /// <summary>
    /// The name is empty after trimming. The message is under <c>Name</c>.
    /// </summary>
    public const string NameEmpty = "ProjectNameEmpty";

    /// <summary>
    /// The name is longer than <see cref="ProjectLimits.NameMaxLength"/>. The message is under <c>Name</c>.
    /// </summary>
    public const string NameTooLong = "ProjectNameTooLong";

    /// <summary>
    /// Someone changed the project since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string Changed = "ProjectChanged";

    /// <summary>
    /// Others kept changing the project at the same moment, so nothing was stored. The same request can be sent again. Answered with 409 Conflict.
    /// </summary>
    public const string Busy = "ProjectBusy";

    /// <summary>
    /// The warranty is not from <see cref="ProjectLimits.WarrantyMin"/> to <see cref="ProjectLimits.WarrantyMax"/>. The message is under <c>Warranty</c>.
    /// </summary>
    public const string WarrantyOutOfRange = "ProjectWarrantyOutOfRange";

    /// <summary>
    /// Someone changed the warranty since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string WarrantyChanged = "ProjectWarrantyChanged";

    /// <summary>
    /// The user already is a member of the project.
    /// </summary>
    public const string MemberAlreadyAdded = "ProjectMemberAlreadyAdded";
}
