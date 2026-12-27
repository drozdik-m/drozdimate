using System.Net;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// Who may use the actions on documents (contracts/http-api.md of feature 009, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectDocumentsAccessTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets every action.
    /// </summary>
    public static TheoryData<string> Actions => [.. DocumentActions.Reads.Select(e => e.Data), .. DocumentActions.Changes.Select(e => e.Data)];

    /// <summary>
    /// Gets every action that changes data.
    /// </summary>
    public static TheoryData<string> Changes => DocumentActions.Changes;

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task Without_a_session_answers_401(string action)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, DocumentActions.Documents);
        await using var app = new ServerAppBuilder(testOutputHelper).Build();

        // Act
        var response = await SendAsync(scenario, action, app);

        // Assert
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task Without_the_user_role_answers_403(string action)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, DocumentActions.Documents);
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession([], scenario.Me).Build();

        // Act
        var response = await SendAsync(scenario, action, app);

        // Assert
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task An_outsider_gets_404(string action)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, DocumentActions.Documents);
        await using var app = _data.AppFor(await _data.CreateUserAsync());

        // Act
        var response = await SendAsync(scenario, action, app);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task A_change_without_the_csrf_header_gets_400(string action)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, DocumentActions.Documents);

        // Act
        var response = await SendAsync(scenario, action, csrf: false);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, "CsrfHeaderMissing");
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [MemberData(nameof(Actions))]
    public async Task A_member_gets_200(string action)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, DocumentActions.Documents);

        // Act
        var response = await SendAsync(scenario, action);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> SendAsync(DocumentScenario scenario, string action, TestedApp<Program>? app = null, bool csrf = true)
    {
        var (method, subPath, body) = DocumentActions.Of(action, scenario);
        return scenario.SendAsync(method, subPath, body, app: app, csrf: csrf);
    }
}
