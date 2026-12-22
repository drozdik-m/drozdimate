using System.Net;
using Drozdimate.Business.Api.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>PUT /api/projects/{projectId}/work-items/{itemId}/description</c> (contracts/http-api.md of feature 005, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DescribeProjectWorkItemTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_description_is_stored_with_a_new_version()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"]);
        var item = scenario["A"];

        // Act
        var response = await SendAsync(scenario, item.Id, "Changed", item.ConcurrencyToken);

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(response);
        Assert.Equal((item.Id, "Changed", true), (model.Id, model.Description, model.IsBranch));
        Assert.NotEqual(item.ConcurrencyToken, model.Version);
        var stored = (await scenario.ReadStoredAsync()).Items.Single(e => e.Id == item.Id);
        Assert.Equal(("Changed", model.Version), (stored.Description.Value, stored.ConcurrencyToken));
    }

    [Theory]
    [InlineData("  First paragraph\r\n\r\nSecond paragraph\n")]
    [InlineData("")]
    public async Task The_text_is_stored_exactly(string text)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var described = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await SendAsync(scenario, scenario["A"].Id, "Before", scenario["A"].ConcurrencyToken));

        // Act
        var response = await SendAsync(scenario, described.Id, text, described.Version);

        // Assert
        Assert.Equal(text, (await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(response)).Description);
        Assert.Equal(text, (await scenario.ReadStoredAsync()).Items.Single().Description.Value);
    }

    [Fact]
    public async Task The_maximum_length_is_stored_and_one_more_is_refused()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var longest = new string('x', WorkItemLimits.DescriptionMaxLength);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await SendAsync(scenario, scenario["A"].Id, longest, scenario["A"].ConcurrencyToken));
        var response = await SendAsync(scenario, model.Id, longest + "x", model.Version);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.DescriptionTooLong);
        Assert.Equal(longest, (await scenario.ReadStoredAsync()).Items.Single().Description.Value);
    }

    [Fact]
    public async Task Simultaneous_changes_of_different_items_are_both_stored()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B"]);
        var (a, b) = (scenario["A"], scenario["B"]);

        // Act
        var responses = await Task.WhenAll(
            SendAsync(scenario, a.Id, "First", a.ConcurrencyToken),
            SendAsync(scenario, b.Id, "Second", b.ConcurrencyToken));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        Assert.Equal(["First", "Second"], (await scenario.ReadStoredAsync()).Items.Select(e => e.Description.Value).Order());
    }

    [Fact]
    public async Task An_outdated_version_gets_409_and_the_other_change_stays()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var item = scenario["A"];
        await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await SendAsync(scenario, item.Id, "First", item.ConcurrencyToken));

        // Act
        var response = await SendAsync(scenario, item.Id, "Second", item.ConcurrencyToken);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, WorkItemErrorCodes.ItemChanged);
        Assert.Equal("First", (await scenario.ReadStoredAsync()).Items.Single().Description.Value);
    }

    [Fact]
    public async Task An_unknown_item_gets_404()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var response = await SendAsync(scenario, Guid.NewGuid(), "Changed", Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> SendAsync(WorkItemScenario scenario, Guid itemId, string text, Guid version)
        => scenario.SendAsync(HttpMethod.Put, $"/{itemId}/description", new DescribeWorkItemRequest { Description = text, Version = version });
}
