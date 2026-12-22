using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects.Areas;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Areas;

/// <summary>
/// <c>PUT /api/projects/{projectId}/areas/{areaId}/position</c> (contracts/http-api.md of feature 004, test matrix row <c>MoveProjectAreaTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class MoveProjectAreaTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private static readonly (string Name, int Share)[] FourAreas = [("Analysis", 25), ("Design", 25), ("Implementation", 25), ("Delivery", 25)];

    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets the changes another member could make before the move arrives.
    /// </summary>
    public static TheoryData<string> OtherChanges => new() { "add", "move", "save" };

    [Theory]
    [InlineData(1, 3, new[] { "Analysis", "Implementation", "Design", "Delivery" })]
    [InlineData(3, 2, new[] { "Analysis", "Delivery", "Design", "Implementation" })]
    [InlineData(2, 1, new[] { "Implementation", "Analysis", "Design", "Delivery" })]
    [InlineData(0, 4, new[] { "Design", "Implementation", "Delivery", "Analysis" })]
    public async Task The_area_moves_and_the_others_shift_without_new_area_versions(int index, int position, string[] order)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, FourAreas);
        var area = project.Areas.ElementAt(index);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, position, project.AreasConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(order, model.Items.Select(e => e.Name));
        Assert.Equal([1, 2, 3, 4], model.Items.Select(e => e.Position));

        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.NotNull(stored);
        Assert.Equal(order, stored.Areas.OrderBy(e => e.Position).Select(e => e.Name.Value));
        Assert.NotEqual(project.AreasConcurrencyToken, stored.AreasConcurrencyToken);
        Assert.Equal(stored.AreasConcurrencyToken, model.Version);
        Assert.Equal(
            project.Areas.Select(e => (e.Id, e.ConcurrencyToken)).OrderBy(e => e.Id),
            stored.Areas.Select(e => (e.Id, e.ConcurrencyToken)).OrderBy(e => e.Id));
        Assert.Equal(project.ConcurrencyToken, stored.ConcurrencyToken);
    }

    [Fact]
    public async Task Moving_to_the_current_position_changes_nothing()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, FourAreas);
        var area = project.Areas.ElementAt(1);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, 2, project.AreasConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(FourAreas.Select(e => e.Name), model.Items.Select(e => e.Name));
        Assert.Equal(project.AreasConcurrencyToken, model.Version);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(project.AreasConcurrencyToken, stored!.AreasConcurrencyToken);
    }

    [Fact]
    public async Task The_only_area_stays_at_position_1()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, ("Everything", 100));
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, 1, project.AreasConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectAreasModel>(TestContext.Current.CancellationToken);
        Assert.Equal(1, Assert.Single(model!.Items).Position);
    }

    [Theory]
    [MemberData(nameof(OtherChanges))]
    public async Task A_stale_list_version_gets_409_ProjectAreasChanged_and_the_order_stays(string otherChange)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, FourAreas);
        var client = ProjectTestData.ClientOf(app);
        var (first, last) = (project.Areas.ElementAt(0), project.Areas.ElementAt(3));
        var other = otherChange switch
        {
            "add" => await client.PostAsJsonAsync(
                $"/api/projects/{project.Id}/areas",
                new ProjectAreaContentRequest { Name = "Support", Description = string.Empty, TargetWorkloadShare = 0 },
                TestContext.Current.CancellationToken),
            "move" => await PutAsync(app, project.Id, last.Id, 1, project.AreasConcurrencyToken),
            _ => await client.PutAsJsonAsync(
                $"/api/projects/{project.Id}/areas/{last.Id}",
                new UpdateProjectAreaRequest { Name = "Delivery", Description = "Edited.", TargetWorkloadShare = 25, Version = last.ConcurrencyToken },
                TestContext.Current.CancellationToken),
        };
        Assert.Equal(HttpStatusCode.OK, other.StatusCode);
        var before = await ProjectTestData.FindProjectAsync(app, project.Id);

        // Act
        var response = await PutAsync(app, project.Id, first.Id, 3, project.AreasConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ProjectAreaErrorCodes.AreasChanged, (await ProjectTestData.ReadProblemAsync(response)).Code);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(before!.Areas.Select(e => (e.Id, e.Position)), stored!.Areas.Select(e => (e.Id, e.Position)));
        Assert.Equal(before.AreasConcurrencyToken, stored.AreasConcurrencyToken);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(5)]
    public async Task A_position_outside_the_list_gets_400_ProjectAreaPositionOutOfRange(int position)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, FourAreas);
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, position, project.AreasConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(ProjectAreaErrorCodes.PositionOutOfRange, problem.Code);
        Assert.Equal(["Position"], problem.Errors.Keys);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(project.AreasConcurrencyToken, stored!.AreasConcurrencyToken);
    }

    [Fact]
    public async Task A_missing_version_gets_400()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, FourAreas);
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, 2, Guid.Empty);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(project.AreasConcurrencyToken, stored!.AreasConcurrencyToken);
    }

    [Fact]
    public async Task An_unknown_area_gets_404()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Garden", me, FourAreas);

        // Act
        var response = await PutAsync(app, project.Id, Guid.NewGuid(), 1, project.AreasConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task A_non_member_gets_404_and_the_order_stays()
    {
        // Arrange
        var owner = await _data.CreateUserAsync();
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithAreasAsync(app, "Not mine", owner, FourAreas);
        var area = project.Areas.ElementAt(0);

        // Act
        var response = await PutAsync(app, project.Id, area.Id, 4, project.AreasConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var stored = await ProjectTestData.FindProjectAsync(app, project.Id);
        Assert.Equal(project.AreasConcurrencyToken, stored!.AreasConcurrencyToken);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> PutAsync(TestedApp<Program> app, Guid projectId, Guid areaId, int position, Guid version)
        => ProjectTestData.ClientOf(app).PutAsJsonAsync(
            $"/api/projects/{projectId}/areas/{areaId}/position",
            new MoveProjectAreaRequest { Position = position, Version = version },
            TestContext.Current.CancellationToken);
}
