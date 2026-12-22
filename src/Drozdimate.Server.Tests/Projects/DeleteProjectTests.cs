using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// <c>DELETE /api/projects/{id}</c> (contracts/http-api.md, test matrix row <c>DeleteProjectTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DeleteProjectTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Deletes_the_project_and_its_memberships()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await DeleteAsync(app, project.Id);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await ProjectTestData.FindProjectAsync(app, project.Id));
        Assert.Equal(0, await ProjectTestData.CountMembershipsAsync(app, project.Id));

        var list = await ProjectTestData.ClientOf(app).GetFromJsonAsync<List<ProjectListModel>>("/api/projects", TestContext.Current.CancellationToken);
        Assert.DoesNotContain(list ?? [], item => item.Id == project.Id);
    }

    [Fact]
    public async Task Deletes_the_areas_with_the_project()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Analysis", 40), ("Implementation", 60));

        // Act
        var response = await DeleteAsync(app, project.Id);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(0, await ProjectTestData.CountAreasAsync(app, project.Id));
        var areas = await ProjectTestData.ClientOf(app).GetAsync($"/api/projects/{project.Id}/areas", TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.NotFound, areas.StatusCode);
    }

    [Fact]
    public async Task A_second_delete_is_not_found()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        await DeleteAsync(app, project.Id);

        // Act
        var response = await DeleteAsync(app, project.Id);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Non_member_gets_404_and_the_project_stays()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Not mine", owner);

        // Act
        var response = await DeleteAsync(app, project.Id);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.NotNull(await ProjectTestData.FindProjectAsync(app, project.Id));
        Assert.Equal(1, await ProjectTestData.CountMembershipsAsync(app, project.Id));
    }

    [Fact]
    public async Task Without_the_csrf_header_nothing_is_deleted()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await ProjectTestData.ClientOf(app, csrf: false)
            .DeleteAsync($"/api/projects/{project.Id}", TestContext.Current.CancellationToken);

        // Assert
        Assert.False(response.IsSuccessStatusCode);
        Assert.NotNull(await ProjectTestData.FindProjectAsync(app, project.Id));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    public async Task Either_member_deletes_a_shared_project_for_both(int deletingMember)
    {
        // Arrange
        var first = await _data.CreateUserAsync();
        var second = await _data.CreateUserAsync();
        await using var firstApp = _data.AppFor(first);
        await using var secondApp = _data.AppFor(second);
        var project = await ProjectTestData.CreateProjectAsync(firstApp, "Garden", first, second);
        var (deleting, other) = deletingMember == 0 ? (firstApp, secondApp) : (secondApp, firstApp);

        // Act
        var response = await DeleteAsync(deleting, project.Id);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await ProjectTestData.FindProjectAsync(other, project.Id));
        Assert.Equal(0, await ProjectTestData.CountMembershipsAsync(other, project.Id));

        var otherList = await ProjectTestData.ClientOf(other)
            .GetFromJsonAsync<List<ProjectListModel>>("/api/projects", TestContext.Current.CancellationToken);
        Assert.DoesNotContain(otherList ?? [], item => item.Id == project.Id);
        Assert.Equal(HttpStatusCode.NotFound, (await ProjectTestData.ClientOf(other).GetAsync($"/api/projects/{project.Id}", TestContext.Current.CancellationToken)).StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DeleteAsync(TestedApp<Program> app, Guid id)
        => ProjectTestData.ClientOf(app).DeleteAsync($"/api/projects/{id}", TestContext.Current.CancellationToken);
}
