using System.Net;
using Drozdimate.Business.Api.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>POST /api/projects/{projectId}/work-items</c> (contracts/http-api.md of feature 005, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AddProjectWorkItemTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task A_top_level_item_goes_after_the_last_one()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"]);

        // Act
        var response = await AddAsync(scenario, scenario.Design, null, "  Login\nform ");

        // Assert
        var item = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(response);
        Assert.Equal((scenario.Design, null, 2, "Login form", string.Empty, false), (item.AreaId, item.ParentWorkItemId, item.Position, item.Name, item.Description, item.IsBranch));
        await scenario.AssertDesignAsync("A", " A1", "Login form");
        Assert.Equal(item.Version, (await scenario.ReadStoredAsync()).Items.Single(e => e.Id == item.Id).ConcurrencyToken);
    }

    [Fact]
    public async Task The_first_child_makes_its_parent_a_branch()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B"]);

        // Act
        var child = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await AddAsync(scenario, scenario.Design, scenario["A"].Id, "A1"));

        // Assert
        Assert.Equal((scenario["A"].Id, 1), (child.ParentWorkItemId, child.Position));
        await scenario.AssertDesignAsync("A", " A1", "B");
        var list = await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(await scenario.SendAsync(HttpMethod.Get, string.Empty));
        Assert.Equal(["A"], list.Items.Where(e => e.IsBranch).Select(e => e.Name));
    }

    [Fact]
    public async Task Two_simultaneous_adds_are_both_stored()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var responses = await Task.WhenAll(AddAsync(scenario, scenario.Design, null, "B"), AddAsync(scenario, scenario.Design, null, "C"));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        var stored = await scenario.ReadStoredAsync();
        Assert.Equal(["A", "B", "C"], stored.Items.Select(e => e.Name.Value).Order());
        Assert.Equal([1, 2, 3], stored.Items.Select(e => e.Position).Order());
    }

    [Fact]
    public async Task The_deepest_level_is_stored_and_one_more_is_refused()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemScenario.Chain(WorkItemLimits.MaxLevels - 1));

        // Act
        var deepest = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await AddAsync(scenario, scenario.Design, scenario[$"L{WorkItemLimits.MaxLevels - 1}"].Id, $"L{WorkItemLimits.MaxLevels}"));
        var response = await AddAsync(scenario, scenario.Design, deepest.Id, "Too deep");

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.TooDeep);
        await scenario.AssertDesignAsync(WorkItemScenario.Chain(WorkItemLimits.MaxLevels));
    }

    [Fact]
    public async Task The_last_item_up_to_the_limit_is_stored_and_one_more_is_refused()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemScenario.Fillers(WorkItemLimits.MaxItems - 1));

        // Act
        var last = await AddAsync(scenario, scenario.Design, null, "Last");
        var response = await AddAsync(scenario, scenario.Design, null, "One too many");

        // Assert
        Assert.Equal(HttpStatusCode.OK, last.StatusCode);
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.LimitReached);
        Assert.Equal(WorkItemLimits.MaxItems, (await scenario.ReadStoredAsync()).Items.Count);
    }

    [Theory]
    [InlineData("", WorkItemErrorCodes.NameEmpty)]
    [InlineData(" \r\n ", WorkItemErrorCodes.NameEmpty)]
    [InlineData(null, WorkItemErrorCodes.NameTooLong)]
    public async Task An_invalid_name_is_refused_under_its_field(string? name, string code)
    {
        // Arrange: null stands for a name that is one character too long
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var response = await AddAsync(scenario, scenario.Design, null, name ?? new string('n', WorkItemLimits.NameMaxLength + 1));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, problem.Code);
        Assert.Contains("name", problem.Errors.Keys, StringComparer.OrdinalIgnoreCase);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_area_or_a_parent_in_another_area_gets_404()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var unknownArea = await AddAsync(scenario, Guid.NewGuid(), null, "B");
        var otherArea = await AddAsync(scenario, scenario.Build, scenario["A"].Id, "B");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, unknownArea.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, otherArea.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task The_first_child_leaves_the_estimate_of_its_parent()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"], arrange: project => ProjectTestData.EstimateItem(project, "A", 1, 6, 2));

        // Act
        var child = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await AddAsync(scenario, scenario.Design, scenario["A"].Id, "A1"));

        // Assert
        Assert.Null(child.Estimate);
        Assert.Equal([(1, 6, 2), null], await scenario.ReadEstimatesAsync(scenario["A"].Id, child.Id));
        Assert.Equal(scenario["A"].EstimateConcurrencyToken, (await scenario.ReadStoredAsync()).Items.Single(e => e.Id == scenario["A"].Id).EstimateConcurrencyToken);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> AddAsync(WorkItemScenario scenario, Guid areaId, Guid? parentId, string name)
        => scenario.SendAsync(HttpMethod.Post, string.Empty, new AddWorkItemRequest { AreaId = areaId, ParentWorkItemId = parentId, Name = name });
}
