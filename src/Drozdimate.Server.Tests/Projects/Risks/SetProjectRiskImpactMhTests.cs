using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>PUT /api/projects/{projectId}/risks/{riskId}/impact-mh</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class SetProjectRiskImpactMhTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets numbers that are stored exactly, and <see langword="null"/> for a risk whose number is removed.
    /// </summary>
    public static TheoryData<decimal?> Impacts => new() { 0m, 10_000m, 8.25m, (decimal?)null };

    [Theory]
    [MemberData(nameof(Impacts))]
    public async Task The_number_is_set_replaced_or_removed(decimal? impactMh)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var changed = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await scenario.PutAsync("A", "impact-mh", "impactMh", impactMh));

        // Assert
        Assert.Equal(impactMh, changed.ImpactMh);
        Assert.NotEqual(scenario["A"].ConcurrencyToken, changed.Version);
        await scenario.AssertStoredAsync(changed, RiskActions.Complete with { ImpactMh = impactMh }, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task A_risk_without_a_rating_can_have_a_number()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var changed = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await scenario.PutAsync("B", "impact-mh", "impactMh", 120));

        // Assert
        await scenario.AssertStoredAsync(changed, RiskActions.Complete, new TestRisk("B", ImpactMh: 120), new TestRisk("C"));
    }

    [Theory]
    [InlineData(-0.01, ProjectRiskErrorCodes.ImpactMhOutOfRange)]
    [InlineData(10_000.01, ProjectRiskErrorCodes.ImpactMhOutOfRange)]
    [InlineData(1.234, ProjectRiskErrorCodes.ImpactMhTooPrecise)]
    public async Task A_number_that_is_not_allowed_is_refused_under_its_field(double impactMh, string code)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var response = await scenario.PutAsync("A", "impact-mh", "impactMh", impactMh);

        // Assert
        await scenario.AssertRefusedAsync(response, code, "impactMh");
    }

    [Fact]
    public async Task An_old_version_an_unknown_risk_and_a_missing_value_are_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act & Assert
        await scenario.AssertGuardedAsync("impact-mh", "impactMh", 8);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
