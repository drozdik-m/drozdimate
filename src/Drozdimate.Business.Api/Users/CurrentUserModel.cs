namespace Drozdimate.Business.Api.Users;

/// <summary>
/// The signed-in person, as the frontend shows them.
/// </summary>
public class CurrentUserModel
{
    /// <summary>
    /// Gets the id of the person's Drozdimate record.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the e-mail address from the last sign-in.
    /// </summary>
    public required string Email { get; init; } = string.Empty;

    /// <summary>
    /// Gets the name from the last sign-in, if the identity provider reported one.
    /// </summary>
    public required string? DisplayName { get; init; }

    /// <summary>
    /// Gets the roles the identity provider granted for this session, such as <c>user</c> and <c>admin</c>.
    /// </summary>
    public required IReadOnlyList<string> Roles { get; init; } = [];
}
