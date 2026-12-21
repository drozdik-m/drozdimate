using Drozdimate.Server.Authentication;
using MartinDrozdik.DDD.Testing;
using MartinDrozdik.DDD.Web.Databases;

namespace Drozdimate.Server.Tests;

/// <summary>
/// Builds the server for integration tests, pointed at the Tests database (Tests.publish.xml of db/DrozdimateDb).
/// </summary>
/// <remarks>
/// The OIDC settings are dummies so that startup validation passes; no test contacts an identity provider.
/// Sessions are simulated with <see cref="WithSession"/>, which builds the same principal a real sign-in produces.
/// <see cref="TestedAppBuilder{TProgram}.WithUserAndRoles"/> also works with the policies:
/// it creates an authenticated identity whose role claim type is <c>ClaimTypes.Role</c>, the identity's own role type, so <c>IsInRole</c> sees the roles.
/// It carries no <c>drozdimate:user_id</c>, so <c>/api/auth/me</c> tests use <see cref="WithSession"/>.
/// </remarks>
public class ServerAppBuilder : TestedAppBuilder<Program>
{
    /// <summary>
    /// The issuer of simulated sessions.
    /// </summary>
    public const string TestAuthority = "https://idp.test/realms/test";

    private const string TestsConnectionString = "Server=MARTINPC\\DB;Database=DrozdimateTests;Trusted_Connection=True;Encrypt=false;MultipleActiveResultSets=true";

    public ServerAppBuilder(ITestOutputHelper testOutputHelper)
        : base(testOutputHelper)
    {
        WithOption<DatabaseOptions>(e => e.ConnectionString, TestsConnectionString);
        WithOption<OidcOptions>(e => e.Authority, TestAuthority);
        WithOption<OidcOptions>(e => e.ClientId, "test-client");
        WithOption<OidcOptions>(e => e.ClientSecret, "test-secret");
    }

    /// <summary>
    /// Signs every request in as a session with <paramref name="roles"/>, shaped like a real Drozdimate session.
    /// </summary>
    /// <param name="roles">The roles the provider granted.</param>
    /// <param name="userId">The id of the person's record; a random one when not given.</param>
    /// <param name="email">The e-mail address in the session.</param>
    /// <param name="displayName">The name in the session.</param>
    /// <returns>The same builder, for chaining.</returns>
    public ServerAppBuilder WithSession(IEnumerable<string> roles, Guid? userId = null, string email = "session@drozdimate.test", string? displayName = null)
    {
        var options = new OidcOptions();
        var session = new SessionData(TestAuthority, "test-subject", email, displayName, roles.ToList(), userId ?? Guid.NewGuid());
        WithClaimsPrincipal(SessionClaims.CreatePrincipal(session, options.NameClaimType, options.RoleClaimType));
        return this;
    }
}
