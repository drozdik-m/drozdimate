using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>PUT /api/projects/{projectId}/boundaries/{boundaryId}/place</c> (contracts/http-api.md of feature 010, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class MoveProjectBoundaryTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    private static TestBoundary[] Samples =>
    [
        .. BoundaryScenario.Of(BoundaryType.Constraint, "A", "B", "C"),
        .. BoundaryScenario.Of(BoundaryType.Assumption, "K", "L"),
    ];

    [Theory]
    [InlineData("A", "C", "B,C,A")]
    [InlineData("C", null, "C,A,B")]
    [InlineData("C", "A", "A,C,B")]
    public async Task A_boundary_moves_within_its_type(string moved, string? after, string expected)
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, Samples);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await MoveAsync(scenario, moved, "constraint", after));

        // Assert: a move does not count as an edit
        Assert.Equal((scenario[moved].Id, scenario[moved].ConcurrencyToken), (model.Id, model.Version));
        Assert.Equal(expected.Split(',').IndexOf(moved) + 1, model.Position);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, expected.Split(','));
    }

    [Theory]
    [InlineData(null, "B,K,L")]
    [InlineData("K", "K,B,L")]
    [InlineData("L", "K,L,B")]
    public async Task A_boundary_moves_to_another_type(string? after, string expected)
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, Samples);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await MoveAsync(scenario, "B", "assumption", after));

        // Assert
        Assert.Equal((ProjectBoundaryTypeModel.Assumption, scenario["B"].ConcurrencyToken), (model.Type, model.Version));
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "A", "C");
        await scenario.AssertTextsAsync(BoundaryType.Assumption, expected.Split(','));
    }

    [Fact]
    public async Task A_boundary_moves_into_an_empty_type_with_everything_it_has()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await MoveAsync(scenario, "A", "exclusion", null));

        // Assert
        Assert.Equal((1, "A", "Why A", scenario.Document("Brief").Id), (model.Position, model.Text, model.Description, model.SourceDocumentId));
        await scenario.AssertTextsAsync(BoundaryType.Exclusion, "A");
    }

    [Fact]
    public async Task The_same_place_changes_nothing()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, Samples);

        // Act
        var response = await MoveAsync(scenario, "B", "constraint", "A");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_neighbor_that_is_not_in_the_type_is_refused()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, Samples);

        // Act
        HttpResponseMessage[] responses =
        [
            await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/place", new { type = "constraint", afterBoundaryId = Guid.NewGuid() }),
            await MoveAsync(scenario, "A", "constraint", "K"),
            await MoveAsync(scenario, "A", "constraint", "A"),
        ];

        // Assert
        foreach (var response in responses)
        {
            await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectBoundaryErrorCodes.MoveTargetChanged);
        }

        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_boundary_gets_404_and_an_incomplete_place_400()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, Samples);

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/place", new { type = "constraint", afterBoundaryId = (Guid?)null });
        var noNeighbor = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["C"].Id}/place", new { type = "constraint" });
        var unknownType = await MoveAsync(scenario, "C", "risk", null);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, noNeighbor.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, unknownType.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> MoveAsync(BoundaryScenario scenario, string text, string type, string? after)
        => scenario.SendAsync(HttpMethod.Put, $"/{scenario[text].Id}/place", new { type, afterBoundaryId = after is null ? (Guid?)null : scenario[after].Id });
}
