namespace Drozdimate.Business.Api.Projects;

/// <summary>
/// Stable error codes of the Projects module that callers react to, sent as the <c>code</c> of the problem details.
/// </summary>
/// <remarks>
/// They repeat the domain's codes, which the API contracts cannot reference. Any other failure carries the library's <c>InvalidObject</c> code.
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
    /// The description is longer than <see cref="ProjectLimits.DescriptionMaxLength"/>. The message is under <c>Description</c>.
    /// </summary>
    public const string DescriptionTooLong = "ProjectDescriptionTooLong";

    /// <summary>
    /// Someone changed the project since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string Changed = "ProjectChanged";

    /// <summary>
    /// The user already is a member of the project.
    /// </summary>
    public const string MemberAlreadyAdded = "ProjectMemberAlreadyAdded";
}
