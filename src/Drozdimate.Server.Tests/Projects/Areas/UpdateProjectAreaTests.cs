using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects.Areas;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Areas;

/// <summary>
/// <c>PUT /api/projects/{projectId}/areas/{areaId}</c> (contracts/http-api.md of feature 004, test matrix row <c>UpdateProjectAreaTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class UpdateProjectAreaTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets an entry that breaks a value rule, with the code and field expected.
    /// </summary>
    public static TheoryData<string, string, int, string, string> BadContent => new()
    {
        { "   ", string.Empty, 0, ProjectAreaErrorCodes.NameEmpty, "Name" },
        { new string('n', ProjectAreaLimits.NameMaxLength + 1), string.Empty, 0, ProjectAreaErrorCodes.NameTooLong, "Name" },
        { "Design", new string('d', ProjectAreaLimits.DescriptionMaxLength + 1), 0, ProjectAreaErrorCodes.DescriptionTooLong, "Description" },
        { "Design", string.Empty, -1, ProjectAreaErrorCodes.ShareOutOfRange, "TargetWorkloadShare" },
        { "Design", string.Empty, 101, ProjectAreaErrorCodes.ShareOutOfRange, "TargetWorkloadShare" },
    };

    [Fact]
    public async Task All_three_fields_are_stored_and_only_this_area_gets_a_new_version()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Analysis", 40), ("Design", 60));
        var design = project.Areas.ElementAt(1);

        // Act
        var response = await PutAsync(app, project.Id, design.Id, "UX design", "Screens and flows.", 50, design.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        var saved = model.Items[1];
        Assert.Equal(("UX design", "Screens and flows.", 50, 2), (saved.Name, saved.Description, saved.TargetWorkloadShare, saved.Position));
        Assert.NotEqual(design.ConcurrencyToken, saved.Version);
        Assert.Equal(project.Areas.ElementAt(0).ConcurrencyToken, model.Items[0].Version);
        Assert.Equal(90, model.ShareTotal);

        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.NotNull(stored);
        var storedDesign = stored.Areas.ElementAt(1);
        Assert.Equal(("UX design", "Screens and flows.", 50), (storedDesign.Name.Value, storedDesign.Description.Value, storedDesign.TargetWorkloadShare.Value));
        Assert.Equal(saved.Version, storedDesign.ConcurrencyToken);
        Assert.NotEqual(project.AreasConcurrencyToken, stored.AreasConcurrencyToken);
        Assert.Equal(stored.AreasConcurrencyToken, model.Version);
        Assert.Equal(project.ConcurrencyToken, stored.ConcurrencyToken);
    }

    [Fact]
    public async Task An_area_may_change_the_letter_case_of_its_own_name()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("design", 100));
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, "Design", string.Empty, 100, area.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal("Design", stored!.Areas.ElementAt(0).Name.Value);
    }

    [Fact]
    public async Task Another_row_saves_with_its_original_version_after_a_neighbour_was_saved()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Analysis", 40), ("Design", 60));
        var (analysis, design) = (project.Areas.ElementAt(0), project.Areas.ElementAt(1));
        var first = await PutAsync(app, project.Id, analysis.Id, "Analysis", string.Empty, 30, analysis.ConcurrencyToken);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        // Act
        var response = await PutAsync(app, project.Id, design.Id, "Design", string.Empty, 70, design.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal([30, 70], stored!.Areas.Select(e => e.TargetWorkloadShare.Value));
    }

    [Fact]
    public async Task A_stale_area_version_gets_409_ProjectAreaChanged_and_nothing_is_stored()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));
        var area = project.Areas.ElementAt(0);
        var other = await PutAsync(app, project.Id, area.Id, "Design", "Saved by someone else.", 100, area.ConcurrencyToken);
        Assert.Equal(HttpStatusCode.OK, other.StatusCode);
        var before = await ProjectTestData.FindProjectAsync(app, project.Id);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, "Design", "Mine.", 90, area.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ProjectAreaErrorCodes.AreaChanged, (await ProjectTestData.ReadProblemAsync(response)).Code);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(("Saved by someone else.", 100), (stored!.Areas.ElementAt(0).Description.Value, stored.Areas.ElementAt(0).TargetWorkloadShare.Value));
        Assert.Equal(before!.AreasConcurrencyToken, stored.AreasConcurrencyToken);
    }

    [Theory]
    [InlineData("Analysis", "ANALYSIS")]
    [InlineData("Strasse", "Straße")] // Only the database takes these two for one name
    public async Task The_name_of_another_area_gets_400_ProjectAreaNameTaken(string existing, string name)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, (existing, 40), ("Design", 60));
        var design = project.Areas.ElementAt(1);

        // Act
        var response = await PutAsync(app, project.Id, design.Id, name, string.Empty, 60, design.ConcurrencyToken);

        // Assert
        await AssertRefusedAsync(app, project, response, ProjectAreaErrorCodes.NameTaken, "Name");
    }

    [Theory]
    [MemberData(nameof(BadContent))]
    public async Task A_bad_value_gets_400_with_its_code_and_field(string name, string description, int share, string code, string field)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, name, description, share, area.ConcurrencyToken);

        // Assert
        await AssertRefusedAsync(app, project, response, code, field);
    }

    [Fact]
    public async Task A_missing_version_gets_400()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, "UX design", string.Empty, 100, Guid.Empty);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal("Design", stored!.Areas.ElementAt(0).Name.Value);
    }

    [Fact]
    public async Task An_unknown_area_gets_404()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));

        // Act
        var response = await PutAsync(app, project.Id, Guid.NewGuid(), "Design", string.Empty, 100, Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task An_area_of_another_project_gets_404_and_stays_unchanged()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var mine = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));
        var other = await ProjectTestData.CreateProjectWithAreasAsync(app, "Orchard", me, ("Pruning", 100));
        var area = other.Areas.ElementAt(0);

        // Act
        var response = await PutAsync(app, mine.Id, area.Id, "Renamed", string.Empty, 100, area.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var stored = await ProjectTestData.FindProjectAsync(app, other.Id);
        Assert.Equal("Pruning", stored!.Areas.ElementAt(0).Name.Value);
    }

    [Fact]
    public async Task A_non_member_gets_404_and_the_area_stays_unchanged()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Not mine", owner, ("Design", 100));
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, "Renamed", string.Empty, 100, area.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal("Design", stored!.Areas.ElementAt(0).Name.Value);
    }

    [Fact]
    public async Task Of_two_people_saving_the_same_area_at_once_one_gets_409()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));
        var design = project.Areas.Single();
        await using var appWithRace = RaceInterceptor.AppWithRace(testOutputHelper, me, () => PutAsync(app, project.Id, design.Id, "Theirs", string.Empty, 100, design.ConcurrencyToken));

        // Act
        var response = await PutAsync(appWithRace, project.Id, design.Id, "Mine", string.Empty, 100, design.ConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ProjectAreaErrorCodes.AreaChanged, (await ProjectTestData.ReadProblemAsync(response)).Code);
        Assert.Equal("Theirs", (await ProjectTestData.FindProjectAsync(app, project.Id))!.Areas.Single().Name.Value);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> PutAsync(TestedApp<Program> app, Guid projectId, Guid areaId, string name, string description, int share, Guid version)
        => ProjectTestData.ClientOf(app).PutAsJsonAsync(
            $"/api/projects/{projectId}/areas/{areaId}",
            new UpdateProjectAreaRequest { Name = name, Description = description, TargetWorkloadShare = share, Version = version },
            TestContext.Current.CancellationToken);

    private static async Task AssertRefusedAsync(TestedApp<Program> app, Domain.Projects.Project project, HttpResponseMessage response, string code, string field)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, problem.Code);
        Assert.Equal([field], problem.Errors.Keys);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(project.Areas.Select(e => (e.Name.Value, e.ConcurrencyToken)), stored!.Areas.Select(e => (e.Name.Value, e.ConcurrencyToken)));
    }
}
