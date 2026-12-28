using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>PUT /api/projects/{projectId}/risks/{riskId}/response</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RespondToProjectRiskTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("avoid")]
    [InlineData("reduce")]
    [InlineData("transfer")]
    [InlineData("accept")]
    [InlineData(null)]
    public async Task Every_response_is_stored_or_removed_and_the_note_stays(string? response)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var changed = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await scenario.PutAsync("A", "response", "response", response));

        // Assert
        Assert.NotEqual(scenario["A"].ConcurrencyToken, changed.Version);
        var expected = RiskResponse.GetAll().SingleOrDefault(e => e.Name.Key == response);
        await scenario.AssertStoredAsync(changed, RiskActions.Complete with { Response = expected }, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task An_unknown_name_is_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var (name, number) = (await scenario.PutAsync("A", "response", "response", "ignore"), await scenario.PutAsync("A", "response", "response", 9));

        // Assert
        Assert.Equal((HttpStatusCode.BadRequest, HttpStatusCode.BadRequest), (name.StatusCode, number.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_old_version_an_unknown_risk_and_a_missing_value_are_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act & Assert
        await scenario.AssertGuardedAsync("response", "response", "accept");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
