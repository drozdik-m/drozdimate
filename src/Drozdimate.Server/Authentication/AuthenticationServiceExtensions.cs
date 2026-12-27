using Drozdimate.Domain.Users;
using MartinDrozdik.DDD.Options;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// Registers sign-in (OpenID Connect, BFF pattern), the session cookie and the authorization policies.
/// </summary>
public static class AuthenticationServiceExtensions
{
    /// <summary>
    /// The session scheme: the default for authenticating, challenging (401) and forbidding (403).
    /// </summary>
    public const string CookieScheme = CookieAuthenticationDefaults.AuthenticationScheme;

    /// <summary>
    /// The OpenID Connect scheme, used only by the login and logout endpoints.
    /// </summary>
    public const string OidcScheme = OpenIdConnectDefaults.AuthenticationScheme;

    /// <summary>
    /// The address the provider returns the browser to after sign-in.
    /// </summary>
    public const string SignInCallbackPath = "/api/auth/signin-oidc";

    /// <summary>
    /// The address the provider returns the browser to after sign-out.
    /// </summary>
    public const string SignOutCallbackPath = "/api/auth/signout-callback-oidc";

    /// <summary>
    /// The name of the session cookie.
    /// </summary>
    public const string SessionCookieName = "drozdimate.session";

    /// <summary>
    /// Adds authentication and authorization to the host.
    /// </summary>
    /// <param name="builder">The host builder.</param>
    /// <returns>The same builder, for chaining.</returns>
    public static WebApplicationBuilder AddAppAuthentication(this WebApplicationBuilder builder)
    {
        builder.Services.AddValidatedAppOptions<OidcOptions>();
        builder.Services.AddValidatedAppOptions<SessionOptions>();
        builder.Services.AddScoped<SignInCompletion>();

        // The domain context shows only what this person may see
        builder.Services.AddHttpContextAccessor();
        builder.Services.AddScoped<ICurrentUser, SessionCurrentUser>();

        // The cookie is the default for everything, so a missing session answers 401 instead of redirecting.
        // Only /api/auth/login challenges the OpenID Connect scheme, by name.
        builder.Services.AddAuthentication(CookieScheme)
            .AddCookie(CookieScheme)
            .AddOpenIdConnect(OidcScheme, _ => { });

        builder.Services.AddOptions<CookieAuthenticationOptions>(CookieScheme)
            .Configure<IOptions<SessionOptions>>((options, session) => ConfigureCookie(options, session.Value));

        builder.Services.AddOptions<OpenIdConnectOptions>(OidcScheme)
            .Configure<IOptions<OidcOptions>>((options, oidc) => ConfigureOpenIdConnect(options, oidc.Value));

        // Deny by default: an endpoint without its own rule needs a signed-in person
        var signedIn = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build();
        builder.Services.AddAuthorizationBuilder()
            .AddPolicy(Policies.SignedIn, signedIn)
            .AddPolicy(Policies.AppUser, policy => policy.RequireAuthenticatedUser().RequireRole(AppRoles.User))
            .AddPolicy(Policies.Admin, policy => policy.RequireAuthenticatedUser().RequireRole(AppRoles.Admin))
            .SetFallbackPolicy(signedIn);

        return builder;
    }

    private static void ConfigureCookie(CookieAuthenticationOptions options, SessionOptions session)
    {
        options.Cookie.Name = SessionCookieName;
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.Cookie.SameSite = SameSiteMode.Lax;

        // The session ends after this long without a request; each request past half of it renews the cookie
        options.ExpireTimeSpan = session.IdleTimeout;
        options.SlidingExpiration = true;

        // /api never redirects: no session is 401, a missing role is 403
        options.Events.OnRedirectToLogin = context => Results.Problem(statusCode: StatusCodes.Status401Unauthorized).ExecuteAsync(context.HttpContext);
        options.Events.OnRedirectToAccessDenied = context => Results.Problem(statusCode: StatusCodes.Status403Forbidden).ExecuteAsync(context.HttpContext);
    }

    private static void ConfigureOpenIdConnect(OpenIdConnectOptions options, OidcOptions oidc)
    {
        options.SignInScheme = CookieScheme;
        options.Authority = oidc.Authority;
        options.ClientId = oidc.ClientId;
        options.ClientSecret = oidc.ClientSecret;
        options.RequireHttpsMetadata = oidc.RequireHttpsMetadata;

        // Authorization code flow with PKCE; the ID token is the only source of claims
        options.ResponseType = OpenIdConnectResponseType.Code;
        options.UsePkce = true;
        options.GetClaimsFromUserInfoEndpoint = false;
        options.Scope.Clear();
        foreach (var scope in oidc.GetScopes())
        {
            options.Scope.Add(scope);
        }

        // Tokens are never stored (FR-007), and claims keep their standard OIDC names
        options.SaveTokens = false;
        options.MapInboundClaims = false;
        options.TokenValidationParameters.NameClaimType = oidc.NameClaimType;
        options.TokenValidationParameters.RoleClaimType = oidc.RoleClaimType;

        options.CallbackPath = SignInCallbackPath;
        options.SignedOutCallbackPath = SignOutCallbackPath;
        options.SignedOutRedirectUri = ReturnUrl.Default;

        OidcEvents.Attach(options);
    }
}
