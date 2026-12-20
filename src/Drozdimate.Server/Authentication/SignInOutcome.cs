using System.Security.Claims;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// The result of <see cref="SignInCompletion.CompleteAsync"/>: a session, or the reason there is none.
/// </summary>
public class SignInOutcome
{
    private SignInOutcome(ClaimsPrincipal? principal, string? failureReason)
    {
        Principal = principal;
        FailureReason = failureReason;
    }

    /// <summary>
    /// Gets the session principal, when the sign-in succeeded.
    /// </summary>
    public ClaimsPrincipal? Principal { get; }

    /// <summary>
    /// Gets a <see cref="SignInFailureReason"/> code, when the sign-in was refused.
    /// </summary>
    public string? FailureReason { get; }

    /// <summary>
    /// A successful sign-in.
    /// </summary>
    /// <param name="principal">The session principal.</param>
    /// <returns>The outcome.</returns>
    public static SignInOutcome SignedIn(ClaimsPrincipal principal) => new(principal, null);

    /// <summary>
    /// A refused sign-in.
    /// </summary>
    /// <param name="reason">A <see cref="SignInFailureReason"/> code.</param>
    /// <returns>The outcome.</returns>
    public static SignInOutcome Refused(string reason) => new(null, reason);
}
