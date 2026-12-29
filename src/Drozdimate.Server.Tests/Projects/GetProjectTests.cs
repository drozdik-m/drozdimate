using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// <c>GET /api/projects/{id}</c> (contracts/http-api.md, test matrix row <c>GetProjectTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Member_gets_the_project()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var model = await ProjectTestData.ClientOf(app).GetFromJsonAsync<ProjectModel>($"/api/projects/{project.Id}", TestContext.Current.CancellationToken);

        // Assert
        Assert.NotNull(model);
        Assert.Equal(project.Id, model.Id);
        Assert.Equal("Garden", model.Name);
        Assert.Equal(project.ConcurrencyToken, model.Version);
        Assert.Equal((0.2m, 6m, 80), (model.Estimation.Correlation, model.Estimation.SpreadDivisor, model.Estimation.RangeConfidence));
        Assert.Equal(project.EstimationConcurrencyToken, model.Estimation.Version);
        Assert.Equal((20, project.WarrantyConcurrencyToken), (model.Warranty, model.WarrantyVersion));
    }

    [Fact]
    public async Task Second_member_of_a_shared_project_gets_it()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Shared garden", owner, me);

        // Act
        var response = await ProjectTestData.ClientOf(app).GetAsync($"/api/projects/{project.Id}", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_id_is_not_found()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await ProjectTestData.ClientOf(app).GetAsync($"/api/projects/{Guid.NewGuid()}", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Non_member_gets_the_same_answer_as_for_an_unknown_id()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Not mine", owner);

        // Act
        var response = await ProjectTestData.ClientOf(app).GetAsync($"/api/projects/{project.Id}", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Malformed_id_is_not_found()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await ProjectTestData.ClientOf(app).GetAsync("/api/projects/not-a-guid", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
