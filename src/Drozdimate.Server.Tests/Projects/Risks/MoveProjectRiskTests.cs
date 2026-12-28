using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>PUT /api/projects/{projectId}/risks/{riskId}/place</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class MoveProjectRiskTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("A", "C", "B,C,A")]
    [InlineData("C", null, "C,A,B")]
    [InlineData("C", "A", "A,C,B")]
    public async Task The_risk_moves_and_keeps_its_version(string moved, string? after, string expected)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await MoveAsync(scenario, moved, after));

        // Assert: a move does not count as an edit
        Assert.Equal((scenario[moved].Id, scenario[moved].ConcurrencyToken), (model.Id, model.Version));
        await scenario.AssertStoredAsync(model, [.. expected.Split(',').Select(text => RiskActions.Samples.Single(e => e.Text == text))]);
    }

    [Fact]
    public async Task The_same_place_changes_nothing()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var response = await MoveAsync(scenario, "B", "A");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_neighbor_that_is_gone_and_the_risk_itself_are_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var gone = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/place", new { afterRiskId = Guid.NewGuid() });
        var itself = await MoveAsync(scenario, "A", "A");

        // Assert
        await WorkItemScenario.AssertProblemAsync(gone, HttpStatusCode.Conflict, ProjectRiskErrorCodes.MoveTargetChanged);
        await WorkItemScenario.AssertProblemAsync(itself, HttpStatusCode.Conflict, ProjectRiskErrorCodes.MoveTargetChanged);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_risk_gets_404_and_an_incomplete_place_400()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/place", new { afterRiskId = (Guid?)null });
        var noNeighbor = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["C"].Id}/place", new { });

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.BadRequest), (unknown.StatusCode, noNeighbor.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> MoveAsync(RiskScenario scenario, string text, string? after)
        => scenario.SendAsync(HttpMethod.Put, $"/{scenario[text].Id}/place", new { afterRiskId = after is null ? (Guid?)null : scenario[after].Id });
}
