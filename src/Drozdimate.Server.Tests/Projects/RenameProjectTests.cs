using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// <c>PUT /api/projects/{id}/name</c> (contracts/http-api.md, test matrix row <c>RenameProjectTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RenameProjectTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets names the domain refuses, with the code it answers.
    /// </summary>
    public static TheoryData<string, string> InvalidNames => new()
    {
        { string.Empty, ProjectErrorCodes.NameEmpty },
        { "   ", ProjectErrorCodes.NameEmpty },
        { new string('n', ProjectLimits.NameMaxLength + 1), ProjectErrorCodes.NameTooLong },
    };

    [Theory]
    [InlineData("Garden 2027", "Garden 2027")]
    [InlineData("  Garden 2027  ", "Garden 2027")]
    public async Task Renames_and_changes_the_version(string sent, string expected)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, sent, project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.Equal(expected, model?.Name);
        Assert.NotEqual(project.ConcurrencyToken, model?.Version);

        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(expected, stored?.Name.Value);
        Assert.Equal(model?.Version, stored?.ConcurrencyToken);
    }

    [Fact]
    public async Task Accepts_a_name_of_the_maximum_length()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, new string('n', ProjectLimits.NameMaxLength), project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Theory]
    [MemberData(nameof(InvalidNames))]
    public async Task Rejects_an_invalid_name_and_keeps_the_old_one(string name, string code)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, name, project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, problem.Code);
        Assert.Contains("Name", problem.Errors.Keys);
        Assert.Equal("Garden", (await ProjectTestData.FindProjectAsync(app, project.Id))?.Name.Value);
    }

    [Fact]
    public async Task Stale_version_is_rejected_and_changes_nothing()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, "Garden 2027", Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ProjectErrorCodes.Changed, (await ProjectTestData.ReadProblemAsync(response)).Code);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal("Garden", stored?.Name.Value);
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
        Assert.Equal("First", (await ProjectTestData.FindProjectAsync(app, project.Id))?.Name.Value);
    }

    [Fact]
    public async Task Empty_version_is_rejected()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, "Garden 2027", Guid.Empty);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("Garden", (await ProjectTestData.FindProjectAsync(app, project.Id))?.Name.Value);
    }

    [Fact]
    public async Task Non_member_gets_404_and_the_name_stays()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Not mine", owner);

        // Act
        var response = await PutAsync(app, project.Id, "Mine now", project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("Not mine", (await ProjectTestData.FindProjectAsync(app, project.Id))?.Name.Value);
    }

    [Fact]
    public async Task Unknown_project_is_not_found()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await PutAsync(app, Guid.NewGuid(), "Garden", Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Shared_project_renamed_by_one_member_is_read_by_the_other_whose_old_version_is_stale()
    {
        // Arrange
        var first = await _data.CreateUserAsync();
        var second = await _data.CreateUserAsync();
        await using var firstApp = _data.AppFor(first);
        await using var secondApp = _data.AppFor(second);
        var project = await ProjectTestData.CreateProjectAsync(firstApp, "Garden", first, second);

        // Act
        var saved = await PutAsync(secondApp, project.Id, "Shared garden", project.ConcurrencyToken);
        var read = await ProjectTestData.ClientOf(firstApp)
            .GetFromJsonAsync<ProjectModel>($"/api/projects/{project.Id}", TestContext.Current.CancellationToken);
        var stale = await PutAsync(firstApp, project.Id, "My garden", project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        Assert.Equal("Shared garden", read?.Name);
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal(ProjectErrorCodes.Changed, (await ProjectTestData.ReadProblemAsync(stale)).Code);
        Assert.Equal("Shared garden", (await ProjectTestData.FindProjectAsync(firstApp, project.Id))?.Name.Value);
    }

    [Fact]
    public async Task A_rename_survives_another_change_of_the_project_at_the_same_moment()
    {
        // Arrange: both changes write the row of the project, but only one of them its name
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        await using var appWithRace = RaceInterceptor.AppWithRace(
            testOutputHelper,
            me,
            () => ProjectTestData.ClientOf(app).PutAsJsonAsync(
                $"/api/projects/{project.Id}/warranty",
                new { warranty = 35, version = project.WarrantyConcurrencyToken },
                TestContext.Current.CancellationToken));

        // Act
        var response = await PutAsync(appWithRace, project.Id, "Garden 2027", project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(("Garden 2027", 35), (stored?.Name.Value, stored?.Warranty.Value));
    }

    [Fact]
    public async Task Of_two_people_renaming_at_once_one_gets_409()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        await using var appWithRace = RaceInterceptor.AppWithRace(testOutputHelper, me, () => PutAsync(app, project.Id, "Theirs", project.ConcurrencyToken));

        // Act
        var response = await PutAsync(appWithRace, project.Id, "Mine", project.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ProjectErrorCodes.Changed, (await ProjectTestData.ReadProblemAsync(response)).Code);
        Assert.Equal("Theirs", (await ProjectTestData.FindProjectAsync(app, project.Id))?.Name.Value);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> PutAsync(TestedApp<Program> app, Guid id, string name, Guid version)
        => ProjectTestData.ClientOf(app).PutAsJsonAsync($"/api/projects/{id}/name", new { name, version }, TestContext.Current.CancellationToken);
}
