using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>POST /api/projects/{projectId}/risks</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AddProjectRisksTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Several_texts_go_after_the_last_one_in_their_order()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [RiskActions.Complete]);

        // Act
        var added = await ReadAsync(await AddAsync(scenario, "B", "C"));

        // Assert: only the new ones are in the answer
        Assert.Equal([(2, new TestRisk("B")), (3, new TestRisk("C"))], added.Items.Select(e => (e.Position, scenario.ContentOf(e))));
        await scenario.AssertStoredAsync(added.Items[0], RiskActions.Complete, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task The_first_risk_of_a_project_is_stored()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, []);

        // Act
        var added = await ReadAsync(await AddAsync(scenario, "Y may happen"));

        // Assert
        Assert.Equal(1, Assert.Single(added.Items).Position);
        await scenario.AssertTextsAsync("Y may happen");
    }

    [Fact]
    public async Task Line_breaks_become_spaces_and_the_ends_are_trimmed()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, []);

        // Act
        await ReadAsync(await AddAsync(scenario, "  Y may\r\nhappen\n"));

        // Assert
        await scenario.AssertTextsAsync("Y may happen");
    }

    [Fact]
    public async Task The_same_text_twice_and_the_longest_text_are_stored()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, []);
        var longest = new string('t', ProjectRiskLimits.TextMaxLength);

        // Act
        await ReadAsync(await AddAsync(scenario, longest, "Same", "Same"));

        // Assert
        await scenario.AssertTextsAsync(longest, "Same", "Same");
    }

    [Fact]
    public async Task Two_simultaneous_adds_are_both_stored_without_a_gap()
    {
        // Arrange: the other one is stored between loading and saving this one
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A"));
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => AddAsync(scenario, "B"));

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, string.Empty, new { texts = new[] { "C" } }, app: app);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertTextsAsync("A", "B", "C");
    }

    [Fact]
    public async Task The_last_risk_up_to_the_limit_is_stored_and_one_more_is_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Fillers(ProjectRiskLimits.MaxRisks - 1));

        // Act: two do not fit, so neither is stored
        var two = await AddAsync(scenario, "Last", "One too many");
        var last = await AddAsync(scenario, "Last");
        var one = await AddAsync(scenario, "One too many");

        // Assert
        await WorkItemScenario.AssertProblemAsync(two, HttpStatusCode.BadRequest, ProjectRiskErrorCodes.LimitReached);
        Assert.Equal(HttpStatusCode.OK, last.StatusCode);
        await WorkItemScenario.AssertProblemAsync(one, HttpStatusCode.BadRequest, ProjectRiskErrorCodes.LimitReached);
        var stored = (await scenario.ReadStoredAsync()).Risks.ToList();
        Assert.Equal((ProjectRiskLimits.MaxRisks, "Last"), (stored.Count, stored[^1].Text.Value));
    }

    [Theory]
    [InlineData("", ProjectRiskErrorCodes.TextEmpty)]
    [InlineData(" \r\n ", ProjectRiskErrorCodes.TextEmpty)]
    [InlineData(null, ProjectRiskErrorCodes.TextTooLong)]
    public async Task One_invalid_text_among_valid_ones_stores_nothing(string? text, string code)
    {
        // Arrange: null stands for a text that is one character too long
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A"));

        // Act
        var response = await AddAsync(scenario, "B", text ?? new string('t', ProjectRiskLimits.TextMaxLength + 1), "C");

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, code);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task No_text_and_too_many_texts_are_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, []);

        // Act
        HttpResponseMessage[] responses =
        [
            await AddAsync(scenario),
            await AddAsync(scenario, [.. Enumerable.Repeat("Text", ProjectRiskLimits.MaxRisks + 1)]),
            await scenario.SendAsync(HttpMethod.Post, string.Empty, new { texts = (string[]?)null }),
            await scenario.SendAsync(HttpMethod.Post, string.Empty, new { texts = new string?[] { null } }),
        ];

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.BadRequest, e.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> AddAsync(RiskScenario scenario, params string[] texts) => scenario.SendAsync(HttpMethod.Post, string.Empty, new { texts });

    private static Task<ProjectRisksModel> ReadAsync(HttpResponseMessage response) => WorkItemScenario.ReadAsync<ProjectRisksModel>(response);
}
