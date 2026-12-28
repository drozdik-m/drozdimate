using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>DELETE /api/projects/{projectId}/risks/{riskId}</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DeleteProjectRiskTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_gap_is_closed_and_the_answer_is_a_complete_copy()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("X"), new("Y"), RiskActions.Complete, new("Z")]);

        // Act
        var deleted = await DeleteAsync(scenario, "A");

        // Assert
        Assert.Equal([scenario["Y"].Id, scenario["X"].Id], deleted.PreviousRiskIds);
        Assert.Equal(
            ("A", "Why A", 120.25m, RiskResponseModel.Reduce, "How", scenario.WorkItem("Draw"), scenario.Boundary("Runs in Azure")),
            (deleted.Text, deleted.Description, deleted.ImpactMh, deleted.Response, deleted.ResponseNote, deleted.WorkItemId, deleted.BoundaryId));
        Assert.Equal((RiskLikelihoodModel.Possible, RiskImpactModel.Major), (deleted.Rating?.Likelihood, deleted.Rating?.Impact));
        await scenario.AssertTextsAsync("X", "Y", "Z");
    }

    [Fact]
    public async Task The_only_risk_can_be_deleted()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A"));

        // Act
        var deleted = await DeleteAsync(scenario, "A");

        // Assert
        Assert.Empty(deleted.PreviousRiskIds);
        await scenario.AssertTextsAsync();
    }

    [Fact]
    public async Task An_unknown_and_a_deleted_risk_get_404()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        await DeleteAsync(scenario, "A");

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Delete, $"/{Guid.NewGuid()}");
        var second = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}");

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.NotFound), (unknown.StatusCode, second.StatusCode));
        await scenario.AssertTextsAsync("B", "C");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task<DeletedProjectRiskModel> DeleteAsync(RiskScenario scenario, string text)
        => await WorkItemScenario.ReadAsync<DeletedProjectRiskModel>(await scenario.SendAsync(HttpMethod.Delete, $"/{scenario[text].Id}"));
}
