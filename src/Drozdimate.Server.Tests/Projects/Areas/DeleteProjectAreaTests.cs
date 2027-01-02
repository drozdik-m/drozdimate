using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Projects.Areas;

/// <summary>
/// <c>DELETE /api/projects/{projectId}/areas/{areaId}?version=</c> (contracts/http-api.md of feature 004, test matrix row <c>DeleteProjectAreaTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DeleteProjectAreaTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData(0, new[] { "Design", "Delivery" })]
    [InlineData(1, new[] { "Analysis", "Delivery" })]
    [InlineData(2, new[] { "Analysis", "Design" })]
    public async Task The_area_is_removed_and_the_positions_close_up(int index, string[] remaining)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Analysis", 30), ("Design", 30), ("Delivery", 40));
        var area = project.Areas.ElementAt(index);

        // Act
        var response = await DeleteAsync(app, project.Id, area.Id, area.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(remaining, model.Items.Select(e => e.Name));
        Assert.Equal([1, 2], model.Items.Select(e => e.Position));

        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.NotNull(stored);
        Assert.Equal(remaining, stored.Areas.Select(e => e.Name.Value));
        Assert.Equal([1, 2], stored.Areas.Select(e => e.Position));
        Assert.NotEqual(project.AreasConcurrencyToken, stored.AreasConcurrencyToken);
        Assert.Equal(stored.AreasConcurrencyToken, model.Version);
    }

    [Fact]
    public async Task Deleting_the_only_area_leaves_an_empty_list()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Everything", 100));
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await DeleteAsync(app, project.Id, area.Id, area.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Empty(model.Items);
        Assert.Equal(0, model.ShareTotal);
        Assert.Equal(0, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task A_stale_version_gets_409_ProjectAreaChanged_and_the_area_stays()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));
        var area = project.Areas.ElementAt(0);
        var edit = await ProjectTestData.ClientOf(app).PutAsJsonAsync(
            $"/api/projects/{project.Id}/areas/{area.Id}",
            new UpdateProjectAreaRequest { Name = "Design", Description = "Edited meanwhile.", TargetWorkloadShare = 100, Version = area.ConcurrencyToken },
            TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, edit.StatusCode);

        // Act
        var response = await DeleteAsync(app, project.Id, area.Id, area.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ProjectAreaErrorCodes.AreaChanged, (await ProjectTestData.ReadProblemAsync(response)).Code);
        Assert.Equal(1, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task A_missing_version_gets_400_and_the_area_stays()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await ProjectTestData.ClientOf(app).DeleteAsync($"/api/projects/{project.Id}/areas/{area.Id}", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(1, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task An_unknown_area_gets_404()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));

        // Act
        var response = await DeleteAsync(app, project.Id, Guid.NewGuid(), Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(1, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task A_second_delete_of_the_same_area_gets_404()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Analysis", 50), ("Design", 50));
        var area = project.Areas.ElementAt(0);
        var first = await DeleteAsync(app, project.Id, area.Id, area.ConcurrencyToken);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        // Act
        var response = await DeleteAsync(app, project.Id, area.Id, area.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(1, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task A_non_member_gets_404_and_the_area_stays()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Not mine", owner, ("Design", 100));
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await DeleteAsync(app, project.Id, area.Id, area.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(1, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Theory]
    [InlineData(3)]
    [InlineData(4)]
    public async Task The_agreed_number_of_work_items_goes_with_the_area(int workItemCount)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "  A1a"], ["B"]);
        var area = scenario.Project.Areas.First();

        // Act
        var response = await DeleteAsync(scenario.App, scenario.Project.Id, area.Id, area.ConcurrencyToken, workItemCount);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(["B"], (await scenario.ReadStoredAsync()).Items.Select(e => e.Name.Value));
        Assert.Equal(1, await ProjectTestData.CountAreasAsync(scenario.App, scenario.Project.Id));
    }

    [Theory]
    [InlineData(null)]
    [InlineData(2)]
    public async Task More_work_items_than_agreed_get_409_and_nothing_is_deleted(int? workItemCount)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "  A1a"]);
        var area = scenario.Project.Areas.First();

        // Act
        var response = await DeleteAsync(scenario.App, scenario.Project.Id, area.Id, area.ConcurrencyToken, workItemCount);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectAreaErrorCodes.WorkItemsChanged);
        await scenario.AssertUnchangedAsync();
        Assert.Equal(2, await ProjectTestData.CountAreasAsync(scenario.App, scenario.Project.Id));
    }

    [Fact]
    public async Task Risks_lose_their_links_to_its_work_items_and_stay()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var area = scenario.Project.Areas.Single();

        // Act
        var response = await DeleteAsync(scenario.App, scenario.Project.Id, area.Id, area.ConcurrencyToken, workItemCount: 3);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertStoredAsync(RiskActions.Complete with { WorkItem = null }, new TestRisk("B"), new TestRisk("C"));
        await scenario.AssertVersionsAsync();
    }

    [Fact]
    public async Task A_link_made_at_the_same_moment_is_removed_again()
    {
        // Arrange: the link is stored between loading and saving
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A"));
        var area = scenario.Project.Areas.Single();
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.PutAsync("A", "work-item", "workItemId", scenario.WorkItem("Draw")));

        // Act
        var response = await DeleteAsync(app, scenario.Project.Id, area.Id, area.ConcurrencyToken, workItemCount: 3);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertStoredAsync(new TestRisk("A"));
    }

    [Fact]
    public async Task A_work_item_added_at_the_same_moment_gets_409_and_nothing_is_deleted()
    {
        // Arrange: the member agreed to delete the items that were there before
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var area = scenario.Project.Areas.Single(e => e.Id == scenario.Design);
        await using var app = RaceInterceptor.AppWithRace(
            testOutputHelper,
            scenario.Me,
            () => scenario.SendAsync(HttpMethod.Post, string.Empty, new AddWorkItemRequest { AreaId = scenario.Design, ParentWorkItemId = null, Name = "B" }));

        // Act
        var response = await DeleteAsync(app, scenario.Project.Id, area.Id, area.ConcurrencyToken, workItemCount: 1);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectAreaErrorCodes.WorkItemsChanged);
        await scenario.AssertDesignAsync("A", "B");
    }

    [Theory]
    [InlineData(2, HttpStatusCode.OK, 1)]
    [InlineData(3, HttpStatusCode.Conflict, 2)]
    public async Task A_delete_survives_two_deadlocks_and_no_third(int deadlocks, HttpStatusCode status, int areasLeft)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Analysis", 40), ("Design", 60));
        var area = project.Areas.ElementAt(0);
        var interceptor = new DeadlockInterceptor(RaceInterceptor.LoadMarker, deadlocks);
        await using var appWithDeadlocks = new ServerAppBuilder(testOutputHelper)
            .WithSession([AppRoles.User], me)
            .WithServices(services => services.ConfigureDbContext<AppDomainContext>(options => options.AddInterceptors(interceptor)))
            .Build();

        // Act
        var response = await DeleteAsync(appWithDeadlocks, project.Id, area.Id, area.ConcurrencyToken);

        // Assert
        Assert.Equal((deadlocks, status), (interceptor.Thrown, response.StatusCode));
        if (status == HttpStatusCode.Conflict)
        {
            Assert.Equal(ProjectErrorCodes.Busy, (await ProjectTestData.ReadProblemAsync(response)).Code);
        }

        Assert.Equal(areasLeft, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DeleteAsync(TestedApp<Program> app, Guid projectId, Guid areaId, Guid version, int? workItemCount = null)
        => ProjectTestData.ClientOf(app).DeleteAsync($"/api/projects/{projectId}/areas/{areaId}?version={version}{(workItemCount is not null ? $"&workItemCount={workItemCount}" : string.Empty)}", TestContext.Current.CancellationToken);
}
