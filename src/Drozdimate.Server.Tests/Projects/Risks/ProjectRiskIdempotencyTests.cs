using System.Net;
using Drozdimate.Business.Api.Idempotency;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Domain.Projects;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>Idempotency-Key</c> of the risks (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectRiskIdempotencyTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets every action that changes data.
    /// </summary>
    public static TheoryData<string> Changes => RiskActions.Changes;

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task A_repeat_gets_the_first_answer_and_changes_nothing(string action)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var (method, subPath, body) = RiskActions.Of(action, scenario);
        var key = Guid.NewGuid().ToString();
        var first = await scenario.SendAsync(method, subPath, body, key);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var before = await scenario.SnapshotAsync();

        // Act
        var second = await scenario.SendAsync(method, subPath, body, key);

        // Assert
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.Equal(await BodyAsync(first), await BodyAsync(second));
        Assert.Equal(before, await scenario.SnapshotAsync());
    }

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task Two_equal_requests_at_once_have_one_result(string action)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var (method, subPath, body) = RiskActions.Of(action, scenario);
        var key = Guid.NewGuid().ToString();

        // Act
        var responses = await Task.WhenAll(scenario.SendAsync(method, subPath, body, key), scenario.SendAsync(method, subPath, body, key));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        Assert.Equal(await BodyAsync(responses[0]), await BodyAsync(responses[1]));
    }

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task An_equal_request_stored_right_before_the_loading_has_the_same_result(string action)
    {
        // Arrange: the key is still unknown when this request looks it up, but the project it loads is already changed
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var (method, subPath, body) = RiskActions.Of(action, scenario);
        var key = Guid.NewGuid().ToString();
        HttpResponseMessage? first = null;
        await using var app = RaceInterceptor.AppWithRace(
            testOutputHelper,
            scenario.Me,
            async () => first = await scenario.SendAsync(method, subPath, body, key),
            RaceInterceptor.LoadMarker);

        // Act
        var second = await scenario.SendAsync(method, subPath, body, key, app);

        // Assert
        Assert.NotNull(first);
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.Equal(await BodyAsync(first), await BodyAsync(second));
    }

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task Without_a_valid_key_a_change_gets_400(string action)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var (method, subPath, body) = RiskActions.Of(action, scenario);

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
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var key = Guid.NewGuid().ToString();
        Assert.Equal(HttpStatusCode.OK, (await AddAsync(scenario, "New", key)).StatusCode);

        // Act: another body, and another operation
        var otherBody = await AddAsync(scenario, "Other", key);
        var otherOperation = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}", key: key);

        // Assert
        await WorkItemScenario.AssertProblemAsync(otherBody, HttpStatusCode.BadRequest, IdempotencyErrorCodes.KeyReused);
        await WorkItemScenario.AssertProblemAsync(otherOperation, HttpStatusCode.BadRequest, IdempotencyErrorCodes.KeyReused);
        await scenario.AssertTextsAsync("A", "B", "C", "New");
    }

    [Fact]
    public async Task A_refused_request_does_not_use_up_its_key()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var key = Guid.NewGuid().ToString();
        Assert.Equal(HttpStatusCode.BadRequest, (await AddAsync(scenario, " ", key)).StatusCode);

        // Act
        var response = await AddAsync(scenario, "New", key);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertTextsAsync("A", "B", "C", "New");
    }

    [Fact]
    public async Task Two_people_may_use_the_same_key()
    {
        // Arrange
        var other = await _data.CreateUserAsync();
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples, arrange: project => project.AddMember(other));
        await using var otherApp = _data.AppFor(other);
        var key = Guid.NewGuid().ToString();

        // Act
        var mine = await AddAsync(scenario, "Mine", key);
        var theirs = await AddAsync(scenario, "Theirs", key, otherApp);

        // Assert
        Assert.Equal("Mine", Assert.Single((await WorkItemScenario.ReadAsync<ProjectRisksModel>(mine)).Items).Text);
        Assert.Equal("Theirs", Assert.Single((await WorkItemScenario.ReadAsync<ProjectRisksModel>(theirs)).Items).Text);
        await scenario.AssertTextsAsync("A", "B", "C", "Mine", "Theirs");
    }

    [Fact]
    public async Task A_repeat_after_leaving_the_project_gets_404()
    {
        // Arrange: the other member keeps the project within reach of the clean-up
        var other = await _data.CreateUserAsync();
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples, arrange: project => project.AddMember(other));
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

    private static Task<HttpResponseMessage> AddAsync(RiskScenario scenario, string text, string key, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Post, string.Empty, new { texts = new[] { text } }, key, app);

    private static Task<string> BodyAsync(HttpResponseMessage response) => response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
}
