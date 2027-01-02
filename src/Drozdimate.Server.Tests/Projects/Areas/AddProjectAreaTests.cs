using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects.Areas;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Areas;

/// <summary>
/// <c>POST /api/projects/{projectId}/areas</c> (contracts/http-api.md of feature 004, test matrix row <c>AddProjectAreaTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AddProjectAreaTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets content the rules allow at their limits, and the name the area gets.
    /// </summary>
    public static TheoryData<string, string, int, string> AllowedContent => new()
    {
        { new string('n', ProjectAreaLimits.NameMaxLength), string.Empty, 0, new string('n', ProjectAreaLimits.NameMaxLength) },
        { "Support", new string('d', ProjectAreaLimits.DescriptionMaxLength), 100, "Support" },
        { "  Support  ", "Help after go-live.", 5, "Support" },
        { "Návrh a údržba 设计 🎨", "Česky, 中文, emoji 🎨", 5, "Návrh a údržba 设计 🎨" },
        { "<script>alert(1)</script>", "<b>bold</b> & <i>more</i>", 5, "<script>alert(1)</script>" },
    };

    /// <summary>
    /// Gets an entry that breaks a value rule, with the code and field expected.
    /// </summary>
    public static TheoryData<string, string, int, string, string> BadContent => new()
    {
        { "   ", string.Empty, 0, ProjectAreaErrorCodes.NameEmpty, "Name" },
        { new string('n', ProjectAreaLimits.NameMaxLength + 1), string.Empty, 0, ProjectAreaErrorCodes.NameTooLong, "Name" },
        { "Support", new string('d', ProjectAreaLimits.DescriptionMaxLength + 1), 0, ProjectAreaErrorCodes.DescriptionTooLong, "Description" },
        { "Support", string.Empty, -1, ProjectAreaErrorCodes.ShareOutOfRange, "TargetWorkloadShare" },
        { "Support", string.Empty, 101, ProjectAreaErrorCodes.ShareOutOfRange, "TargetWorkloadShare" },
    };

    [Fact]
    public async Task The_area_is_appended_last_and_only_the_list_version_changes()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Analysis", 40), ("Design", 60));

        // Act
        var response = await PostAsync(app, project.Id, "Support", "Help after go-live.", 0);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(["Analysis", "Design", "Support"], model.Items.Select(e => e.Name));
        Assert.Equal([1, 2, 3], model.Items.Select(e => e.Position));
        var added = model.Items[^1];
        Assert.Equal("Help after go-live.", added.Description);
        Assert.Equal(0, added.TargetWorkloadShare);

        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.NotNull(stored);
        Assert.Equal(model.Items.Select(e => (e.Id, e.Name, e.Position, e.Version)), stored.Areas.Select(e => (e.Id, e.Name.Value, e.Position, e.ConcurrencyToken)));
        Assert.NotEqual(project.AreasConcurrencyToken, stored.AreasConcurrencyToken);
        Assert.Equal(stored.AreasConcurrencyToken, model.Version);
        Assert.Equal(project.ConcurrencyToken, stored.ConcurrencyToken);
        Assert.Equal(project.Areas.Select(e => e.ConcurrencyToken), stored.Areas.Take(2).Select(e => e.ConcurrencyToken));
    }

    [Theory]
    [MemberData(nameof(AllowedContent))]
    public async Task Content_within_the_rules_is_stored_exactly(string name, string description, int share, string storedName)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PostAsync(app, project.Id, name, description, share);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        var area = Assert.Single(model.Items);
        Assert.Equal((storedName, description, share), (area.Name, area.Description, area.TargetWorkloadShare));

        var stored = Assert.Single((await ProjectTestData.FindProjectAsync(app, project.Id))!.Areas);
        Assert.Equal((storedName, description, share), (stored.Name.Value, stored.Description.Value, stored.TargetWorkloadShare.Value));
    }

    [Fact]
    public async Task The_twentieth_area_is_added()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, Numbered(ProjectAreaLimits.MaxAreas - 1));

        // Act
        var response = await PostAsync(app, project.Id, "Last", string.Empty, 0);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(ProjectAreaLimits.MaxAreas, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task The_twenty_first_area_gets_400_ProjectAreaLimitReached()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, Numbered(ProjectAreaLimits.MaxAreas));

        // Act
        var response = await PostAsync(app, project.Id, "One more", string.Empty, 0);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(ProjectAreaErrorCodes.LimitReached, problem.Code);
        Assert.Equal(ProjectAreaLimits.MaxAreas, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Theory]
    [InlineData("Design", "design")]
    [InlineData("Design", "DESIGN")]
    [InlineData("Design", "Ｄｅｓｉｇｎ")]
    [InlineData("Strasse", "Straße")] // Only the database takes these two for one name
    public async Task A_name_in_use_gets_400_ProjectAreaNameTaken(string existing, string name)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, (existing, 100));

        // Act
        var response = await PostAsync(app, project.Id, name, string.Empty, 0);

        // Assert
        await AssertRefusedAsync(app, project.Id, response, ProjectAreaErrorCodes.NameTaken, "Name", expectedCount: 1);
    }

    [Theory]
    [MemberData(nameof(BadContent))]
    public async Task A_bad_value_gets_400_with_its_code_and_field(string name, string description, int share, string code, string field)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PostAsync(app, project.Id, name, description, share);

        // Assert
        await AssertRefusedAsync(app, project.Id, response, code, field, expectedCount: 0);
    }

    [Fact]
    public async Task A_share_that_is_not_a_whole_number_gets_400()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await ProjectTestData.ClientOf(app).PostAsJsonAsync(
            $"/api/projects/{project.Id}/areas",
            new { name = "Support", description = string.Empty, targetWorkloadShare = 12.5 },
            TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(0, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task A_non_member_gets_404_and_nothing_is_added()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Not mine", owner);

        // Act
        var response = await PostAsync(app, project.Id, "Support", string.Empty, 0);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(0, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task Two_people_adding_at_once_both_succeed()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        await using var appWithRace = RaceInterceptor.AppWithRace(testOutputHelper, me, () => PostAsync(app, project.Id, "Theirs", string.Empty, 0));

        // Act
        var response = await PostAsync(appWithRace, project.Id, "Mine", string.Empty, 0);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal([(1, "Theirs"), (2, "Mine")], stored!.Areas.Select(e => (e.Position, e.Name.Value)));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static (string Name, int Share)[] Numbered(int count)
        => [.. Enumerable.Range(1, count).Select(i => ($"Area {i}", i == 1 ? 100 : 0))];

    private static Task<HttpResponseMessage> PostAsync(TestedApp<Program> app, Guid projectId, string name, string description, int share)
        => ProjectTestData.ClientOf(app).PostAsJsonAsync(
            $"/api/projects/{projectId}/areas",
            new ProjectAreaContentRequest { Name = name, Description = description, TargetWorkloadShare = share },
            TestContext.Current.CancellationToken);

    private static async Task AssertRefusedAsync(TestedApp<Program> app, Guid projectId, HttpResponseMessage response, string code, string field, int expectedCount)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, problem.Code);
        Assert.Equal([field], problem.Errors.Keys);
        Assert.Equal(expectedCount, await ProjectTestData.CountAreasAsync(app, projectId));
    }
}
