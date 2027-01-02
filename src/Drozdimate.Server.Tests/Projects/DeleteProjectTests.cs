using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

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

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Deletes_the_work_items_with_the_project(bool directly)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "  A1a", "B"], ["C", " C1"]);
        var context = scenario.App.GetScopedService<AppDomainContext>();
        var id = scenario.Project.Id;

        // Act: through the API, and with one SQL statement, which relies on the cascade of the database alone
        if (directly)
        {
            await ProjectTestData.DeleteWithOneStatementAsync(context, id);
        }
        else
        {
            Assert.Equal(HttpStatusCode.NoContent, (await DeleteAsync(scenario.App, id)).StatusCode);
        }

        // Assert
        var itemIds = new[] { "A", "A1", "A1a", "B", "C", "C1" }.Select(e => scenario[e].Id).ToList();
        Assert.Null(await ProjectTestData.FindProjectAsync(scenario.App, id));
        Assert.False(await context.Set<ProjectWorkItem>().AnyAsync(e => itemIds.Contains(e.Id), TestContext.Current.CancellationToken));
        Assert.False(await context.Set<WorkBreakdown>().IgnoreAutoIncludes().AnyAsync(e => EF.Property<Guid>(e, "ProjectId") == id, TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Deletes_the_documents_with_the_project(bool directly)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithDocumentsAsync(app, "Garden", me, ("Brief", ProjectDocumentState.Current), ("Requirements", ProjectDocumentState.Outdated));
        var documentIds = project.Documents?.Select(e => e.Id).ToList() ?? [];
        var context = app.GetScopedService<AppDomainContext>();
        Assert.Equal(2, await ProjectTestData.CountContentsAsync(app, documentIds));

        // Act: through the API, and with one SQL statement, which relies on the cascade of the database alone
        if (directly)
        {
            await ProjectTestData.DeleteWithOneStatementAsync(context, project.Id);
        }
        else
        {
            Assert.Equal(HttpStatusCode.NoContent, (await DeleteAsync(app, project.Id)).StatusCode);
        }

        // Assert
        Assert.Null(await ProjectTestData.FindProjectAsync(app, project.Id));
        Assert.False(await context.Set<ProjectDocument>().AnyAsync(e => documentIds.Contains(e.Id), TestContext.Current.CancellationToken));
        Assert.Equal(0, await ProjectTestData.CountContentsAsync(app, documentIds));
    }

    [Fact]
    public async Task Deletes_the_boundaries_with_the_project()
    {
        // Arrange: ProjectBoundaryMappingTests covers the cascade of the database alone
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithBoundariesAsync(
            app,
            "Garden",
            me,
            new TestBoundary(BoundaryType.Constraint, "Runs in Azure", Source: "Brief"),
            new TestBoundary(BoundaryType.Exclusion, "No native app"));
        var boundaryIds = project.BoundaryList?.Boundaries.Select(e => e.Id).ToList() ?? [];
        Assert.Equal(2, await ProjectTestData.CountBoundariesAsync(app, boundaryIds));

        // Act
        var response = await DeleteAsync(app, project.Id);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await ProjectTestData.FindProjectAsync(app, project.Id));
        Assert.Equal(0, await ProjectTestData.CountBoundariesAsync(app, boundaryIds));
    }

    [Fact]
    public async Task Deletes_the_risks_with_the_project()
    {
        // Arrange: ProjectRiskMappingTests covers linked risks and the cascade of the database alone
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectWithRisksAsync(app, "Garden", me, new TestRisk("Someone may leave"), new TestRisk("The cloud may change", "Why"));
        var riskIds = project.RiskList?.Risks.Select(e => e.Id).ToList() ?? [];
        Assert.Equal(2, await ProjectTestData.CountRisksAsync(app, riskIds));

        // Act
        var response = await DeleteAsync(app, project.Id);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(0, await ProjectTestData.CountRisksAsync(app, riskIds));
    }

    [Theory]
    [InlineData("FROM [projects].[Project]")]
    [InlineData("DELETE FROM [projects].[Project]")]
    public async Task A_delete_survives_two_deadlocks(string sql)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"], ["B"]);
        var interceptor = new DeadlockInterceptor(sql, deadlocks: 2);
        await using var app = new ServerAppBuilder(testOutputHelper)
            .WithSession([AppRoles.User], scenario.Me)
            .WithServices(services => services.ConfigureDbContext<AppDomainContext>(options => options.AddInterceptors(interceptor)))
            .Build();

        // Act
        var response = await DeleteAsync(app, scenario.Project.Id);

        // Assert
        Assert.Equal(2, interceptor.Thrown);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await ProjectTestData.FindProjectAsync(scenario.App, scenario.Project.Id));
    }

    [Fact]
    public async Task A_delete_survives_a_change_at_the_same_moment()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        await using var appWithRace = RaceInterceptor.AppWithRace(
            testOutputHelper,
            me,
            () => ProjectTestData.ClientOf(app).PutAsJsonAsync($"/api/projects/{project.Id}/name", new { name = "Renamed", version = project.ConcurrencyToken }, TestContext.Current.CancellationToken));

        // Act
        var response = await DeleteAsync(appWithRace, project.Id);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(await ProjectTestData.FindProjectAsync(app, project.Id));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DeleteAsync(TestedApp<Program> app, Guid id)
        => ProjectTestData.ClientOf(app).DeleteAsync($"/api/projects/{id}", TestContext.Current.CancellationToken);
}
