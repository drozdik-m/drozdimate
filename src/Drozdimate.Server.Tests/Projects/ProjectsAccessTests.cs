using System.Net;
using System.Net.Http.Json;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// Who may call the project endpoints: nobody without a session, nobody without the <c>user</c> role.
/// </summary>
/// <remarks>
/// Like <c>AccessRulesTests</c>, this asserts exact status codes: <c>EndpointSmokeTester</c> accepts any 2xx,
/// which would let a rule that wrongly answers 200 pass.
/// </remarks>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectsAccessTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets every project action, with a well-formed id where the route takes one.
    /// </summary>
    public static TheoryData<string, string> Actions => new()
    {
        { "GET", "/api/projects" },
        { "POST", "/api/projects" },
        { "GET", $"/api/projects/{Guid.NewGuid()}" },
        { "PUT", $"/api/projects/{Guid.NewGuid()}/name" },
        { "DELETE", $"/api/projects/{Guid.NewGuid()}" },
        { "PUT", $"/api/projects/{Guid.NewGuid()}/estimation-settings" },
        { "PUT", $"/api/projects/{Guid.NewGuid()}/warranty" },
        { "GET", $"/api/projects/{Guid.NewGuid()}/export?documents=true" },
    };

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task Without_a_session_answers_401(string method, string path)
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();

        // Act
        var response = await SendAsync(app, method, path);

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task Without_the_user_role_answers_403(string method, string path)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession([], me).Build();

        // Act
        var response = await SendAsync(app, method, path);

        // Assert
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> SendAsync(MartinDrozdik.DDD.Testing.TestedApp<Program> app, string method, string path)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), path)
        {
            Content = method == "GET" ? null : JsonContent.Create(new { name = "Garden", correlation = 0.2, spreadDivisor = 6, rangeConfidence = 80, version = Guid.NewGuid() }),
        };
        return ProjectTestData.ClientOf(app).SendAsync(request, TestContext.Current.CancellationToken);
    }
}
