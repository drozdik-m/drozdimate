using System.Security.Claims;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// The claims a Drozdimate session keeps, and how its principal is built.
/// </summary>
/// <remarks>
/// The session holds only standard OIDC claims plus the id of the person's record.
/// The ID token itself is dropped after sign-in, which keeps the cookie small and tokens out of storage.
/// </remarks>
public static class SessionClaims
{
    /// <summary>
    /// The identity provider's issuer.
    /// </summary>
    public const string Issuer = "iss";

    /// <summary>
    /// The person's subject at the provider.
    /// </summary>
    public const string Subject = "sub";

    /// <summary>
    /// The reported e-mail address, normalised.
    /// </summary>
    public const string Email = "email";

    /// <summary>
    /// The id of the person's Drozdimate record.
    /// </summary>
    public const string UserId = "drozdimate:user_id";

    /// <summary>
    /// The authentication type of a session identity.
    /// </summary>
    public const string AuthenticationType = "drozdimate.session";

    /// <summary>
    /// Builds the principal of a new session.
    /// </summary>
    /// <param name="session">What the session records.</param>
    /// <param name="nameClaimType">The claim type of the name, from <see cref="OidcOptions.NameClaimType"/>.</param>
    /// <param name="roleClaimType">The claim type of the roles, from <see cref="OidcOptions.RoleClaimType"/>.</param>
    /// <returns>The principal.</returns>
    public static ClaimsPrincipal CreatePrincipal(SessionData session, string nameClaimType, string roleClaimType)
    {
        ArgumentNullException.ThrowIfNull(session);

        var claims = new List<Claim>
        {
            new(Issuer, session.Issuer),
            new(Subject, session.Subject),
            new(Email, session.Email),
            new(UserId, session.UserId.ToString()),
        };

        if (!string.IsNullOrWhiteSpace(session.DisplayName))
        {
            claims.Add(new Claim(nameClaimType, session.DisplayName));
        }

        claims.AddRange(session.Roles.Distinct(StringComparer.Ordinal).Select(role => new Claim(roleClaimType, role)));

        return new ClaimsPrincipal(new ClaimsIdentity(claims, AuthenticationType, nameClaimType, roleClaimType));
    }

    /// <summary>
    /// Reads the id of the person's record from a session.
    /// </summary>
    /// <param name="principal">The session's principal.</param>
    /// <returns>The id, or <see langword="null"/> when the principal carries none.</returns>
    public static Guid? GetUserId(ClaimsPrincipal principal)
    {
        ArgumentNullException.ThrowIfNull(principal);
        return Guid.TryParse(principal.FindFirst(UserId)?.Value, out var id) ? id : null;
    }

    /// <summary>
    /// Reads the roles of a session, using each identity's own role claim type.
    /// </summary>
    /// <param name="principal">The session's principal.</param>
    /// <returns>The distinct roles.</returns>
    public static IReadOnlyList<string> GetRoles(ClaimsPrincipal principal)
    {
        ArgumentNullException.ThrowIfNull(principal);
        return principal.Identities
            .SelectMany(identity => identity.FindAll(identity.RoleClaimType))
            .Select(claim => claim.Value)
            .Distinct(StringComparer.Ordinal)
            .ToList();
    }
}
