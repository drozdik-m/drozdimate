using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>PUT /api/projects/{projectId}/risks/{riskId}/rating</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RateProjectRiskTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("rare", "minor")]
    [InlineData("unlikely", "moderate")]
    [InlineData("possible", "major")]
    [InlineData("likely", "severe")]
    public async Task Every_likelihood_and_impact_is_stored(string likelihood, string impact)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var rated = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await scenario.PutAsync("B", "rating", "rating", new { likelihood, impact }));

        // Assert
        Assert.NotEqual(scenario["B"].ConcurrencyToken, rated.Version);
        await scenario.AssertStoredAsync(rated, RiskActions.Complete, new TestRisk("B", Rating: Rating(likelihood, impact)), new TestRisk("C"));
    }

    [Fact]
    public async Task A_rating_is_replaced_and_the_known_impact_stays()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var rated = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await scenario.PutAsync("A", "rating", "rating", new { likelihood = "rare", impact = "severe" }));

        // Assert
        await scenario.AssertStoredAsync(rated, RiskActions.Complete with { Rating = Rating("rare", "severe") }, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task A_rating_is_removed_and_everything_else_stays()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var rated = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await scenario.PutAsync("A", "rating", "rating", null));

        // Assert
        Assert.Null(rated.Rating);
        await scenario.AssertStoredAsync(rated, RiskActions.Complete with { Rating = null }, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task Half_a_rating_and_unknown_names_are_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        HttpResponseMessage[] responses =
        [
            await scenario.PutAsync("A", "rating", "rating", new { likelihood = "rare" }),
            await scenario.PutAsync("A", "rating", "rating", new { impact = "minor" }),
            await scenario.PutAsync("A", "rating", "rating", new { likelihood = "rare", impact = (string?)null }),
            await scenario.PutAsync("A", "rating", "rating", new { likelihood = "certain", impact = "minor" }),
            await scenario.PutAsync("A", "rating", "rating", new { likelihood = "rare", impact = "huge" }),
            await scenario.PutAsync("A", "rating", "rating", new { likelihood = "rare", impact = 9 }),
        ];

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.BadRequest, e.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_old_version_an_unknown_risk_and_a_missing_value_are_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act & Assert
        await scenario.AssertGuardedAsync("rating", "rating", new { likelihood = "rare", impact = "minor" });
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static RiskRating Rating(string likelihood, string impact)
        => RiskRating.Create(RiskLikelihood.GetAll().Single(e => e.Name.Key == likelihood), RiskImpact.GetAll().Single(e => e.Name.Key == impact));
}
