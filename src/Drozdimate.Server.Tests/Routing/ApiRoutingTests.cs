using System.Net;

namespace Drozdimate.Server.Tests.Routing;

public class ApiRoutingTests(ITestOutputHelper testOutputHelper)
{
    [Theory]
    [InlineData("/api")]
    [InlineData("/api/does-not-exist")]
    [InlineData("/api/does/not/exist")]
    public async Task Unknown_api_route_returns_not_found_problem_details(string path)
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var client = app.CreateClient();

        // Act
        var response = await client.GetAsync(path, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }
}
