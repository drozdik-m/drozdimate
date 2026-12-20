using System.Security.Claims;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Users;
using MartinDrozdik.DDD.Testing;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

namespace Drozdimate.Server.Tests.Authentication;

/// <summary>
/// The step between a validated ID token and the session, with hand-built token principals (research R-16).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class SignInCompletionTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly UserTestData _data = new(testOutputHelper);

    public static TheoryData<Exception> OtherFailures()
    {
        var serverError = new OpenIdConnectProtocolException("Message contains error: 'server_error'");
        serverError.Data["error"] = "server_error";
        return
        [
            serverError,
            new AuthenticationFailureException("Correlation failed."),
            new InvalidOperationException("The nonce cannot be validated."),
        ];
    }

    [Fact]
    public async Task Session_keeps_only_the_roles_drozdimate_knows()
    {
        // Arrange: what Keycloak sends for an account created in the admin console
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var token = TokenPrincipal(
            UserTestData.NewSubject(),
            UserTestData.NewEmail(),
            "Jana",
            ["offline_access", "default-roles-drozdimate", "uma_authorization", "user", "User", "user"]);

        // Act
        var outcome = await Complete(app, token);

        // Assert
        Assert.Equal(["user"], SessionClaims.GetRoles(outcome.Principal!));
    }

    [Fact]
    public async Task Valid_token_records_the_sign_in_and_builds_the_slim_session()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var subject = UserTestData.NewSubject();
        var email = UserTestData.NewEmail();
        var token = TokenPrincipal(subject, email, "Jana Nováková", ["user", "admin"], extraClaims: [new Claim("at_hash", "abc"), new Claim("sid", "s1")]);

        // Act
        var outcome = await Complete(app, token);

        // Assert
        Assert.Null(outcome.FailureReason);
        var session = Assert.IsType<ClaimsPrincipal>(outcome.Principal);
        var user = Assert.Single(await UsersOfAsync(app));
        Assert.Equal(user.Id, SessionClaims.GetUserId(session));
        Assert.Equal(["user", "admin"], SessionClaims.GetRoles(session));
        Assert.True(session.IsInRole("admin"));
        Assert.Equal("Jana Nováková", session.Identity?.Name);

        // Only the claims data-model.md "Session" lists
        Assert.Equivalent(
            new[] { "iss", "sub", "email", "name", "roles", "drozdimate:user_id" },
            session.Claims.Select(claim => claim.Type).Distinct().ToArray(),
            strict: true);
        Assert.Equal(_data.Issuer, session.FindFirst("iss")?.Value);
        Assert.Equal(subject, session.FindFirst("sub")?.Value);
        Assert.Equal(email, session.FindFirst("email")?.Value);
    }

    [Fact]
    public async Task Token_without_roles_or_name_still_signs_in()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var token = TokenPrincipal(UserTestData.NewSubject(), UserTestData.NewEmail(), name: null, roles: []);

        // Act
        var outcome = await Complete(app, token);

        // Assert
        var session = Assert.IsType<ClaimsPrincipal>(outcome.Principal);
        Assert.Empty(SessionClaims.GetRoles(session));
        Assert.Null(session.FindFirst("name"));
    }

    [Fact]
    public async Task Token_without_an_email_is_refused_as_email_missing()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var token = TokenPrincipal(UserTestData.NewSubject(), email: null, "No Mail", ["user"]);

        // Act
        var outcome = await Complete(app, token);

        // Assert
        Assert.Null(outcome.Principal);
        Assert.Equal(SignInFailureReason.EmailMissing, outcome.FailureReason);
        Assert.Empty(await UsersOfAsync(app));
    }

    [Fact]
    public async Task Token_with_a_malformed_email_is_refused_as_email_missing()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var token = TokenPrincipal(UserTestData.NewSubject(), "not-an-email", "Bad Mail", ["user"]);

        // Act
        var outcome = await Complete(app, token);

        // Assert
        Assert.Equal(SignInFailureReason.EmailMissing, outcome.FailureReason);
    }

    [Fact]
    public async Task Token_with_another_persons_email_is_refused_as_email_taken()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var email = UserTestData.NewEmail();
        await Complete(app, TokenPrincipal(UserTestData.NewSubject(), email, "Owner", ["user"]));

        // Act
        var outcome = await Complete(app, TokenPrincipal(UserTestData.NewSubject(), email.ToUpperInvariant(), "Intruder", ["user"]));

        // Assert
        Assert.Null(outcome.Principal);
        Assert.Equal(SignInFailureReason.EmailTaken, outcome.FailureReason);
    }

    [Fact]
    public void Provider_access_denied_means_the_person_cancelled()
    {
        // Arrange: the OIDC handler copies the provider's error code into the exception's data
        var failure = new OpenIdConnectProtocolException("Message contains error: 'access_denied'");
        failure.Data["error"] = "access_denied";

        // Act
        var reason = SignInCompletion.ReasonForRemoteFailure(new AuthenticationFailureException("Remote failure.", failure));

        // Assert
        Assert.Equal(SignInFailureReason.Cancelled, reason);
    }

    [Theory]
    [MemberData(nameof(OtherFailures))]
    public void Any_other_failure_is_a_provider_error(Exception failure)
    {
        // Act
        var reason = SignInCompletion.ReasonForRemoteFailure(failure);

        // Assert
        Assert.Equal(SignInFailureReason.ProviderError, reason);
    }

    [Fact]
    public void Failure_without_details_is_a_provider_error()
    {
        // Act
        var reason = SignInCompletion.ReasonForRemoteFailure(null);

        // Assert
        Assert.Equal(SignInFailureReason.ProviderError, reason);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<SignInOutcome> Complete(TestedApp<Program> app, ClaimsPrincipal token)
        => app.GetScopedService<SignInCompletion>().CompleteAsync(token, TestContext.Current.CancellationToken);

    private ClaimsPrincipal TokenPrincipal(string subject, string? email, string? name, IEnumerable<string> roles, IEnumerable<Claim>? extraClaims = null)
    {
        // Claim names as the handler leaves them with MapInboundClaims = false
        var claims = new List<Claim> { new("iss", _data.Issuer), new("sub", subject) };
        if (email != null)
        {
            claims.Add(new Claim("email", email));
        }

        if (name != null)
        {
            claims.Add(new Claim("name", name));
        }

        claims.AddRange(roles.Select(role => new Claim("roles", role)));
        claims.AddRange(extraClaims ?? []);
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "AuthenticationTypes.Federation", "name", "roles"));
    }

    private Task<List<Domain.Users.User>> UsersOfAsync(TestedApp<Program> app)
        => app.GetScopedService<AppDomainContext>().Users.AsNoTracking()
            .Where(e => e.Identity.Issuer == _data.Issuer)
            .ToListAsync(TestContext.Current.CancellationToken);
}
