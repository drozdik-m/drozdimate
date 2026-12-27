using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>GET /api/projects/{projectId}/boundaries</c> (contracts/http-api.md of feature 010, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectBoundariesTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task All_boundaries_come_type_by_type_with_all_values()
    {
        // Arrange: the types are stored in another order than they are shown
        await using var scenario = await BoundaryScenario.CreateAsync(
            _data,
            [
                new(BoundaryType.Exclusion, "No native app"),
                new(BoundaryType.Assumption, "Texts are ready", "First line\r\n\r\nThird line"),
                new(BoundaryType.Constraint, "Runs in Azure", Source: "Brief"),
                new(BoundaryType.Constraint, "Překlady 要件 🧪", "Why", "Glossary"),
            ]);

        // Act
        var model = await GetAsync(scenario);

        // Assert
        Assert.Equal(
            [
                (ProjectBoundaryTypeModel.Constraint, 1, "Runs in Azure", string.Empty, scenario.Document("Brief").Id),
                (ProjectBoundaryTypeModel.Constraint, 2, "Překlady 要件 🧪", "Why", scenario.Document("Glossary").Id),
                (ProjectBoundaryTypeModel.Assumption, 1, "Texts are ready", "First line\r\n\r\nThird line", (Guid?)null),
                (ProjectBoundaryTypeModel.Exclusion, 1, "No native app", string.Empty, (Guid?)null),
            ],
            model.Items.Select(e => (e.Type, e.Position, e.Text, e.Description, e.SourceDocumentId)));
        Assert.All(model.Items, e => Assert.Equal((scenario[e.Text].Id, scenario[e.Text].ConcurrencyToken), (e.Id, e.Version)));
    }

    [Fact]
    public async Task The_types_have_lower_case_names()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, [new(BoundaryType.Constraint, "A"), new(BoundaryType.Assumption, "B"), new(BoundaryType.Exclusion, "C")]);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        var json = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.All(["constraint", "assumption", "exclusion"], type => Assert.Contains($"\"type\":\"{type}\"", json, StringComparison.Ordinal));
    }

    [Fact]
    public async Task A_project_without_boundaries_has_an_empty_list()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, []);

        // Act and assert
        Assert.Empty((await GetAsync(scenario)).Items);
    }

    [Fact]
    public async Task A_full_project_is_listed_completely()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Fillers(ProjectBoundaryLimits.MaxBoundaries));

        // Act
        var model = await GetAsync(scenario);

        // Assert
        Assert.Equal(Enumerable.Range(1, ProjectBoundaryLimits.MaxBoundaries).Select(i => (i, $"Filler {i}")), model.Items.Select(e => (e.Position, e.Text)));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task<ProjectBoundariesModel> GetAsync(BoundaryScenario scenario)
        => await WorkItemScenario.ReadAsync<ProjectBoundariesModel>(await scenario.SendAsync(HttpMethod.Get, string.Empty));
}
