using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>POST /api/projects/{projectId}/boundaries</c> (contracts/http-api.md of feature 010, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AddProjectBoundariesTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Several_texts_go_after_the_last_one_in_their_order()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, [new(BoundaryType.Assumption, "A"), new(BoundaryType.Exclusion, "X")]);

        // Act
        var added = await ReadAsync(await AddAsync(scenario, "assumption", "B", "C"));

        // Assert: only the new ones are in the answer
        Assert.Equal(
            [(ProjectBoundaryTypeModel.Assumption, 2, "B", string.Empty, null), (ProjectBoundaryTypeModel.Assumption, 3, "C", string.Empty, (Guid?)null)],
            added.Items.Select(e => (e.Type, e.Position, e.Text, e.Description, e.SourceDocumentId)));
        await scenario.AssertTextsAsync(BoundaryType.Assumption, "A", "B", "C");
        await scenario.AssertTextsAsync(BoundaryType.Exclusion, "X");
        Assert.All(added.Items, e => Assert.NotEqual(Guid.Empty, e.Version));
        Assert.Equal(added.Items[0].Version, (await scenario.ReadStoredAsync(added.Items[0].Id)).ConcurrencyToken);
    }

    [Fact]
    public async Task The_first_boundary_of_a_project_is_stored()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, []);

        // Act
        var added = await ReadAsync(await AddAsync(scenario, "constraint", "Runs in Azure"));

        // Assert
        Assert.Equal(1, Assert.Single(added.Items).Position);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "Runs in Azure");
    }

    [Fact]
    public async Task Line_breaks_become_spaces_and_the_ends_are_trimmed()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, []);

        // Act
        await ReadAsync(await AddAsync(scenario, "constraint", "  Runs\r\nin Azure\n"));

        // Assert
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "Runs in Azure");
    }

    [Fact]
    public async Task The_same_text_twice_and_the_longest_text_are_stored()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, []);
        var longest = new string('t', ProjectBoundaryLimits.TextMaxLength);

        // Act
        await ReadAsync(await AddAsync(scenario, "exclusion", longest, "Same", "Same"));

        // Assert
        await scenario.AssertTextsAsync(BoundaryType.Exclusion, longest, "Same", "Same");
    }

    [Fact]
    public async Task Two_simultaneous_adds_are_both_stored_without_a_gap()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Of(BoundaryType.Constraint, "A"));

        // Act
        var responses = await Task.WhenAll(AddAsync(scenario, "constraint", "B"), AddAsync(scenario, "constraint", "C"));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        var stored = (await scenario.ReadStoredAsync()).Boundaries.ToList();
        Assert.Equal(["A", "B", "C"], stored.Select(e => e.Text.Value).Order());
        Assert.Equal([1, 2, 3], stored.Select(e => e.Position));
    }

    [Fact]
    public async Task The_last_boundary_up_to_the_limit_is_stored_and_one_more_is_refused()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Fillers(ProjectBoundaryLimits.MaxBoundaries - 1));

        // Act: two do not fit, so neither is stored
        var two = await AddAsync(scenario, "constraint", "Last", "One too many");
        var last = await AddAsync(scenario, "constraint", "Last");
        var one = await AddAsync(scenario, "constraint", "One too many");

        // Assert
        await WorkItemScenario.AssertProblemAsync(two, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.LimitReached);
        Assert.Equal(HttpStatusCode.OK, last.StatusCode);
        await WorkItemScenario.AssertProblemAsync(one, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.LimitReached);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "Last");
    }

    [Theory]
    [InlineData("", ProjectBoundaryErrorCodes.TextEmpty)]
    [InlineData(" \r\n ", ProjectBoundaryErrorCodes.TextEmpty)]
    [InlineData(null, ProjectBoundaryErrorCodes.TextTooLong)]
    public async Task One_invalid_text_among_valid_ones_stores_nothing(string? text, string code)
    {
        // Arrange: null stands for a text that is one character too long
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Of(BoundaryType.Constraint, "A"));

        // Act
        var response = await AddAsync(scenario, "constraint", "B", text ?? new string('t', ProjectBoundaryLimits.TextMaxLength + 1), "C");

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, code);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task No_text_too_many_texts_and_an_unknown_type_are_refused()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, []);

        // Act
        HttpResponseMessage[] responses =
        [
            await AddAsync(scenario, "constraint"),
            await AddAsync(scenario, "constraint", [.. Enumerable.Repeat("Text", ProjectBoundaryLimits.MaxBoundaries + 1)]),
            await AddAsync(scenario, "risk", "Text"),
            await scenario.SendAsync(HttpMethod.Post, string.Empty, new { type = "constraint", texts = (string[]?)null }),
            await scenario.SendAsync(HttpMethod.Post, string.Empty, new { type = "constraint", texts = new string?[] { null } }),
        ];

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.BadRequest, e.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> AddAsync(BoundaryScenario scenario, string type, params string[] texts)
        => scenario.SendAsync(HttpMethod.Post, string.Empty, new { type, texts });

    private static Task<ProjectBoundariesModel> ReadAsync(HttpResponseMessage response) => WorkItemScenario.ReadAsync<ProjectBoundariesModel>(response);
}
