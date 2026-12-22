using System.Net;
using System.Net.Http.Json;

namespace Drozdimate.Server.Tests.Projects.Areas;

/// <summary>
/// Who may call the area endpoints: nobody without a session, nobody without the <c>user</c> role.
/// </summary>
/// <remarks>
/// Like <see cref="ProjectsAccessTests"/>, this asserts exact status codes, which <c>EndpointSmokeTester</c> would not.
/// </remarks>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectAreasAccessTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets every area action, with well-formed ids where the route takes them.
    /// </summary>
    public static TheoryData<string, string> Actions => new()
    {
        { "GET", $"/api/projects/{Guid.NewGuid()}/areas" },
        { "POST", $"/api/projects/{Guid.NewGuid()}/areas/setup" },
        { "POST", $"/api/projects/{Guid.NewGuid()}/areas" },
        { "PUT", $"/api/projects/{Guid.NewGuid()}/areas/{Guid.NewGuid()}" },
        { "DELETE", $"/api/projects/{Guid.NewGuid()}/areas/{Guid.NewGuid()}?version={Guid.NewGuid()}" },
        { "PUT", $"/api/projects/{Guid.NewGuid()}/areas/{Guid.NewGuid()}/position" },
    };

    /// <summary>
    /// Gets every area action that changes data, as a path below <c>/api/projects/{projectId}/areas</c>.
    /// <c>{area}</c> stands for the id of the project's only area and <c>{version}</c> for that area's version.
    /// </summary>
    public static TheoryData<string, string> ChangingActions => new()
    {
        { "POST", "/setup" },
        { "POST", string.Empty },
        { "PUT", "/{area}" },
        { "DELETE", "/{area}?version={version}" },
        { "PUT", "/{area}/position" },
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

    [Theory]
    [MemberData(nameof(ChangingActions))]
    public async Task A_member_without_the_csrf_header_gets_400_and_nothing_changes(string method, string subPath)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = subPath.Contains("{area}", StringComparison.Ordinal)
            ? await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100))
            : await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var area = project.Areas.FirstOrDefault();
        var path = $"/api/projects/{project.Id}/areas" + subPath
            .Replace("{area}", area?.Id.ToString(), StringComparison.Ordinal)
            .Replace("{version}", area?.ConcurrencyToken.ToString(), StringComparison.Ordinal);

        // Act
        var response = await SendAsync(app, method, path, csrf: false, version: project.AreasConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("CsrfHeaderMissing", (await ProjectTestData.ReadProblemAsync(response)).Code);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.NotNull(stored);
        Assert.Equal(project.AreasConcurrencyToken, stored.AreasConcurrencyToken);
        Assert.Equal(project.Areas.Select(e => (e.Id, e.ConcurrencyToken)), stored.Areas.Select(e => (e.Id, e.ConcurrencyToken)));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    // One body that every action accepts, so only the session or the header decides the answer
    private static Task<HttpResponseMessage> SendAsync(MartinDrozdik.DDD.Testing.TestedApp<Program> app, string method, string path, bool csrf = true, Guid? version = null)
    {
        var area = new { name = "Analysis", description = string.Empty, targetWorkloadShare = 100 };
        var request = new HttpRequestMessage(new HttpMethod(method), path)
        {
            Content = method is "GET" or "DELETE" ? null : JsonContent.Create(new { area.name, area.description, area.targetWorkloadShare, position = 1, version = version ?? Guid.NewGuid(), areas = new[] { area } }),
        };
        return ProjectTestData.ClientOf(app, csrf).SendAsync(request, TestContext.Current.CancellationToken);
    }
}
