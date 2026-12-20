namespace Drozdimate.Server.Authentication;

/// <summary>
/// Named authorization policies. Endpoints use these names, never raw role strings.
/// </summary>
public static class Policies
{
    /// <summary>
    /// Any signed-in person. The fallback for every endpoint without its own rule.
    /// </summary>
    public const string SignedIn = nameof(SignedIn);

    /// <summary>
    /// A signed-in person with the <see cref="AppRoles.User"/> role: allowed to use Drozdimate.
    /// </summary>
    public const string AppUser = nameof(AppUser);

    /// <summary>
    /// A signed-in person with the <see cref="AppRoles.Admin"/> role.
    /// </summary>
    public const string Admin = nameof(Admin);
}
