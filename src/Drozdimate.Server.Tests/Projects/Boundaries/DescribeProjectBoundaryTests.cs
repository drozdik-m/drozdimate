using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>PUT /api/projects/{projectId}/boundaries/{boundaryId}/description</c> (contracts/http-api.md of feature 010, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DescribeProjectBoundaryTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets descriptions that are stored exactly as they were sent.
    /// </summary>
    public static TheoryData<string> Descriptions => ["First line\r\n\r\n  Third line \n", string.Empty, new string('d', ProjectBoundaryLimits.DescriptionMaxLength)];

    [Theory]
    [MemberData(nameof(Descriptions))]
    public async Task The_description_is_stored_as_sent(string description)
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await DescribeAsync(scenario, description));

        // Assert
        Assert.Equal((description, "A", scenario["A"].SourceDocumentId), (model.Description, model.Text, model.SourceDocumentId));
        Assert.NotEqual(scenario["A"].ConcurrencyToken, model.Version);
        var stored = await scenario.ReadStoredAsync(model.Id);
        Assert.Equal((description, model.Version), (stored.Description.Value, stored.ConcurrencyToken));
    }

    [Fact]
    public async Task A_description_edited_while_the_boundary_moved_and_its_source_was_deleted_is_stored()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/type", new { type = "exclusion" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await scenario.DeleteDocumentAsync("Brief")).StatusCode);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await DescribeAsync(scenario, "Details."));

        // Assert
        Assert.Equal((ProjectBoundaryTypeModel.Exclusion, "Details.", null), (model.Type, model.Description, model.SourceDocumentId));
    }

    [Fact]
    public async Task A_description_over_the_limit_is_refused_under_its_field()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);

        // Act
        var response = await DescribeAsync(scenario, new string('d', ProjectBoundaryLimits.DescriptionMaxLength + 1));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(ProjectBoundaryErrorCodes.DescriptionTooLong, problem.Code);
        Assert.Contains("description", problem.Errors.Keys, StringComparer.OrdinalIgnoreCase);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_old_version_gets_409_and_an_unknown_boundary_404()
    {
        // Arrange: the text and the description share one version
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/text", new { text = "Changed", version = scenario["A"].ConcurrencyToken })).StatusCode);

        // Act
        var old = await DescribeAsync(scenario, "Details.");
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/description", new { description = "Details.", version = Guid.NewGuid() });

        // Assert
        await WorkItemScenario.AssertProblemAsync(old, HttpStatusCode.Conflict, ProjectBoundaryErrorCodes.BoundaryChanged);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal("Why A", (await scenario.ReadStoredAsync(scenario["A"].Id)).Description.Value);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DescribeAsync(BoundaryScenario scenario, string description)
        => scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/description", new { description, version = scenario["A"].ConcurrencyToken });
}
