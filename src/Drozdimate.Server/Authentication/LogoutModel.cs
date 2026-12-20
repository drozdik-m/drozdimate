namespace Drozdimate.Server.Authentication;

/// <summary>
/// The answer to sign-out: where the browser goes next to end the identity provider's session too.
/// </summary>
public class LogoutModel
{
    /// <summary>
    /// Gets the identity provider's sign-out address, or <c>/</c> when the provider could not be reached.
    /// </summary>
    public required string SignOutUrl { get; init; }
}
