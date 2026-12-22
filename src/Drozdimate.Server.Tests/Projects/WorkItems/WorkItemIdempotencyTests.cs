using System.Net;
using Drozdimate.Business.Api.Idempotency;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>Idempotency-Key</c> (contracts/http-api.md of feature 005, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class WorkItemIdempotencyTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets every action that changes data.
    /// </summary>
    public static TheoryData<string> Changes => WorkItemActions.Changes;

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task A_repeat_gets_the_first_answer_and_changes_nothing(string action)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemActions.Items);
        var (method, subPath, body) = WorkItemActions.Of(action, scenario);
        var key = Guid.NewGuid().ToString();
        var first = await scenario.SendAsync(method, subPath, body, key);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var before = await SnapshotAsync(scenario);

        // Act
        var second = await scenario.SendAsync(method, subPath, body, key);

        // Assert
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.Equal(await BodyAsync(first), await BodyAsync(second));
        Assert.Equal(before, await SnapshotAsync(scenario));
    }

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task Two_equal_requests_at_once_have_one_result(string action)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemActions.Items);
        var (method, subPath, body) = WorkItemActions.Of(action, scenario);
        var key = Guid.NewGuid().ToString();

        // Act
        var responses = await Task.WhenAll(scenario.SendAsync(method, subPath, body, key), scenario.SendAsync(method, subPath, body, key));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        Assert.Equal(await BodyAsync(responses[0]), await BodyAsync(responses[1]));
    }

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task Without_a_valid_key_a_change_gets_400(string action)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemActions.Items);
        var (method, subPath, body) = WorkItemActions.Of(action, scenario);

        // Act
        var missing = await scenario.SendAsync(method, subPath, body, key: string.Empty);
        var malformed = await scenario.SendAsync(method, subPath, body, key: "not-a-uuid");

        // Assert
        await WorkItemScenario.AssertProblemAsync(missing, HttpStatusCode.BadRequest, IdempotencyErrorCodes.KeyRequired);
        await WorkItemScenario.AssertProblemAsync(malformed, HttpStatusCode.BadRequest, IdempotencyErrorCodes.KeyRequired);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_key_of_another_request_gets_400()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemActions.Items);
        var key = Guid.NewGuid().ToString();
        Assert.Equal(HttpStatusCode.OK, (await AddAsync(scenario, "New", key)).StatusCode);

        // Act: another body, and another operation
        var otherBody = await AddAsync(scenario, "Other", key);
        var otherOperation = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}", key: key);

        // Assert
        await WorkItemScenario.AssertProblemAsync(otherBody, HttpStatusCode.BadRequest, IdempotencyErrorCodes.KeyReused);
        await WorkItemScenario.AssertProblemAsync(otherOperation, HttpStatusCode.BadRequest, IdempotencyErrorCodes.KeyReused);
        await scenario.AssertDesignAsync("A", " A1", "B", "New");
    }

    [Fact]
    public async Task A_refused_request_does_not_use_up_its_key()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemActions.Items);
        var key = Guid.NewGuid().ToString();
        Assert.Equal(HttpStatusCode.BadRequest, (await AddAsync(scenario, " ", key)).StatusCode);

        // Act
        var response = await AddAsync(scenario, "New", key);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertDesignAsync("A", " A1", "B", "New");
    }

    [Fact]
    public async Task Two_people_may_use_the_same_key()
    {
        // Arrange
        var other = await _data.CreateUserAsync();
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemActions.Items, arrange: project => project.AddMember(other));
        await using var otherApp = _data.AppFor(other);
        var key = Guid.NewGuid().ToString();

        // Act
        var mine = await AddAsync(scenario, "Mine", key);
        var theirs = await AddAsync(scenario, "Theirs", key, otherApp);

        // Assert
        Assert.Equal("Mine", (await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(mine)).Name);
        Assert.Equal("Theirs", (await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(theirs)).Name);
        await scenario.AssertDesignAsync("A", " A1", "B", "Mine", "Theirs");
    }

    [Fact]
    public async Task A_repeat_after_leaving_the_project_gets_404()
    {
        // Arrange: the other member keeps the project within reach of the clean-up
        var other = await _data.CreateUserAsync();
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemActions.Items, arrange: project => project.AddMember(other));
        var key = Guid.NewGuid().ToString();
        Assert.Equal(HttpStatusCode.OK, (await AddAsync(scenario, "New", key)).StatusCode);
        await scenario.App.GetScopedService<AppDomainContext>().Set<ProjectMember>()
            .Where(e => EF.Property<Guid>(e, "ProjectId") == scenario.Project.Id && e.UserId == scenario.Me)
            .ExecuteDeleteAsync(TestContext.Current.CancellationToken);

        // Act
        var response = await AddAsync(scenario, "New", key);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> AddAsync(WorkItemScenario scenario, string name, string key, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Post, string.Empty, new AddWorkItemRequest { AreaId = scenario.Design, ParentWorkItemId = null, Name = name }, key, app);

    private static Task<string> BodyAsync(HttpResponseMessage response) => response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);

    private static async Task<string> SnapshotAsync(WorkItemScenario scenario)
    {
        var breakdown = await scenario.ReadStoredAsync();
        var items = breakdown.Items.OrderBy(e => e.Id).Select(e => $"{e.Id} {e.AreaId} {e.ParentWorkItemId} {e.Position} {e.ConcurrencyToken}");
        return string.Join('\n', items.Prepend(breakdown.ConcurrencyToken.ToString()));
    }
}
