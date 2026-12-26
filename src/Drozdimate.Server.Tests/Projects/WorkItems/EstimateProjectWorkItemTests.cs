using System.Net;
using System.Text.Json.Nodes;
using Drozdimate.Business.Api.Projects.Estimation;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>PUT /api/projects/{projectId}/work-items/{itemId}/estimate</c> (contracts/http-api.md of feature 008, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class EstimateProjectWorkItemTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets valid numbers: optimistic, most likely, pessimistic.
    /// </summary>
    public static TheoryData<decimal, decimal, decimal> Allowed => new()
    {
        { 1, 2, 6 },
        { 0, 0, 0 },
        { 5, 5, 5 },
        { 1, 1, 6 },
        { 1, 6, 6 },
        { 0.25m, 2.75m, 1_000 },
        { 1_000, 1_000, 1_000 },
    };

    /// <summary>
    /// Gets numbers that break a rule, and the code of the rule.
    /// </summary>
    public static TheoryData<decimal, decimal, decimal, string> Refused => new()
    {
        { -0.01m, 2, 6, WorkItemErrorCodes.EffortOutOfRange },
        { -2, -1.5m, -1, WorkItemErrorCodes.EffortOutOfRange },
        { 1, 2, 1_000.01m, WorkItemErrorCodes.EffortOutOfRange },
        { 1, 1_001, 6, WorkItemErrorCodes.EffortOutOfRange },
        { 0.125m, 2, 6, WorkItemErrorCodes.EffortTooPrecise },
        { 1, 2, 6.001m, WorkItemErrorCodes.EffortTooPrecise },
        { 1, 2.555m, 6, WorkItemErrorCodes.EffortTooPrecise },
        { 8, 6, 5, WorkItemErrorCodes.PessimisticBelowOptimistic },
        { 5, 3, 8, WorkItemErrorCodes.MostLikelyOutsideRange },
        { 5, 8.01m, 8, WorkItemErrorCodes.MostLikelyOutsideRange },
    };

    [Theory]
    [MemberData(nameof(Allowed))]
    public async Task The_estimate_is_stored_with_a_new_version_of_its_own(decimal optimistic, decimal mostLikely, decimal pessimistic)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B"]);
        var item = scenario["A"];

        // Act
        var response = await SendAsync(scenario, item.Id, (optimistic, mostLikely, pessimistic), item.EstimateConcurrencyToken);

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(response);
        Assert.Equal((item.Id, item.ConcurrencyToken), (model.Id, model.Version));
        Assert.Equal((optimistic, mostLikely, pessimistic), (model.Estimate?.Optimistic, model.Estimate?.MostLikely, model.Estimate?.Pessimistic));
        Assert.NotEqual(item.EstimateConcurrencyToken, model.EstimateVersion);

        var stored = (await scenario.ReadStoredAsync()).Items.ToDictionary(e => e.Name.Value);
        Assert.Equal(ProjectTestData.Estimate(optimistic, mostLikely, pessimistic), stored["A"].Estimate);
        Assert.Equal((item.ConcurrencyToken, model.EstimateVersion), (stored["A"].ConcurrencyToken, stored["A"].EstimateConcurrencyToken));
        Assert.Null(stored["B"].Estimate);
    }

    [Fact]
    public async Task An_estimate_is_replaced_and_then_removed()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"], arrange: project => ProjectTestData.EstimateItem(project, "A", 1, 2, 6));
        var item = scenario["A"];

        // Act
        var replaced = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await SendAsync(scenario, item.Id, (2, 4, 8), item.EstimateConcurrencyToken));
        var removed = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await SendAsync(scenario, item.Id, null, replaced.EstimateVersion));

        // Assert
        Assert.Equal(4, replaced.Estimate?.MostLikely);
        Assert.Null(removed.Estimate);
        Assert.NotEqual(replaced.EstimateVersion, removed.EstimateVersion);
        Assert.Null(await ReadEstimateAsync(scenario, "A"));
    }

    [Fact]
    public async Task The_same_numbers_again_are_stored_with_a_new_version()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"], arrange: project => ProjectTestData.EstimateItem(project, "A", 1, 2, 6));
        var item = scenario["A"];

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await SendAsync(scenario, item.Id, (1, 2, 6), item.EstimateConcurrencyToken));

        // Assert
        Assert.NotEqual(item.EstimateConcurrencyToken, model.EstimateVersion);
        Assert.Equal(ProjectTestData.Estimate(1, 2, 6), await ReadEstimateAsync(scenario, "A"));
    }

    [Fact]
    public async Task A_leaf_on_the_deepest_level_can_be_estimated()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemScenario.Chain(WorkItemLimits.MaxLevels));
        var deepest = $"L{WorkItemLimits.MaxLevels}";

        // Act
        var response = await SendAsync(scenario, scenario[deepest].Id, (1, 2, 6), scenario[deepest].EstimateConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(ProjectTestData.Estimate(1, 2, 6), await ReadEstimateAsync(scenario, deepest));
    }

    [Fact]
    public async Task An_item_that_lost_its_children_can_be_estimated_again()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"]);
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A1"].Id}")).StatusCode);

        // Act
        var response = await SendAsync(scenario, scenario["A"].Id, (1, 2, 6), scenario["A"].EstimateConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(ProjectTestData.Estimate(1, 2, 6), await ReadEstimateAsync(scenario, "A"));
    }

    [Fact]
    public async Task Simultaneous_estimates_of_different_items_are_both_stored()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B"]);
        var (a, b) = (scenario["A"], scenario["B"]);

        // Act
        var responses = await Task.WhenAll(
            SendAsync(scenario, a.Id, (1, 2, 6), a.EstimateConcurrencyToken),
            SendAsync(scenario, b.Id, (2, 3, 5), b.EstimateConcurrencyToken));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        Assert.Equal(ProjectTestData.Estimate(1, 2, 6), await ReadEstimateAsync(scenario, "A"));
        Assert.Equal(ProjectTestData.Estimate(2, 3, 5), await ReadEstimateAsync(scenario, "B"));
    }

    [Fact]
    public async Task A_rename_of_the_same_item_at_the_same_moment_is_stored_too()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var item = scenario["A"];

        // Act
        var responses = await Task.WhenAll(
            SendAsync(scenario, item.Id, (1, 2, 6), item.EstimateConcurrencyToken),
            scenario.SendAsync(HttpMethod.Put, $"/{item.Id}/name", new RenameWorkItemRequest { Name = "Renamed", Version = item.ConcurrencyToken }));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        Assert.Equal(ProjectTestData.Estimate(1, 2, 6), await ReadEstimateAsync(scenario, "Renamed"));
    }

    [Theory]
    [MemberData(nameof(Refused))]
    public async Task Numbers_that_break_a_rule_get_400_and_nothing_is_stored(decimal optimistic, decimal mostLikely, decimal pessimistic, string code)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var response = await SendAsync(scenario, scenario["A"].Id, (optimistic, mostLikely, pessimistic), scenario["A"].EstimateConcurrencyToken);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, code);
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [InlineData("optimistic")]
    [InlineData("mostLikely")]
    [InlineData("pessimistic")]
    public async Task An_estimate_without_one_of_its_numbers_gets_400(string missing)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var numbers = new JsonObject { ["optimistic"] = 1, ["mostLikely"] = 2, ["pessimistic"] = 6 };
        numbers.Remove(missing);

        // Act
        var absent = await SendJsonAsync(scenario, new JsonObject { ["estimate"] = numbers.DeepClone(), ["version"] = scenario["A"].EstimateConcurrencyToken });
        numbers[missing] = null;
        var empty = await SendJsonAsync(scenario, new JsonObject { ["estimate"] = numbers, ["version"] = scenario["A"].EstimateConcurrencyToken });

        // Assert
        Assert.Equal((HttpStatusCode.BadRequest, HttpStatusCode.BadRequest), (absent.StatusCode, empty.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_request_without_the_estimate_property_gets_400_instead_of_removing_the_estimate()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"], arrange: project => ProjectTestData.EstimateItem(project, "A", 1, 2, 6));

        // Act
        var response = await SendJsonAsync(scenario, new JsonObject { ["version"] = scenario["A"].EstimateConcurrencyToken });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task The_estimate_of_a_branch_can_be_neither_changed_nor_removed(bool remove)
    {
        // Arrange: a kept estimate, from the time before the item had a child
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"], arrange: project =>
        {
            ProjectTestData.EstimateItem(project, "A", 1, 2, 6);
            project.AddWorkItem(project.Areas.First().Id, project.WorkBreakdown?.Items.Single().Id, WorkItemName.CreateOrThrow("A1"));
        });
        var item = scenario["A"];

        // Act
        var response = await SendAsync(scenario, item.Id, remove ? null : (2, 4, 8), item.EstimateConcurrencyToken);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.ItemIsBranch);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_outdated_version_gets_409_and_the_other_estimate_stays()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var item = scenario["A"];
        await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await SendAsync(scenario, item.Id, (1, 2, 6), item.EstimateConcurrencyToken));

        // Act
        var response = await SendAsync(scenario, item.Id, (2, 4, 8), item.EstimateConcurrencyToken);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, WorkItemErrorCodes.EstimateChanged);
        Assert.Equal(ProjectTestData.Estimate(1, 2, 6), await ReadEstimateAsync(scenario, "A"));
    }

    [Fact]
    public async Task An_unknown_item_gets_404()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var response = await SendAsync(scenario, Guid.NewGuid(), (1, 2, 6), Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_key_with_other_numbers_gets_400()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var item = scenario["A"];
        var key = Guid.NewGuid().ToString();
        await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await SendAsync(scenario, item.Id, (1, 2, 6), item.EstimateConcurrencyToken, key));

        // Act
        var response = await SendAsync(scenario, item.Id, (2, 4, 8), item.EstimateConcurrencyToken, key);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ProjectTestData.Estimate(1, 2, 6), await ReadEstimateAsync(scenario, "A"));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> SendAsync(WorkItemScenario scenario, Guid itemId, (decimal Optimistic, decimal MostLikely, decimal Pessimistic)? numbers, Guid version, string? key = null)
    {
        var estimate = numbers is var (optimistic, mostLikely, pessimistic)
            ? new ThreePointEstimateModel { Optimistic = optimistic, MostLikely = mostLikely, Pessimistic = pessimistic }
            : null;
        return scenario.SendAsync(HttpMethod.Put, $"/{itemId}/estimate", new EstimateWorkItemRequest { Estimate = estimate, Version = version }, key);
    }

    private static Task<HttpResponseMessage> SendJsonAsync(WorkItemScenario scenario, JsonObject body)
        => scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/estimate", body);

    private static async Task<ThreePointEstimate?> ReadEstimateAsync(WorkItemScenario scenario, string name)
        => (await scenario.ReadStoredAsync()).Items.Single(e => e.Name.Value == name).Estimate;
}
