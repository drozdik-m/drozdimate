using System.Net;
using System.Net.Http.Json;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// A signed-in person who is not a member of a project learns nothing about it and cannot change it (US6 scenario 3).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectOutsiderTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Outsider_gets_404_everywhere_and_the_project_is_unchanged()
    {
        // Arrange
        var first = await _data.CreateUserAsync();
        var second = await _data.CreateUserAsync();
        var outsider = await _data.CreateUserAsync();
        await using var app = _data.AppFor(outsider);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", first, second);
        var client = ProjectTestData.ClientOf(app);
        var cancellationToken = TestContext.Current.CancellationToken;
        var path = $"/api/projects/{project.Id}";

        // Act
        var responses = new[]
        {
            await client.GetAsync(path, cancellationToken),
            await client.PutAsJsonAsync($"{path}/name", new { name = "Taken", version = project.ConcurrencyToken }, cancellationToken),
            await client.PutAsJsonAsync($"{path}/estimation-settings", new { correlation = 0.4, spreadDivisor = 2, rangeConfidence = 95, version = project.EstimationConcurrencyToken }, cancellationToken),
            await client.PutAsJsonAsync($"{path}/warranty", new { warranty = 30, version = project.WarrantyConcurrencyToken }, cancellationToken),
            await client.DeleteAsync(path, cancellationToken),
        };
        var list = await client.GetFromJsonAsync<List<Business.Api.Projects.ProjectListModel>>("/api/projects", cancellationToken);

        // Assert
        Assert.All(responses, response => Assert.Equal(HttpStatusCode.NotFound, response.StatusCode));
        Assert.DoesNotContain(list ?? [], item => item.Id == project.Id);

        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.NotNull(stored);
        Assert.Equal("Garden", stored.Name.Value);
        Assert.Equal(project.ConcurrencyToken, stored.ConcurrencyToken);
        Assert.Equal(project.EstimationSettings, stored.EstimationSettings);
        Assert.Equal((project.Warranty, project.WarrantyConcurrencyToken), (stored.Warranty, stored.WarrantyConcurrencyToken));
        Assert.Equal(2, await ProjectTestData.CountMembershipsAsync(app, project.Id));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
