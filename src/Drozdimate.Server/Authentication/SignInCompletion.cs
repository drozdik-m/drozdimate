using System.Security.Claims;
using Drozdimate.Business.Api.Users;
using Drozdimate.Business.Users;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Mediator;
using Microsoft.Extensions.Options;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// Turns a validated ID token into a Drozdimate session: records the sign-in, then builds the slim session principal (research R-06, R-07).
/// </summary>
/// <param name="mediator">Sends the sign-in command.</param>
/// <param name="oidcOptions">The claim types of the name and the roles.</param>
/// <param name="logger">Logs refused sign-ins.</param>
public partial class SignInCompletion(IMediator mediator, IOptions<OidcOptions> oidcOptions, ILogger<SignInCompletion> logger)
{
    /// <summary>
    /// The OIDC error a provider sends when the person cancels.
    /// </summary>
    private const string AccessDenied = "access_denied";

    /// <summary>
    /// Picks the reason for a failure the identity provider reported, or one that happened while handling its answer.
    /// </summary>
    /// <param name="failure">The failure from the OIDC handler.</param>
    /// <returns><see cref="SignInFailureReason.Cancelled"/> when the person cancelled, otherwise <see cref="SignInFailureReason.ProviderError"/>.</returns>
    public static string ReasonForRemoteFailure(Exception? failure)
    {
        // The OIDC handler copies the provider's error code into the exception's data
        for (var exception = failure; exception != null; exception = exception.InnerException)
        {
            if (exception.Data["error"] is AccessDenied)
            {
                return SignInFailureReason.Cancelled;
            }
        }

        return SignInFailureReason.ProviderError;
    }

    /// <summary>
    /// Records the sign-in and builds the session.
    /// </summary>
    /// <param name="tokenPrincipal">The principal from the validated ID token, with its original claim names.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The session principal, or the reason the sign-in is refused.</returns>
    public async Task<SignInOutcome> CompleteAsync(ClaimsPrincipal tokenPrincipal, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(tokenPrincipal);

        var options = oidcOptions.Value;
        var issuer = tokenPrincipal.FindFirst(SessionClaims.Issuer)?.Value ?? string.Empty;
        var subject = tokenPrincipal.FindFirst(SessionClaims.Subject)?.Value ?? string.Empty;
        var request = new RecordSignInRequest
        {
            Issuer = issuer,
            Subject = subject,
            Email = tokenPrincipal.FindFirst(SessionClaims.Email)?.Value,
            DisplayName = tokenPrincipal.FindFirst(options.NameClaimType)?.Value,
        };

        Guid userId;
        try
        {
            userId = await mediator.SendCommand<RecordSignInCommand, Guid>(new RecordSignInCommand(request), cancellationToken);
        }
        catch (BusinessRuleException exception)
        {
            // Request validation and the domain both throw it, with what went wrong as its code (data-model.md "Business errors used by sign-in")
            var reason = exception.Code?.Key switch
            {
                UserErrorCodes.EmailTaken => SignInFailureReason.EmailTaken,
                UserErrorCodes.EmailInvalid => SignInFailureReason.EmailMissing,
                _ => SignInFailureReason.ProviderError,
            };
            LogRefused(logger, reason, issuer, subject);
            return SignInOutcome.Refused(reason);
        }

        // The e-mail the record now holds, normalised the same way
        var session = new SessionData(
            issuer,
            subject,
            request.Email?.Trim().ToLowerInvariant() ?? throw new InvalidOperationException("Email is null"),
            request.DisplayName,
            AppRoles.Known(tokenPrincipal.FindAll(options.RoleClaimType).Select(claim => claim.Value)),
            userId);

        return SignInOutcome.SignedIn(SessionClaims.CreatePrincipal(session, options.NameClaimType, options.RoleClaimType));
    }

    // E-mail addresses are not logged (research R-09)
    [LoggerMessage(Level = LogLevel.Warning, Message = "Sign-in refused: {Reason}. Issuer {Issuer}, subject {Subject}.")]
    private static partial void LogRefused(ILogger logger, string reason, string issuer, string subject);
}
