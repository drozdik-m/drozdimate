using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>PUT /api/projects/{projectId}/boundaries/{boundaryId}/type</c> (contracts/http-api.md of feature 010, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ChangeProjectBoundaryTypeTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_boundary_becomes_the_last_of_the_new_type()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(
            _data,
            [.. BoundaryScenario.Of(BoundaryType.Constraint, "K", "L"), new(BoundaryType.Assumption, "A", "Why A", "Brief"), new(BoundaryType.Assumption, "B")]);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await ChangeAsync(scenario, scenario["A"].Id, "constraint"));

        // Assert: a move does not count as an edit
        Assert.Equal(
            (ProjectBoundaryTypeModel.Constraint, 3, "Why A", scenario.Document("Brief").Id, scenario["A"].ConcurrencyToken),
            (model.Type, model.Position, model.Description, model.SourceDocumentId, model.Version));
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "K", "L", "A");
        await scenario.AssertTextsAsync(BoundaryType.Assumption, "B");
    }

    [Fact]
    public async Task An_empty_type_gets_its_first_boundary()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await ChangeAsync(scenario, scenario["C"].Id, "exclusion"));

        // Assert
        Assert.Equal(1, model.Position);
        await scenario.AssertTextsAsync(BoundaryType.Assumption);
        await scenario.AssertTextsAsync(BoundaryType.Exclusion, "C");
    }

    [Fact]
    public async Task The_same_type_changes_nothing()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await ChangeAsync(scenario, scenario["A"].Id, "constraint"));

        // Assert
        Assert.Equal(1, model.Position);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_type_gets_400_and_an_unknown_boundary_404()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);

        // Act
        var type = await ChangeAsync(scenario, scenario["A"].Id, "risk");
        var boundary = await ChangeAsync(scenario, Guid.NewGuid(), "exclusion");

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, type.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, boundary.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> ChangeAsync(BoundaryScenario scenario, Guid id, string type)
        => scenario.SendAsync(HttpMethod.Put, $"/{id}/type", new { type });
}
