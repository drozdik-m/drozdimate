using System.Net.Mime;
using Drozdimate.Business.Api.Users;
using Drozdimate.Business.Users;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// Sign-in, sign-out and "who am I" under <c>/api/auth</c> (contracts/http-api.md).
/// </summary>
/// <remarks>
/// It does not derive from <see cref="ApiControllerBase"/>: a person without the <c>user</c> role must still see who they are and sign out.
/// </remarks>
/// <param name="mediator">Sends the queries.</param>
/// <param name="logger">Logs an unreachable identity provider.</param>
[ApiController]
[Route("api/auth")]
[Tags("Authentication")]
public partial class AuthController(IMediator mediator, ILogger<AuthController> logger) : ControllerBase
{
    /// <summary>
    /// Starts sign-in, or returns to <paramref name="returnUrl"/> when already signed in.
    /// </summary>
    /// <param name="returnUrl">Where to go after sign-in; anything but a local path becomes the home page.</param>
    /// <returns>A redirect to the identity provider or to <paramref name="returnUrl"/>.</returns>
    [HttpGet("login")]
    [AllowAnonymous]
    [EndpointName("Login")]
    [EndpointSummary("Starts sign-in and returns to returnUrl afterwards")]
    [EndpointDescription("A browser navigation, not an API call: it answers with a redirect to the identity provider, or to returnUrl when already signed in.")]
    [ProducesResponseType(StatusCodes.Status302Found)]
    public async Task<IActionResult> LoginAsync(string? returnUrl)
    {
        var target = ReturnUrl.OrDefault(returnUrl);
        if (User.Identity?.IsAuthenticated == true)
        {
            return Redirect(target);
        }

        // Challenged here rather than returned as a ChallengeResult, so a failure to reach the provider can be caught
        try
        {
            await HttpContext.ChallengeAsync(AuthenticationServiceExtensions.OidcScheme, new AuthenticationProperties { RedirectUri = target });
            return new EmptyResult();
        }
        catch (Exception exception) when (exception is InvalidOperationException or HttpRequestException)
        {
            // The provider's metadata could not be loaded
            LogProviderUnreachable(logger, exception);
            return Redirect(SignInFailureReason.ToUrl(SignInFailureReason.ProviderUnreachable));
        }
    }

    /// <summary>
    /// Ends the session and returns the identity provider's sign-out address.
    /// </summary>
    /// <returns>Where the browser goes to end the provider's session too.</returns>
    [HttpPost("logout")]
    [AllowAnonymous]
    [EndpointName("Logout")]
    [EndpointSummary("Ends the session and returns the identity provider's sign-out address")]
    [ProducesResponseType<LogoutModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    public async Task<LogoutModel> LogoutAsync()
    {
        await HttpContext.SignOutAsync(AuthenticationServiceExtensions.CookieScheme);

        var signOutUrl = ReturnUrl.Default;
        try
        {
            await HttpContext.SignOutAsync(AuthenticationServiceExtensions.OidcScheme, new AuthenticationProperties { RedirectUri = ReturnUrl.Default });
            signOutUrl = HttpContext.Items[OidcEvents.SignOutUrlItem] as string ?? ReturnUrl.Default;
        }
        catch (Exception exception) when (exception is InvalidOperationException or HttpRequestException)
        {
            // The Drozdimate session is over; the provider's session ends at its next sign-in prompt
            LogProviderUnreachable(logger, exception);
        }

        return new LogoutModel { SignOutUrl = signOutUrl };
    }

    /// <summary>
    /// Gets the signed-in person, with the roles of this session.
    /// </summary>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The person.</returns>
    /// <exception cref="BusinessNotFoundException">The session has no record id, or its record was deleted.</exception>
    [HttpGet("me")]
    [Authorize(Policy = Policies.SignedIn)]
    [EndpointName("GetCurrentUser")]
    [EndpointSummary("The signed-in person, with the roles of this session")]
    [ProducesResponseType<CurrentUserModel>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, MediaTypeNames.Application.ProblemJson)]
    public Task<CurrentUserModel> GetCurrentUserAsync(CancellationToken cancellationToken)
    {
        // A session without a record id is treated like a deleted record: the frontend signs in again
        var userId = SessionClaims.GetUserId(User) ?? throw new BusinessNotFoundException("The session has no record id.");
        var query = new GetCurrentUserQuery(userId, SessionClaims.GetRoles(User));
        return mediator.SendQuery<GetCurrentUserQuery, CurrentUserModel>(query, cancellationToken);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The identity provider could not be reached.")]
    private static partial void LogProviderUnreachable(ILogger logger, Exception exception);
}
