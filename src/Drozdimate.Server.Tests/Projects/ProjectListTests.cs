using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// <c>GET /api/projects</c> (contracts/http-api.md, test matrix row <c>ProjectListTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectListTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Lists_only_the_callers_projects()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        var someoneElse = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var mine = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        await ProjectTestData.CreateProjectAsync(app, "Not mine", someoneElse);

        // Act
        var list = await GetListAsync(app);

        // Assert
        var item = Assert.Single(list);
        Assert.Equal(mine.Id, item.Id);
        Assert.Equal("Garden", item.Name);
    }

    [Fact]
    public async Task No_projects_gives_an_empty_list()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var list = await GetListAsync(app);

        // Assert
        Assert.Empty(list);
    }

    [Fact]
    public async Task Order_ignores_case()
    {
        // Arrange: stored out of order
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        await ProjectTestData.CreateProjectAsync(app, "gamma", me);
        await ProjectTestData.CreateProjectAsync(app, "Beta", me);
        await ProjectTestData.CreateProjectAsync(app, "alpha", me);

        // Act
        var list = await GetListAsync(app);

        // Assert
        Assert.Equal(["alpha", "Beta", "gamma"], list.Select(e => e.Name));
    }

    [Fact]
    public async Task Duplicate_names_are_both_listed_in_a_stable_order()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var first = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var second = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var list = await GetListAsync(app);
        var again = await GetListAsync(app);

        // Assert: the id breaks the tie; SQL Server orders uniqueidentifier by its own byte order, not .NET's
        Assert.Equal(new[] { first.Id, second.Id }.Order(), list.Select(e => e.Id).Order());
        Assert.Equal(list.Select(e => e.Id), again.Select(e => e.Id));
    }

    [Fact]
    public async Task Shared_project_is_listed_for_both_members()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        var partner = await _data.CreateUserAsync();
        Guid shared;
        await using (var setup = _data.AppFor(me))
        {
            shared = (await ProjectTestData.CreateProjectAsync(setup, "Shared garden", me, partner)).Id;
        }

        // Act
        IReadOnlyList<ProjectListModel> mine, theirs;
        await using (var app = _data.AppFor(me))
        {
            mine = await GetListAsync(app);
        }

        await using (var app = _data.AppFor(partner))
        {
            theirs = await GetListAsync(app);
        }

        // Assert
        Assert.Equal(shared, Assert.Single(mine).Id);
        Assert.Equal(shared, Assert.Single(theirs).Id);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task<IReadOnlyList<ProjectListModel>> GetListAsync(MartinDrozdik.DDD.Testing.TestedApp<Program> app)
    {
        var list = await ProjectTestData.ClientOf(app).GetFromJsonAsync<List<ProjectListModel>>("/api/projects", TestContext.Current.CancellationToken);
        Assert.NotNull(list);
        return list;
    }
}
