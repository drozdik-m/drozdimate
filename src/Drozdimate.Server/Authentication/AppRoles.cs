namespace Drozdimate.Server.Authentication;

/// <summary>
/// The roles the identity provider grants. The names are identical in Keycloak and Microsoft Entra ID.
/// </summary>
public static class AppRoles
{
    /// <summary>
    /// May use Drozdimate.
    /// </summary>
    public const string User = "user";

    /// <summary>
    /// May open the administration pages.
    /// </summary>
    public const string Admin = "admin";

    /// <summary>
    /// Keeps the roles Drozdimate knows and drops the rest.
    /// </summary>
    /// <remarks>
    /// Providers send more than these: Keycloak adds <c>offline_access</c>, <c>uma_authorization</c> and
    /// <c>default-roles-drozdimate</c> to every account it creates, and Entra can send other applications' roles.
    /// The session carries only what the access rules read.
    /// </remarks>
    /// <param name="roles">The roles from the token.</param>
    /// <returns>The known roles, each once, in token order.</returns>
    public static IReadOnlyList<string> Known(IEnumerable<string> roles)
        => roles.Where(role => role is User or Admin).Distinct(StringComparer.Ordinal).ToList();
}
