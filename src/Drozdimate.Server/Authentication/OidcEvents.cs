using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// The OpenID Connect handler's events: complete the sign-in, explain failures, and hand the sign-out address to the logout endpoint.
/// </summary>
public static partial class OidcEvents
{
    /// <summary>
    /// The <see cref="HttpContext.Items"/> key the provider's sign-out address is left under.
    /// </summary>
    public const string SignOutUrlItem = "Drozdimate.SignOutUrl";

    /// <summary>
    /// Attaches the events to <paramref name="options"/>.
    /// </summary>
    /// <param name="options">The OIDC handler options.</param>
    public static void Attach(OpenIdConnectOptions options)
    {
        options.Events.OnTokenValidated = OnTokenValidatedAsync;
        options.Events.OnRemoteFailure = OnRemoteFailure;
        options.Events.OnRedirectToIdentityProviderForSignOut = OnRedirectToIdentityProviderForSignOut;
        options.Events.OnSignedOutCallbackRedirect = OnSignedOutCallbackRedirect;
    }

    // Records the sign-in and swaps the token's principal for the slim session, or refuses with a reason
    private static async Task OnTokenValidatedAsync(TokenValidatedContext context)
    {
        var completion = context.HttpContext.RequestServices.GetRequiredService<SignInCompletion>();
        var outcome = await completion.CompleteAsync(context.Principal!, context.HttpContext.RequestAborted);

        if (outcome.Principal != null)
        {
            context.Principal = outcome.Principal;
            return;
        }

        // No cookie is issued: the handler stops here
        context.Response.Redirect(SignInFailureReason.ToUrl(outcome.FailureReason!));
        context.HandleResponse();
    }

    // Cancelled sign-ins, provider errors and answers that do not validate end on the "sign-in failed" page
    private static Task OnRemoteFailure(RemoteFailureContext context)
    {
        var reason = SignInCompletion.ReasonForRemoteFailure(context.Failure);
        LogRemoteFailure(CreateLogger(context.HttpContext), reason, context.Failure);

        context.Response.Redirect(SignInFailureReason.ToUrl(reason));
        context.HandleResponse();
        return Task.CompletedTask;
    }

    // The logout endpoint answers with JSON, so the provider's address is captured instead of redirecting to it.
    // client_id lets the provider accept post_logout_redirect_uri without the ID token, which is never stored.
    private static Task OnRedirectToIdentityProviderForSignOut(RedirectContext context)
    {
        context.ProtocolMessage.ClientId = context.Options.ClientId;

        // The handler adds the state only after this event, and this event ends the request first, so it is added here.
        // The provider sends it back to the sign-out callback, which reads the return address from it.
        context.ProtocolMessage.State = context.Options.StateDataFormat.Protect(context.Properties);
        context.HttpContext.Items[SignOutUrlItem] = context.ProtocolMessage.CreateLogoutRequestUrl();
        context.HandleResponse();
        return Task.CompletedTask;
    }

    // Without a readable state the handler answers an empty page, so the person goes to the home page instead
    private static Task OnSignedOutCallbackRedirect(RemoteSignOutContext context)
    {
        if (string.IsNullOrEmpty(context.Properties?.RedirectUri))
        {
            context.Response.Redirect(ReturnUrl.Default);
            context.HandleResponse();
        }

        return Task.CompletedTask;
    }

    private static ILogger CreateLogger(HttpContext context)
        => context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(OidcEvents));

    [LoggerMessage(Level = LogLevel.Warning, Message = "Sign-in failed at the identity provider: {Reason}.")]
    private static partial void LogRemoteFailure(ILogger logger, string reason, Exception? exception);
}
