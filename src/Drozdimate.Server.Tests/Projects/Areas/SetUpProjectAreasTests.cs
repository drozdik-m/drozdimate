using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects.Areas;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Areas;

/// <summary>
/// <c>POST /api/projects/{projectId}/areas/setup</c> (contracts/http-api.md of feature 004, test matrix row <c>SetUpProjectAreasTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class SetUpProjectAreasTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private const string ImplementationDescription = "Building the solution: development, code review and the developers' own testing.";

    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets the content of the two templates the front end offers (FR-021).
    /// </summary>
    public static TheoryData<string> Templates => new() { "Full Software Development", "Only Implementation" };

    /// <summary>
    /// Gets one entry that breaks a value rule, its index and the code and field expected.
    /// </summary>
    public static TheoryData<int, string, string, int, string, string> BadValues => new()
    {
        { 1, "   ", string.Empty, 10, ProjectAreaErrorCodes.NameEmpty, "Name" },
        { 1, new string('a', ProjectAreaLimits.NameMaxLength + 1), string.Empty, 10, ProjectAreaErrorCodes.NameTooLong, "Name" },
        { 2, "Delivery", new string('a', ProjectAreaLimits.DescriptionMaxLength + 1), 10, ProjectAreaErrorCodes.DescriptionTooLong, "Description" },
        { 0, "Analysis", string.Empty, -1, ProjectAreaErrorCodes.ShareOutOfRange, "TargetWorkloadShare" },
        { 2, "Delivery", string.Empty, 101, ProjectAreaErrorCodes.ShareOutOfRange, "TargetWorkloadShare" },
    };

    [Theory]
    [MemberData(nameof(Templates))]
    public async Task A_template_is_stored_in_order_with_a_total_of_100(string template)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var areas = TemplateAreas(template);

        // Act
        var response = await PostAsync(app, project.Id, areas);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(areas.Select(e => (e.Name, e.Description, e.TargetWorkloadShare)), model.Items.Select(e => (e.Name, e.Description, e.TargetWorkloadShare)));
        Assert.Equal(Enumerable.Range(1, areas.Length), model.Items.Select(e => e.Position));
        Assert.Equal(100, model.ShareTotal);
        Assert.True(model.SharesComplete);

        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.NotNull(stored);
        Assert.NotEqual(project.AreasConcurrencyToken, stored.AreasConcurrencyToken);
        Assert.Equal(stored.AreasConcurrencyToken, model.Version);
        Assert.Equal(model.Items.Select(e => (e.Id, e.Name, e.Position, e.Version)), stored.Areas.Select(e => (e.Id, e.Name.Value, e.Position, e.ConcurrencyToken)));
        Assert.Equal(project.ConcurrencyToken, stored.ConcurrencyToken);
    }

    [Fact]
    public async Task Twenty_areas_are_stored()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var areas = Numbered(ProjectAreaLimits.MaxAreas);

        // Act
        var response = await PostAsync(app, project.Id, areas);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(ProjectAreaLimits.MaxAreas, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task One_area_at_100_percent_is_complete()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PostAsync(app, project.Id, [Area("Everything", 100)]);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(100, Assert.Single(model.Items).TargetWorkloadShare);
        Assert.True(model.SharesComplete);
    }

    [Fact]
    public async Task A_project_with_areas_gets_409_and_nothing_is_added()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Design", 100));

        // Act
        var response = await PostAsync(app, project.Id, TemplateAreas("Only Implementation"));

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ProjectAreaErrorCodes.AreasNotEmpty, (await ProjectTestData.ReadProblemAsync(response)).Code);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.NotNull(stored);
        Assert.Equal(["Design"], stored.Areas.Select(e => e.Name.Value));
        Assert.Equal(project.AreasConcurrencyToken, stored.AreasConcurrencyToken);
    }

    [Fact]
    public async Task An_empty_list_gets_400_ProjectAreasRequired()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PostAsync(app, project.Id, []);

        // Assert
        await AssertRefusedAsync(app, project.Id, response, ProjectAreaErrorCodes.AreasRequired, field: null);
    }

    [Fact]
    public async Task Twenty_one_areas_get_400_ProjectAreaLimitReached()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PostAsync(app, project.Id, Numbered(ProjectAreaLimits.MaxAreas + 1));

        // Assert
        await AssertRefusedAsync(app, project.Id, response, ProjectAreaErrorCodes.LimitReached, field: null);
    }

    [Fact]
    public async Task Two_names_that_only_the_database_takes_for_one_get_400_ProjectAreaNameTaken()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PostAsync(app, project.Id, [Area("Strasse", 50), Area("Straße", 50)]);

        // Assert: the database does not tell which entry it refused
        await AssertRefusedAsync(app, project.Id, response, ProjectAreaErrorCodes.NameTaken, "Name");
    }

    [Fact]
    public async Task Two_names_that_differ_only_in_case_get_400_ProjectAreaNameTaken_on_the_second()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PostAsync(app, project.Id, [Area("Design", 50), Area("Analysis", 0), Area("DESIGN", 50)]);

        // Assert
        await AssertRefusedAsync(app, project.Id, response, ProjectAreaErrorCodes.NameTaken, "Areas[2].Name");
    }

    [Theory]
    [MemberData(nameof(BadValues))]
    public async Task A_bad_value_gets_400_under_the_entry_index_and_nothing_is_stored(int index, string name, string description, int share, string code, string field)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        ProjectAreaContentRequest[] areas = [Area("Analysis", 40), Area("Design", 30), Area("Delivery", 30)];
        areas[index] = new ProjectAreaContentRequest { Name = name, Description = description, TargetWorkloadShare = share };

        // Act
        var response = await PostAsync(app, project.Id, areas);

        // Assert
        await AssertRefusedAsync(app, project.Id, response, code, $"Areas[{index}].{field}");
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
            $"/api/projects/{project.Id}/areas/setup",
            new { areas = new[] { new { name = "Everything", description = string.Empty, targetWorkloadShare = 12.5 } } },
            TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(0, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task A_missing_list_gets_400()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await ProjectTestData.ClientOf(app).PostAsJsonAsync($"/api/projects/{project.Id}/areas/setup", new { areas = (object?)null }, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(0, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task A_non_member_gets_404_and_nothing_is_stored()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Not mine", owner);

        // Act
        var response = await PostAsync(app, project.Id, TemplateAreas("Only Implementation"));

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(0, await ProjectTestData.CountAreasAsync(app, project.Id));
    }

    [Fact]
    public async Task An_unknown_project_gets_404()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await PostAsync(app, Guid.NewGuid(), TemplateAreas("Only Implementation"));

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static ProjectAreaContentRequest Area(string name, int share, string description = "")
        => new() { Name = name, Description = description, TargetWorkloadShare = share };

    private static ProjectAreaContentRequest[] Numbered(int count)
        => [.. Enumerable.Range(1, count).Select(i => Area($"Area {i}", i == 1 ? 100 : 0))];

    private static ProjectAreaContentRequest[] TemplateAreas(string template) => template switch
    {
        "Full Software Development" =>
        [
            Area("Analysis", 15, "Gathering and refining requirements, analysing the current state and the domain, and agreeing the scope with the client."),
            Area("Design", 10, "Solution architecture, technical design, user interface and user experience design."),
            Area("Implementation", 55, ImplementationDescription),
            Area("Project management", 10, "Planning, coordination, communication with the client, reporting and risk management."),
            Area("Delivery", 10, "Testing, deployment, release, documentation and handover to the client."),
            Area("Others", 0, "Work that fits none of the other areas."),
        ],
        "Only Implementation" =>
        [
            Area("Implementation", 100, ImplementationDescription),
            Area("Others", 0, "Everything else needed to finish the work: coordination, testing, deployment."),
        ],
        _ => throw new ArgumentOutOfRangeException(nameof(template), template, "Unknown template."),
    };

    private static Task<HttpResponseMessage> PostAsync(TestedApp<Program> app, Guid projectId, ProjectAreaContentRequest[] areas)
        => ProjectTestData.ClientOf(app).PostAsJsonAsync($"/api/projects/{projectId}/areas/setup", new SetUpProjectAreasRequest { Areas = areas }, TestContext.Current.CancellationToken);

    private static async Task AssertRefusedAsync(TestedApp<Program> app, Guid projectId, HttpResponseMessage response, string code, string? field)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, problem.Code);
        if (field is not null)
        {
            Assert.Equal([field], problem.Errors.Keys);
        }

        Assert.Equal(0, await ProjectTestData.CountAreasAsync(app, projectId));
    }
}
