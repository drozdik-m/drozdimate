using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using Drozdimate.Business.Api.Users;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Users;
using MartinDrozdik.DDD.Testing;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;

namespace Drozdimate.Server.Tests.Authentication;

/// <summary>
/// The <c>/api/auth</c> endpoints against a stubbed identity provider (contracts/http-api.md, spec FR-038).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AuthEndpointsTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly UserTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Login_sends_an_anonymous_visitor_to_the_provider_with_pkce_and_keeps_the_return_address()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithStubProvider().Build();

        // Act
        var response = await NoRedirectClient(app).GetAsync("/api/auth/login?returnUrl=%2Fa%3Fb%3D1", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.Found, response.StatusCode);
        var location = response.Headers.Location!;
        Assert.StartsWith(OidcProviderStub.AuthorizationEndpoint, location.ToString(), StringComparison.Ordinal);

        var query = QueryHelpers.ParseQuery(location.Query);
        Assert.Equal("test-client", query["client_id"]);
        Assert.Equal("code", query["response_type"]);
        Assert.Equal("S256", query["code_challenge_method"]);
        Assert.False(string.IsNullOrEmpty(query["code_challenge"]));
        Assert.Equal("https://localhost/api/auth/signin-oidc", query["redirect_uri"]);
        Assert.Equal("/a?b=1", ReturnAddressIn(app, query["state"]!));
    }

    [Fact]
    public async Task Login_replaces_a_foreign_return_address_with_the_home_page()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithStubProvider().Build();

        // Act
        var response = await NoRedirectClient(app).GetAsync("/api/auth/login?returnUrl=https%3A%2F%2Fevil.example", TestContext.Current.CancellationToken);

        // Assert
        var query = QueryHelpers.ParseQuery(response.Headers.Location!.Query);
        Assert.Equal("/", ReturnAddressIn(app, query["state"]!));
    }

    [Theory]
    [InlineData("%2Fadmin", "/admin")]
    [InlineData("%2F%2Fevil.example", "/")]
    public async Task Login_sends_a_signed_in_visitor_straight_to_the_return_address(string returnUrl, string expected)
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession(["user"]).WithStubProvider().Build();

        // Act
        var response = await NoRedirectClient(app).GetAsync($"/api/auth/login?returnUrl={returnUrl}", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal(expected, response.Headers.Location?.ToString());
    }

    [Fact]
    public async Task Login_explains_an_unreachable_provider()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithUnreachableProvider().Build();

        // Act
        var response = await NoRedirectClient(app).GetAsync("/api/auth/login?returnUrl=%2F", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/sign-in-failed?reason=provider-unreachable", response.Headers.Location?.ToString());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Logout_clears_the_session_and_returns_the_providers_sign_out_address(bool signedIn)
    {
        // Arrange
        var builder = new ServerAppBuilder(testOutputHelper);
        if (signedIn)
        {
            builder.WithSession(["user"]);
        }

        await using var app = builder.WithStubProvider().Build();

        // Act
        var response = await PostWithCsrfAsync(NoRedirectClient(app), "/api/auth/logout");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var logout = await response.Content.ReadFromJsonAsync<LogoutModel>(TestContext.Current.CancellationToken);
        Assert.StartsWith(OidcProviderStub.EndSessionEndpoint, logout!.SignOutUrl, StringComparison.Ordinal);

        var query = QueryHelpers.ParseQuery(new Uri(logout.SignOutUrl).Query);
        Assert.Equal("test-client", query["client_id"]);
        Assert.Equal("https://localhost/api/auth/signout-callback-oidc", query["post_logout_redirect_uri"]);

        var cleared = Assert.Single(response.Headers.GetValues("Set-Cookie"), e => e.StartsWith("drozdimate.session=", StringComparison.Ordinal));
        Assert.Contains("expires=Thu, 01 Jan 1970", cleared, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Provider_returns_the_signed_out_person_to_the_home_page()
    {
        // Arrange: the sign-out address carries the state the provider sends back to the callback
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession(["user"]).WithStubProvider().Build();
        var client = NoRedirectClient(app);
        var logout = await (await PostWithCsrfAsync(client, "/api/auth/logout")).Content.ReadFromJsonAsync<LogoutModel>(TestContext.Current.CancellationToken);
        var state = QueryHelpers.ParseQuery(new Uri(logout!.SignOutUrl).Query)["state"].ToString();

        // Act
        var response = await client.GetAsync($"/api/auth/signout-callback-oidc?state={Uri.EscapeDataString(state)}", TestContext.Current.CancellationToken);

        // Assert: the return address comes from the state, not from the fallback for a missing one
        Assert.Equal("/", ReturnAddressIn(app, state));
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/", response.Headers.Location?.ToString());
    }

    [Theory]
    [InlineData("")]
    [InlineData("?state=forged")]
    public async Task Sign_out_callback_without_a_readable_state_goes_to_the_home_page(string query)
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithStubProvider().Build();

        // Act
        var response = await NoRedirectClient(app).GetAsync($"/api/auth/signout-callback-oidc{query}", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/", response.Headers.Location?.ToString());
    }

    [Fact]
    public async Task Logout_without_the_csrf_header_is_refused()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithStubProvider().Build();

        // Act
        var response = await NoRedirectClient(app).PostAsync("/api/auth/logout", null, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        Assert.Equal(CsrfHeaderMiddleware.ErrorCode, problem.RootElement.GetProperty("code").GetString());
        var message = Assert.Single(problem.RootElement.GetProperty("errors").GetProperty(CsrfHeaderMiddleware.HeaderName).EnumerateArray()).GetString();
        Assert.Equal("State-changing requests need the X-CSRF: 1 header.", message);
    }

    [Fact]
    public async Task Logout_still_ends_the_session_when_the_provider_is_unreachable()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession(["user"]).WithUnreachableProvider().Build();

        // Act
        var response = await PostWithCsrfAsync(NoRedirectClient(app), "/api/auth/logout");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var logout = await response.Content.ReadFromJsonAsync<LogoutModel>(TestContext.Current.CancellationToken);
        Assert.Equal("/", logout!.SignOutUrl);
        Assert.Contains(response.Headers.GetValues("Set-Cookie"), e => e.StartsWith("drozdimate.session=", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Me_answers_401_without_a_session()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithStubProvider().Build();

        // Act
        var response = await NoRedirectClient(app).GetAsync("/api/auth/me", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Theory]
    [InlineData("user,admin")]
    [InlineData("user")]
    [InlineData("")]
    public async Task Me_returns_the_record_and_the_sessions_roles(string roleList)
    {
        // Arrange
        var roles = roleList.Split(',', StringSplitOptions.RemoveEmptyEntries);
        var email = UserTestData.NewEmail();
        var userId = await CreateRecordAsync(email, "Jana Nováková");
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession(roles, userId: userId).WithStubProvider().Build();

        // Act
        var response = await NoRedirectClient(app).GetAsync("/api/auth/me", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var me = await response.Content.ReadFromJsonAsync<CurrentUserModel>(TestContext.Current.CancellationToken);
        Assert.Equal(userId, me!.Id);
        Assert.Equal(email, me.Email);
        Assert.Equal("Jana Nováková", me.DisplayName);
        Assert.Equal(roles, me.Roles);
    }

    [Fact]
    public async Task Me_answers_404_problem_details_when_the_record_is_gone()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession(["user"], userId: Guid.CreateVersion7()).WithStubProvider().Build();

        // Act
        var response = await NoRedirectClient(app).GetAsync("/api/auth/me", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Sign_in_callback_is_reachable_without_a_session_or_csrf_header()
    {
        // Arrange: a cross-site form post, as the provider sends, but with no valid state
        await using var app = new ServerAppBuilder(testOutputHelper).WithStubProvider().Build();
        var form = new FormUrlEncodedContent(new Dictionary<string, string> { ["code"] = "abc", ["state"] = "forged" });

        // Act
        var response = await NoRedirectClient(app).PostAsync("/api/auth/signin-oidc", form, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/sign-in-failed?reason=provider-error", response.Headers.Location?.ToString());
    }

    [Fact]
    public async Task Provider_error_on_the_callback_means_the_person_cancelled()
    {
        // Arrange: start a real sign-in to get valid state, then answer as a provider whose user pressed Cancel
        await using var app = new ServerAppBuilder(testOutputHelper).WithStubProvider().Build();
        var client = NoRedirectClient(app);
        var challenge = await client.GetAsync("/api/auth/login?returnUrl=%2F", TestContext.Current.CancellationToken);
        var state = QueryHelpers.ParseQuery(challenge.Headers.Location!.Query)["state"].ToString();

        // Act
        var response = await client.GetAsync($"/api/auth/signin-oidc?error=access_denied&state={Uri.EscapeDataString(state)}", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/sign-in-failed?reason=cancelled", response.Headers.Location?.ToString());
    }

    [Fact]
    public async Task Session_cookie_is_http_only_secure_and_same_site_lax()
    {
        // Arrange
        await using var app = SessionCookieApp(new FakeTimeProvider(DateTimeOffset.UtcNow)).Build();

        // Act
        var response = await NoRedirectClient(app).GetAsync("/test-session/sign-in", TestContext.Current.CancellationToken);

        // Assert
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"), e => e.StartsWith("drozdimate.session=", StringComparison.Ordinal));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Session_ends_after_the_idle_timeout_and_each_request_past_half_of_it_extends_it()
    {
        // Arrange: the cookie lives for the browser session; the ticket inside expires after IdleTimeout (8 h) without requests
        var time = new FakeTimeProvider(DateTimeOffset.UtcNow);
        await using var app = SessionCookieApp(time).Build();
        var client = NoRedirectClient(app);
        await client.GetAsync("/test-session/sign-in", TestContext.Current.CancellationToken);

        // Act & Assert: past half the timeout, a request renews the session
        time.Advance(TimeSpan.FromHours(4) + TimeSpan.FromMinutes(1));
        var renewed = await client.GetAsync("/test-session/probe", TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, renewed.StatusCode);
        Assert.Contains(renewed.Headers.GetValues("Set-Cookie"), e => e.StartsWith("drozdimate.session=", StringComparison.Ordinal));

        // Still valid 7 h 59 min after the renewal, past the original 8 h
        time.Advance(TimeSpan.FromHours(7) + TimeSpan.FromMinutes(59));
        var stillValid = await client.GetAsync("/test-session/probe", TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, stillValid.StatusCode);

        // More than 8 h without a request ends the session
        time.Advance(TimeSpan.FromHours(8) + TimeSpan.FromMinutes(1));
        var expired = await client.GetAsync("/test-session/probe", TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.Unauthorized, expired.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    // The test server is reached over https, so the Secure session cookie is stored and sent back
    private static HttpClient NoRedirectClient(TestedApp<Program> app)
        => app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, BaseAddress = new Uri("https://localhost") });

    private static Task<HttpResponseMessage> PostWithCsrfAsync(HttpClient client, string path)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path);
        request.Headers.Add(CsrfHeaderMiddleware.HeaderName, "1");
        return client.SendAsync(request, TestContext.Current.CancellationToken);
    }

    // The sign-in step reads it back from the state the provider returns
    private static string? ReturnAddressIn(TestedApp<Program> app, string state)
    {
        var options = app.Services.GetRequiredService<IOptionsMonitor<OpenIdConnectOptions>>().Get(AuthenticationServiceExtensions.OidcScheme);
        return options.StateDataFormat.Unprotect(state)?.RedirectUri;
    }

    private TestedAppBuilder<Program> SessionCookieApp(FakeTimeProvider time)
        => new ServerAppBuilder(testOutputHelper)
            .WithFakeTime(time)
            .WithStubProvider()
            .WithEndpoints(endpoints =>
            {
                endpoints.MapGet("/test-session/sign-in", async (HttpContext context) =>
                {
                    var session = new SessionData(ServerAppBuilder.TestAuthority, "cookie-test", "cookie@drozdimate.test", null, ["user"], Guid.NewGuid());
                    await context.SignInAsync(AuthenticationServiceExtensions.CookieScheme, SessionClaims.CreatePrincipal(session, "name", "roles"));
                }).AllowAnonymous();
                endpoints.MapGet("/test-session/probe", (ClaimsPrincipal user) => user.FindFirst("sub")?.Value);
            });

    private async Task<Guid> CreateRecordAsync(string email, string displayName)
    {
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        return await UserTestData.SignInAsync(app, _data.Request(UserTestData.NewSubject(), email, displayName));
    }
}
