using System.Net;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Users;
using MartinDrozdik.DDD.Testing;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Authentication;

/// <summary>
/// Who may call what: the test matrix in contracts/http-api.md (spec FR-035, FR-038, SC-004).
/// </summary>
/// <remarks>
/// The matrix asserts exact status codes. <c>EndpointSmokeTester</c> accepts any 2xx, which would let a rule
/// that wrongly answers 200 pass, so it does not fit access rules.
/// </remarks>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AccessRulesTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly UserTestData _data = new(testOutputHelper);

    /// <summary>
    /// Who sends the request.
    /// </summary>
    public enum Caller
    {
        /// <summary>No session.</summary>
        Anonymous,

        /// <summary>A session without roles.</summary>
        NoRoles,

        /// <summary>A session with <c>user</c>.</summary>
        User,

        /// <summary>A session with <c>user</c> and <c>admin</c>.</summary>
        Admin,
    }

    /// <summary>
    /// Gets the rows of the test matrix.
    /// </summary>
    public static TheoryData<string, string, Caller, HttpStatusCode> Matrix => new()
    {
        { "GET", "/api/auth/login?returnUrl=%2F", Caller.Anonymous, HttpStatusCode.Found },
        { "GET", "/api/auth/login?returnUrl=%2F", Caller.NoRoles, HttpStatusCode.Redirect },
        { "GET", "/api/auth/login?returnUrl=%2F", Caller.User, HttpStatusCode.Redirect },
        { "GET", "/api/auth/login?returnUrl=%2F", Caller.Admin, HttpStatusCode.Redirect },
        { "POST", "/api/auth/logout", Caller.Anonymous, HttpStatusCode.OK },
        { "POST", "/api/auth/logout", Caller.NoRoles, HttpStatusCode.OK },
        { "POST", "/api/auth/logout", Caller.User, HttpStatusCode.OK },
        { "POST", "/api/auth/logout", Caller.Admin, HttpStatusCode.OK },
        { "GET", "/api/auth/me", Caller.Anonymous, HttpStatusCode.Unauthorized },
        { "GET", "/api/auth/me", Caller.NoRoles, HttpStatusCode.OK },
        { "GET", "/api/auth/me", Caller.User, HttpStatusCode.OK },
        { "GET", "/api/auth/me", Caller.Admin, HttpStatusCode.OK },
        { "GET", "/api/admin/summary", Caller.Anonymous, HttpStatusCode.Unauthorized },
        { "GET", "/api/admin/summary", Caller.NoRoles, HttpStatusCode.Forbidden },
        { "GET", "/api/admin/summary", Caller.User, HttpStatusCode.Forbidden },
        { "GET", "/api/admin/summary", Caller.Admin, HttpStatusCode.OK },

        // No successful row: the project it creates would keep the clean-up from deleting its member (see SeedTestProjectTests)
        { "POST", "/api/admin/seeds/test-project", Caller.Anonymous, HttpStatusCode.Unauthorized },
        { "POST", "/api/admin/seeds/test-project", Caller.NoRoles, HttpStatusCode.Forbidden },
        { "POST", "/api/admin/seeds/test-project", Caller.User, HttpStatusCode.Forbidden },
        { "GET", "/api/does-not-exist", Caller.Anonymous, HttpStatusCode.Unauthorized },
        { "GET", "/api/does-not-exist", Caller.NoRoles, HttpStatusCode.Forbidden },
        { "GET", "/api/does-not-exist", Caller.User, HttpStatusCode.NotFound },
        { "GET", "/api/does-not-exist", Caller.Admin, HttpStatusCode.NotFound },
    };

    [Theory]
    [MemberData(nameof(Matrix))]
    public async Task Endpoint_answers_the_caller_as_the_matrix_says(string method, string path, Caller caller, HttpStatusCode expected)
    {
        // Arrange
        var userId = caller == Caller.Anonymous ? (Guid?)null : await CreateRecordAsync();
        var builder = new ServerAppBuilder(testOutputHelper);
        if (userId is { } id)
        {
            builder.WithSession(RolesOf(caller), userId: id);
        }

        await using var app = builder.WithStubProvider().Build();

        // Act
        var request = new HttpRequestMessage(new HttpMethod(method), path);
        request.Headers.Add(CsrfHeaderMiddleware.HeaderName, "1");
        var response = await NoRedirectClient(app).SendAsync(request, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(expected, response.StatusCode);
        if ((int)expected >= 400)
        {
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        }
    }

    [Fact]
    public async Task Everything_spec_fr_035_lists_answers_without_a_session()
    {
        // Arrange: a built front end with a page and an asset
        var webRoot = Directory.CreateTempSubdirectory("drozdimate-webroot-");
        await File.WriteAllTextAsync(Path.Combine(webRoot.FullName, "index.html"), "<!DOCTYPE html><title>Drozdimate</title>", TestContext.Current.CancellationToken);
        Directory.CreateDirectory(Path.Combine(webRoot.FullName, "assets"));
        await File.WriteAllTextAsync(Path.Combine(webRoot.FullName, "assets", "app.js"), "export {};", TestContext.Current.CancellationToken);

        await using var app = new ServerAppBuilder(testOutputHelper)
            .With(host => host.UseSetting(WebHostDefaults.WebRootKey, webRoot.FullName))
            .WithDisposable(() => webRoot.Delete(recursive: true))
            .WithStubProvider()
            .Build();
        var client = NoRedirectClient(app);
        var token = TestContext.Current.CancellationToken;

        // Act
        var login = await client.GetAsync("/api/auth/login?returnUrl=%2F", token);
        var logout = await client.SendAsync(WithCsrf(HttpMethod.Post, "/api/auth/logout"), token);
        var health = await client.GetAsync("/health", token);
        var spaRoute = await client.GetAsync("/some/spa/route", token);
        var asset = await client.GetAsync("/assets/app.js", token);

        // Assert
        Assert.Equal(HttpStatusCode.Found, login.StatusCode);
        Assert.Equal(HttpStatusCode.OK, logout.StatusCode);
        Assert.Equal(HttpStatusCode.OK, health.StatusCode);
        Assert.Equal(HttpStatusCode.OK, spaRoute.StatusCode);
        Assert.Equal("text/html", spaRoute.Content.Headers.ContentType?.MediaType);
        Assert.Contains("<title>Drozdimate</title>", await spaRoute.Content.ReadAsStringAsync(token), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.OK, asset.StatusCode);
    }

    [Fact]
    public async Task Every_endpoint_states_its_access_rule()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();

        // Act
        var endpoints = app.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>().ToList();

        // Assert
        Assert.NotEmpty(endpoints);
        Assert.All(endpoints, endpoint => Assert.True(
            endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null || endpoint.Metadata.GetOrderedMetadata<IAuthorizeData>().Any(),
            $"{endpoint.RoutePattern.RawText} has neither a policy nor AllowAnonymous"));

        // Controller routes have no leading slash, minimal API routes do
        static string PathOf(RouteEndpoint endpoint) => "/" + endpoint.RoutePattern.RawText?.TrimStart('/');
        var api = endpoints.Where(e => PathOf(e).StartsWith("/api/", StringComparison.Ordinal)
            && !PathOf(e).StartsWith("/api/auth/", StringComparison.Ordinal)).ToList();
        Assert.Contains(api, e => PathOf(e) == "/api/admin/summary");
        Assert.All(api, endpoint => Assert.True(
            endpoint.Metadata.GetOrderedMetadata<IAuthorizeData>().Any(data => data.Policy == Policies.AppUser),
            $"{PathOf(endpoint)} does not require {Policies.AppUser}"));
    }

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("PATCH")]
    [InlineData("DELETE")]
    public async Task State_changing_api_request_without_the_csrf_header_is_rejected(string method)
    {
        // Arrange: a module endpoint, so the rule is shown to hold beyond logout
        await using var app = new ServerAppBuilder(testOutputHelper)
            .WithSession([AppRoles.User])
            .WithEndpoints(endpoints => endpoints.MapMethods("/api/test-csrf", [method], () => TypedResults.NoContent()).RequireAuthorization(Policies.AppUser))
            .Build();
        var client = NoRedirectClient(app);

        // Act
        var without = await client.SendAsync(new HttpRequestMessage(new HttpMethod(method), "/api/test-csrf"), TestContext.Current.CancellationToken);
        var with = await client.SendAsync(WithCsrf(new HttpMethod(method), "/api/test-csrf"), TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, without.StatusCode);
        Assert.Contains(CsrfHeaderMiddleware.ErrorCode, await without.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.NoContent, with.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static string[] RolesOf(Caller caller) => caller switch
    {
        Caller.User => [AppRoles.User],
        Caller.Admin => [AppRoles.User, AppRoles.Admin],
        _ => [],
    };

    private static HttpClient NoRedirectClient(TestedApp<Program> app)
        => app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, BaseAddress = new Uri("https://localhost") });

    private static HttpRequestMessage WithCsrf(HttpMethod method, string path)
    {
        var request = new HttpRequestMessage(method, path);
        request.Headers.Add(CsrfHeaderMiddleware.HeaderName, "1");
        return request;
    }

    // GET /api/auth/me reads the record, so a session needs one
    private async Task<Guid> CreateRecordAsync()
    {
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        return await UserTestData.SignInAsync(app, _data.Request(UserTestData.NewSubject(), UserTestData.NewEmail()));
    }
}
