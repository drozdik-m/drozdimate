namespace Drozdimate.Server.Authentication;

/// <summary>
/// What a session records about the signed-in person.
/// </summary>
/// <param name="Issuer">The identity provider's issuer.</param>
/// <param name="Subject">The person's subject at the provider.</param>
/// <param name="Email">The normalised e-mail address.</param>
/// <param name="DisplayName">The reported name, if any.</param>
/// <param name="Roles">The roles the provider granted.</param>
/// <param name="UserId">The id of the person's record.</param>
public record SessionData(string Issuer, string Subject, string Email, string? DisplayName, IReadOnlyList<string> Roles, Guid UserId);
