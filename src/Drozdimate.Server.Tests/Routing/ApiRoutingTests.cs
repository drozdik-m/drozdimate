using System.Net;
using Drozdimate.Server.Authentication;

namespace Drozdimate.Server.Tests.Routing;

public class ApiRoutingTests(ITestOutputHelper testOutputHelper)
{
    [Theory]
    [InlineData("/api")]
    [InlineData("/api/does-not-exist")]
    [InlineData("/api/does/not/exist")]
    public async Task Unknown_api_route_returns_not_found_problem_details_to_a_user(string path)
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession([AppRoles.User]).Build();
        var client = app.CreateClient();

        // Act
        var response = await client.GetAsync(path, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Unknown_api_route_returns_forbidden_to_a_session_without_the_user_role()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession([]).Build();
        var client = app.CreateClient();

        // Act
        var response = await client.GetAsync("/api/does-not-exist", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Unknown_api_route_returns_unauthorized_to_an_anonymous_caller_without_redirecting()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var client = app.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        // Act
        var response = await client.GetAsync("/api/does-not-exist", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }
}
