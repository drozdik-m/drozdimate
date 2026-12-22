using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects.Areas;
using MartinDrozdik.DDD.Testing;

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

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DeleteAsync(TestedApp<Program> app, Guid projectId, Guid areaId, Guid version)
        => ProjectTestData.ClientOf(app).DeleteAsync($"/api/projects/{projectId}/areas/{areaId}?version={version}", TestContext.Current.CancellationToken);
}
