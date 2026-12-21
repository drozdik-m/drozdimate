using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// <c>PUT /api/projects/{id}/description</c> (contracts/http-api.md, test matrix row <c>UpdateProjectDescriptionTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class UpdateProjectDescriptionTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets texts that must come back exactly as sent.
    /// </summary>
    public static TheoryData<string> ExactTexts => new()
    {
        "\n\n# Plan\r\n\r\n- beds  \n- paths\n\n\n",
        "<script>alert('x')</script> and **bold**",
        "Zahrada – léto 🌱\ttab",
        new string('d', 4_001),
        new string('d', ProjectLimits.DescriptionMaxLength),
    };

    [Theory]
    [MemberData(nameof(ExactTexts))]
    public async Task Stores_the_text_exactly(string text)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, text, project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(text, model.Description);
        Assert.NotEqual(project.ConcurrencyToken, model.Version);

        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(text, stored?.Description.Value);
        Assert.Equal(model.Version, stored?.ConcurrencyToken);
    }

    [Fact]
    public async Task Empty_text_clears_the_description()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var first = await (await PutAsync(app, project.Id, "# Plan", project.ConcurrencyToken)).Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);

        // Act
        var response = await PutAsync(app, project.Id, string.Empty, first!.Version);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(string.Empty, (await ProjectTestData.FindProjectAsync(app, project.Id))?.Description.Value);
    }

    [Fact]
    public async Task Rejects_a_text_over_the_limit()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, new string('d', ProjectLimits.DescriptionMaxLength + 1), project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(ProjectErrorCodes.DescriptionTooLong, problem.Code);
        Assert.Contains("Description", problem.Errors.Keys);
        Assert.Equal(string.Empty, (await ProjectTestData.FindProjectAsync(app, project.Id))?.Description.Value);
    }

    [Fact]
    public async Task Stale_version_is_rejected_and_changes_nothing()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, "# Plan", Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(ProjectErrorCodes.Changed, problem.Code);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(string.Empty, stored?.Description.Value);
        Assert.Equal(project.ConcurrencyToken, stored?.ConcurrencyToken);
    }

    [Fact]
    public async Task Second_save_with_the_same_version_fails()
    {
        // Arrange: two members edit from the same version
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var first = await PutAsync(app, project.Id, "First", project.ConcurrencyToken);
        var second = await PutAsync(app, project.Id, "Second", project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal(ProjectErrorCodes.Changed, (await ProjectTestData.ReadProblemAsync(second)).Code);
        Assert.Equal("First", (await ProjectTestData.FindProjectAsync(app, project.Id))?.Description.Value);
    }

    [Fact]
    public async Task Empty_version_is_rejected()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, "# Plan", Guid.Empty);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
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
        var response = await PutAsync(app, project.Id, "Taken over", project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(string.Empty, (await ProjectTestData.FindProjectAsync(app, project.Id))?.Description.Value);
    }

    [Fact]
    public async Task Unknown_project_is_not_found()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await PutAsync(app, Guid.NewGuid(), "# Plan", Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Shared_project_saved_by_one_member_is_read_by_the_other_whose_old_version_is_stale()
    {
        // Arrange
        var first = await _data.CreateUserAsync();
        var second = await _data.CreateUserAsync();
        await using var firstApp = _data.AppFor(first);
        await using var secondApp = _data.AppFor(second);
        var project = await ProjectTestData.CreateProjectAsync(firstApp, "Garden", first, second);

        // Act
        var saved = await PutAsync(secondApp, project.Id, "Second member's plan", project.ConcurrencyToken);
        var read = await ProjectTestData.ClientOf(firstApp)
            .GetFromJsonAsync<ProjectModel>($"/api/projects/{project.Id}", TestContext.Current.CancellationToken);
        var stale = await PutAsync(firstApp, project.Id, "First member's plan", project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        Assert.Equal("Second member's plan", read?.Description);
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal(ProjectErrorCodes.Changed, (await ProjectTestData.ReadProblemAsync(stale)).Code);
        Assert.Equal("Second member's plan", (await ProjectTestData.FindProjectAsync(firstApp, project.Id))?.Description.Value);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> PutAsync(TestedApp<Program> app, Guid id, string description, Guid version)
        => ProjectTestData.ClientOf(app).PutAsJsonAsync($"/api/projects/{id}/description", new { description, version }, TestContext.Current.CancellationToken);
}
