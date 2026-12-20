using System.Security.Claims;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Users;
using MartinDrozdik.DDD.Testing;
using MartinDrozdik.DDD.Testing.Logging;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Drozdimate.Server.Tests.Authentication;

/// <summary>
/// The OIDC handler's token-validated event: a refused sign-in ends on the explained page, without a session (spec FR-018).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class SignInEventTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly UserTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData(null, "email-missing")]
    [InlineData("", "email-missing")]
    [InlineData("not-an-email", "email-missing")]
    [InlineData("too-long", "email-missing")]
    public async Task Unusable_email_ends_on_the_explained_page_without_a_session(string? email, string reason)
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithTestingLogger(out var logs).Build();
        var subject = UserTestData.NewSubject();
        var claimedEmail = email == "too-long" ? new string('a', 250) + "@drozdimate.test" : email;

        // Act
        var context = await RaiseTokenValidatedAsync(app, TokenPrincipal(subject, claimedEmail));

        // Assert
        AssertRefused(context, reason);
        AssertLoggedWithoutEmail(logs, subject, claimedEmail);
    }

    [Fact]
    public async Task Email_of_another_person_ends_on_the_explained_page_without_a_session()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithTestingLogger(out var logs).Build();
        var email = UserTestData.NewEmail();
        await RaiseTokenValidatedAsync(app, TokenPrincipal(UserTestData.NewSubject(), email));
        var intruder = UserTestData.NewSubject();

        // Act
        var context = await RaiseTokenValidatedAsync(app, TokenPrincipal(intruder, email.ToUpperInvariant()));

        // Assert
        AssertRefused(context, SignInFailureReason.EmailTaken);
        AssertLoggedWithoutEmail(logs, intruder, email);
    }

    [Fact]
    public async Task Malformed_token_data_is_a_provider_error()
    {
        // Arrange: an issuer longer than the record allows
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim("iss", "https://idp.test/" + new string('x', 400)), new Claim("sub", "s"), new Claim("email", UserTestData.NewEmail())],
            "test",
            "name",
            "roles"));

        // Act
        var context = await RaiseTokenValidatedAsync(app, principal);

        // Assert
        AssertRefused(context, SignInFailureReason.ProviderError);
    }

    [Fact]
    public async Task Valid_token_continues_with_the_session_principal()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();

        // Act
        var context = await RaiseTokenValidatedAsync(app, TokenPrincipal(UserTestData.NewSubject(), UserTestData.NewEmail()));

        // Assert
        Assert.Null(context.Result);
        Assert.NotNull(SessionClaims.GetUserId(context.Principal!));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task<TokenValidatedContext> RaiseTokenValidatedAsync(TestedApp<Program> app, ClaimsPrincipal principal)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var httpContext = new DefaultHttpContext { RequestServices = scope.ServiceProvider };
        var options = app.Services.GetRequiredService<IOptionsMonitor<OpenIdConnectOptions>>().Get(AuthenticationServiceExtensions.OidcScheme);
        var scheme = new AuthenticationScheme(AuthenticationServiceExtensions.OidcScheme, null, typeof(OpenIdConnectHandler));
        var context = new TokenValidatedContext(httpContext, scheme, options, principal, new AuthenticationProperties());

        await options.Events.TokenValidated(context);
        return context;
    }

    private static void AssertRefused(TokenValidatedContext context, string reason)
    {
        // Handled: the handler stops, so no session cookie is issued
        Assert.True(context.Result?.Handled);
        Assert.Equal(StatusCodes.Status302Found, context.Response.StatusCode);
        Assert.Equal($"/sign-in-failed?reason={reason}", context.Response.Headers.Location.ToString());
        Assert.Null(context.Principal?.FindFirst(SessionClaims.UserId));
    }

    private void AssertLoggedWithoutEmail(TestLogger logs, string subject, string? email)
    {
        var warning = Assert.Single(logs.AtLeast(LogLevel.Warning), e => e.Message.Contains(subject, StringComparison.Ordinal));
        Assert.Contains(_data.Issuer, warning.Message, StringComparison.Ordinal);
        if (!string.IsNullOrEmpty(email))
        {
            Assert.DoesNotContain(email, warning.Message, StringComparison.OrdinalIgnoreCase);
        }
    }

    private ClaimsPrincipal TokenPrincipal(string subject, string? email)
    {
        var claims = new List<Claim> { new("iss", _data.Issuer), new("sub", subject), new("roles", "user") };
        if (email != null)
        {
            claims.Add(new Claim("email", email));
        }

        return new ClaimsPrincipal(new ClaimsIdentity(claims, "test", "name", "roles"));
    }
}
