using FluentValidation;
using MartinDrozdik.DDD.Options;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// The OpenID Connect provider Drozdimate signs people in with (<c>App:Authentication:Oidc</c>).
/// </summary>
/// <remarks>
/// Switching from Keycloak to Microsoft Entra ID changes these values only, never the code.
/// </remarks>
public class OidcOptions : IValidatedAppOptions<OidcOptions>
{
    /// <summary>
    /// The scopes requested when the configuration names none.
    /// </summary>
    public static readonly IReadOnlyList<string> DefaultScopes = ["openid", "profile", "email"];

    /// <inheritdoc />
    public static string Section => "App:Authentication:Oidc";

    /// <inheritdoc />
    public static AbstractValidator<OidcOptions> Validator { get; } = new OidcOptionsValidator();

    /// <summary>
    /// Gets or sets the provider's issuer address, for example <c>http://localhost:8180/realms/drozdimate</c>.
    /// </summary>
    public string Authority { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the id of the Drozdimate application registration at the provider.
    /// </summary>
    public string ClientId { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the secret of the application registration. Comes from user secrets or environment variables.
    /// </summary>
    public string ClientSecret { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the requested scopes; empty means <see cref="DefaultScopes"/>.
    /// </summary>
    public List<string> Scopes { get; set; } = [];

    /// <summary>
    /// Gets or sets the ID token claim that holds the person's name.
    /// </summary>
    public string NameClaimType { get; set; } = "name";

    /// <summary>
    /// Gets or sets the ID token claim that holds the flat list of roles.
    /// </summary>
    public string RoleClaimType { get; set; } = "roles";

    /// <summary>
    /// Gets or sets a value indicating whether the provider's metadata must be fetched over HTTPS.
    /// </summary>
    public bool RequireHttpsMetadata { get; set; } = true;

    /// <summary>
    /// Gets the scopes to request.
    /// </summary>
    /// <returns>The configured scopes, or <see cref="DefaultScopes"/> when none are configured.</returns>
    public IReadOnlyList<string> GetScopes() => Scopes.Count > 0 ? Scopes : DefaultScopes;

    private sealed class OidcOptionsValidator : AbstractValidator<OidcOptions>
    {
        public OidcOptionsValidator()
        {
            RuleFor(e => e.Authority)
                .NotEmpty()
                .Must(IsAbsoluteHttpUri)
                .WithMessage("The authority must be an absolute HTTP or HTTPS URI.");
            RuleFor(e => e.ClientId).NotEmpty();
            RuleFor(e => e.ClientSecret).NotEmpty();
            RuleFor(e => e.Scopes)
                .Must(e => e.Count == 0 || e.Contains("openid"))
                .WithMessage("The scopes must contain openid.");
            RuleFor(e => e.NameClaimType).NotEmpty();
            RuleFor(e => e.RoleClaimType).NotEmpty();
        }

        // The scheme matters: on Linux "/realms/x" parses as the absolute URI file:///realms/x
        private static bool IsAbsoluteHttpUri(string value)
            => Uri.TryCreate(value, UriKind.Absolute, out var uri)
                && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
    }
}
