using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Server.Tests.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>DELETE /api/projects/{projectId}/boundaries/{boundaryId}</c> (contracts/http-api.md of feature 010, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DeleteProjectBoundaryTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_gap_is_closed_and_the_answer_is_a_complete_copy()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(
            _data,
            [
                new(BoundaryType.Assumption, "A"),
                new(BoundaryType.Assumption, "B"),
                new(BoundaryType.Assumption, "C", "Why C", "Brief"),
                new(BoundaryType.Assumption, "D"),
                new(BoundaryType.Exclusion, "X"),
            ]);

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedProjectBoundaryModel>(await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["C"].Id}"));

        // Assert
        Assert.Equal(
            (ProjectBoundaryTypeModel.Assumption, "C", "Why C", scenario.Document("Brief").Id),
            (deleted.Type, deleted.Text, deleted.Description, deleted.SourceDocumentId));
        Assert.Equal([scenario["B"].Id, scenario["A"].Id], deleted.PreviousBoundaryIds);
        await scenario.AssertTextsAsync(BoundaryType.Assumption, "A", "B", "D");
        await scenario.AssertTextsAsync(BoundaryType.Exclusion, "X");
    }

    [Fact]
    public async Task The_only_boundary_can_be_deleted()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Of(BoundaryType.Exclusion, "A"));

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedProjectBoundaryModel>(await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}"));

        // Assert
        Assert.Empty(deleted.PreviousBoundaryIds);
        Assert.Empty((await scenario.ReadStoredAsync()).Boundaries);
    }

    [Fact]
    public async Task An_unknown_and_a_deleted_boundary_get_404()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}")).StatusCode);

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Delete, $"/{Guid.NewGuid()}");
        var second = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, second.StatusCode);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "B");
    }

    [Fact]
    public async Task Risks_lose_their_links_and_the_answer_names_them()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("A", Boundary: "Runs in Azure"), new("B", Boundary: "No native app"), new("C", Boundary: "Runs in Azure")]);

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedProjectBoundaryModel>(await scenario.DeleteBoundaryAsync("Runs in Azure"));

        // Assert
        Assert.Equal([scenario["A"].Id, scenario["C"].Id], deleted.LinkedRiskIds);
        await scenario.AssertStoredAsync(new TestRisk("A"), new TestRisk("B", Boundary: "No native app"), new TestRisk("C"));
        await scenario.AssertVersionsAsync();
    }

    [Fact]
    public async Task Without_a_linked_risk_the_answer_names_none()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("A", Boundary: "Runs in Azure")]);

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedProjectBoundaryModel>(await scenario.DeleteBoundaryAsync("No native app"));

        // Assert
        Assert.Empty(deleted.LinkedRiskIds);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
