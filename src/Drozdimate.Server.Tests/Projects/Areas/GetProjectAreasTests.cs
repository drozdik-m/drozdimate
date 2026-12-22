using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects.Areas;

namespace Drozdimate.Server.Tests.Projects.Areas;

/// <summary>
/// <c>GET /api/projects/{projectId}/areas</c> (contracts/http-api.md of feature 004, test matrix row <c>GetProjectAreasTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectAreasTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Member_gets_the_areas_in_order_with_versions_and_total()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Analysis", 15), ("Design", 10), ("Implementation", 65));

        // Act
        var model = await GetAsync(app, project.Id);

        // Assert
        Assert.Equal(project.AreasConcurrencyToken, model.Version);
        Assert.Equal(90, model.ShareTotal);
        Assert.False(model.SharesComplete);
        Assert.Equal(["Analysis", "Design", "Implementation"], model.Items.Select(e => e.Name));
        Assert.Equal([1, 2, 3], model.Items.Select(e => e.Position));
        Assert.Equal([15, 10, 65], model.Items.Select(e => e.TargetWorkloadShare));
        Assert.Equal(project.Areas.Select(e => (e.Id, e.ConcurrencyToken)), model.Items.Select(e => (e.Id, e.Version)));
        Assert.All(model.Items, e => Assert.Equal(string.Empty, e.Description));
    }

    [Fact]
    public async Task A_new_project_has_no_areas_a_total_of_0_and_incomplete_shares()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var model = await GetAsync(app, project.Id);

        // Assert
        Assert.Empty(model.Items);
        Assert.Equal(0, model.ShareTotal);
        Assert.False(model.SharesComplete);
        Assert.Equal(project.AreasConcurrencyToken, model.Version);
    }

    [Fact]
    public async Task A_total_of_100_is_complete()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Implementation", 100), ("Others", 0));

        // Act
        var model = await GetAsync(app, project.Id);

        // Assert
        Assert.Equal(100, model.ShareTotal);
        Assert.True(model.SharesComplete);
    }

    [Fact]
    public async Task Second_member_of_a_shared_project_gets_the_areas()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Shared garden", owner, me);

        // Act
        var response = await ProjectTestData.ClientOf(app).GetAsync($"/api/projects/{project.Id}/areas", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Non_member_gets_404()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Not mine", owner, ("Everything", 100));

        // Act
        var response = await ProjectTestData.ClientOf(app).GetAsync($"/api/projects/{project.Id}/areas", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Unknown_project_gets_404()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await ProjectTestData.ClientOf(app).GetAsync($"/api/projects/{Guid.NewGuid()}/areas", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task<ProjectAreasModel> GetAsync(MartinDrozdik.DDD.Testing.TestedApp<Program> app, Guid projectId)
    {
        var model = await ProjectTestData.ClientOf(app).GetFromJsonAsync<ProjectAreasModel>($"/api/projects/{projectId}/areas", TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        return model;
    }
}
