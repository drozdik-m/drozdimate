using Drozdimate.Server.Authentication;
using MartinDrozdik.DDD.Testing;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

namespace Drozdimate.Server.Tests.Authentication;

/// <summary>
/// Stands in for the identity provider's metadata, so sign-in and sign-out run without a network.
/// </summary>
public static class OidcProviderStub
{
    /// <summary>
    /// The provider's authorization endpoint.
    /// </summary>
    public const string AuthorizationEndpoint = ServerAppBuilder.TestAuthority + "/protocol/openid-connect/auth";

    /// <summary>
    /// The provider's sign-out endpoint.
    /// </summary>
    public const string EndSessionEndpoint = ServerAppBuilder.TestAuthority + "/protocol/openid-connect/logout";

    private static readonly OpenIdConnectConfiguration Configuration = new()
    {
        Issuer = ServerAppBuilder.TestAuthority,
        AuthorizationEndpoint = AuthorizationEndpoint,
        TokenEndpoint = ServerAppBuilder.TestAuthority + "/protocol/openid-connect/token",
        EndSessionEndpoint = EndSessionEndpoint,
    };

    /// <summary>
    /// Serves fixed provider metadata.
    /// </summary>
    /// <param name="builder">The app builder.</param>
    /// <returns>The same builder, for chaining.</returns>
    public static TestedAppBuilder<Program> WithStubProvider(this TestedAppBuilder<Program> builder)
        => builder.WithServices(services => services.PostConfigure<OpenIdConnectOptions>(AuthenticationServiceExtensions.OidcScheme, options =>
        {
            options.Configuration = Configuration;
            options.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(Configuration);
        }));

    /// <summary>
    /// Makes every metadata request fail, as when the provider is down.
    /// </summary>
    /// <param name="builder">The app builder.</param>
    /// <returns>The same builder, for chaining.</returns>
    public static TestedAppBuilder<Program> WithUnreachableProvider(this TestedAppBuilder<Program> builder)
        => builder.WithServices(services => services.PostConfigure<OpenIdConnectOptions>(AuthenticationServiceExtensions.OidcScheme, options =>
        {
            options.Configuration = null;
            options.ConfigurationManager = new UnreachableConfigurationManager();
        }));

    private sealed class UnreachableConfigurationManager : IConfigurationManager<OpenIdConnectConfiguration>
    {
        public Task<OpenIdConnectConfiguration> GetConfigurationAsync(CancellationToken cancel)
            => throw new InvalidOperationException("IDX20803: Unable to obtain configuration from the test provider.");

        public void RequestRefresh()
        {
        }
    }
}
