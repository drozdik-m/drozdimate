using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>PUT /api/projects/{projectId}/risks/{riskId}/text</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ChangeProjectRiskTextTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_text_is_replaced_and_everything_else_stays()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var changed = await ReadAsync(await ChangeAsync(scenario, scenario["A"], " Changed\ntext "));

        // Assert
        Assert.Equal((scenario["A"].Id, 1), (changed.Id, changed.Position));
        Assert.NotEqual(scenario["A"].ConcurrencyToken, changed.Version);
        await scenario.AssertStoredAsync(changed, RiskActions.Complete with { Text = "Changed text" }, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task The_longest_text_is_stored()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A"));
        var longest = new string('t', ProjectRiskLimits.TextMaxLength);

        // Act
        await ReadAsync(await ChangeAsync(scenario, scenario["A"], longest));

        // Assert
        await scenario.AssertTextsAsync(longest);
    }

    [Fact]
    public async Task A_text_edited_while_the_risk_moved_and_lost_its_links_is_stored()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        HttpResponseMessage[] others =
        [
            await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/place", new { afterRiskId = scenario["C"].Id }),
            await scenario.DeleteWorkItemAsync("Plan"),
            await scenario.DeleteBoundaryAsync("Runs in Azure"),
        ];
        Assert.All(others, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));

        // Act
        var changed = await ReadAsync(await ChangeAsync(scenario, scenario["A"], "Changed"));

        // Assert
        await scenario.AssertStoredAsync(changed, new TestRisk("B"), new TestRisk("C"), RiskActions.Complete with { Text = "Changed", WorkItem = null, Boundary = null });
    }

    [Theory]
    [InlineData(" ", ProjectRiskErrorCodes.TextEmpty)]
    [InlineData(null, ProjectRiskErrorCodes.TextTooLong)]
    public async Task An_invalid_text_is_refused_under_its_field(string? text, string code)
    {
        // Arrange: null stands for a text that is one character too long
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var response = await ChangeAsync(scenario, scenario["A"], text ?? new string('t', ProjectRiskLimits.TextMaxLength + 1));

        // Assert
        await scenario.AssertRefusedAsync(response, code, "text");
    }

    [Fact]
    public async Task An_old_version_is_refused_and_the_newer_text_stays()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A"));
        await ReadAsync(await ChangeAsync(scenario, scenario["A"], "First"));

        // Act
        var response = await ChangeAsync(scenario, scenario["A"], "Second");

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectRiskErrorCodes.RiskChanged);
        await scenario.AssertTextsAsync("First");
    }

    [Fact]
    public async Task An_unknown_risk_gets_404_and_an_empty_version_400()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/text", new { text = "Changed", version = Guid.NewGuid() });
        var noVersion = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/text", new { text = "Changed", version = Guid.Empty });

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.BadRequest), (unknown.StatusCode, noVersion.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> ChangeAsync(RiskScenario scenario, ProjectRisk risk, string text)
        => scenario.SendAsync(HttpMethod.Put, $"/{risk.Id}/text", new { text, version = risk.ConcurrencyToken });

    private static Task<ProjectRiskModel> ReadAsync(HttpResponseMessage response) => WorkItemScenario.ReadAsync<ProjectRiskModel>(response);
}
