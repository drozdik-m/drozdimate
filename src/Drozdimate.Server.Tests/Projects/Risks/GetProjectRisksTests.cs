using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>GET /api/projects/{projectId}/risks</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectRisksTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task All_risks_come_in_their_order_with_all_values()
    {
        // Arrange
        TestRisk[] risks =
        [
            RiskActions.Complete with { Description = "First line\r\n\r\nThird line" },
            new("Překlady 要件 🧪", ImpactMh: 0),
            new("Only a note", ResponseNote: "Nobody decided yet", Boundary: "No native app"),
            new("Only a text"),
        ];
        await using var scenario = await RiskScenario.CreateAsync(_data, risks);

        // Act
        var model = await GetAsync(scenario);

        // Assert
        Assert.Equal(risks, model.Items.Select(scenario.ContentOf));
        Assert.Equal([1, 2, 3, 4], model.Items.Select(e => e.Position));
        Assert.All(model.Items, e => Assert.Equal((scenario[e.Text].Id, scenario[e.Text].ConcurrencyToken), (e.Id, e.Version)));
    }

    [Fact]
    public async Task The_choices_have_lower_case_names()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [RiskActions.Complete]);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        var json = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.All(["\"likelihood\":\"possible\"", "\"impact\":\"major\"", "\"response\":\"reduce\""], part => Assert.Contains(part, json, StringComparison.Ordinal));
    }

    [Fact]
    public async Task A_project_without_risks_has_an_empty_list()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, []);

        // Act and assert
        Assert.Empty((await GetAsync(scenario)).Items);
    }

    [Fact]
    public async Task A_full_project_is_listed_completely()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Fillers(ProjectRiskLimits.MaxRisks));

        // Act
        var model = await GetAsync(scenario);

        // Assert
        Assert.Equal(Enumerable.Range(1, ProjectRiskLimits.MaxRisks).Select(i => (i, $"Filler {i}")), model.Items.Select(e => (e.Position, e.Text)));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task<ProjectRisksModel> GetAsync(RiskScenario scenario)
        => await WorkItemScenario.ReadAsync<ProjectRisksModel>(await scenario.SendAsync(HttpMethod.Get, string.Empty));
}
