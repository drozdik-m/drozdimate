using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>DELETE /api/projects/{projectId}/modules/{moduleId}</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DeleteProjectModuleTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private const string Agreed = "?workItems=2&risks=2&boundaries=1";

    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_entries_and_variants_stay_without_the_module()
    {
        // Arrange: M1 is at the branch "Plan" with two leaves, at a risk, at a boundary and, through "Build", at no other risk
        await using var scenario = await CreateAsync();

        // Act
        var response = await scenario.DeleteModuleAsync("M1", "?workItems=2&risks=1&boundaries=1");

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        await scenario.AssertModulesAsync("M2", "M3");
        var project = await ProjectTestData.FindProjectWithModulesAsync(scenario.App, scenario.Project.Id);
        Assert.Equal(
            ["Build", "Draw", "Plan", "Sketch"],
            project?.WorkBreakdown?.Items.Select(e => e.Name.Value).Order());
        Assert.Equal([scenario["M2"].Id], project?.WorkBreakdown?.Items.Where(e => e.ModuleId is not null).Select(e => e.ModuleId!.Value));
        Assert.Equal([null, null], project?.RiskList?.Risks.Select(e => e.ModuleId));
        Assert.Null(Assert.Single(project?.BoundaryList?.Boundaries ?? []).ModuleId);
        Assert.Equal([scenario["M2"].Id], Assert.Single((await scenario.ReadPlanAsync()).Variants).ModuleIds);
    }

    [Theory]
    [InlineData("?workItems=1&risks=1&boundaries=1")]
    [InlineData("?workItems=2&risks=0&boundaries=1")]
    [InlineData("?workItems=2&risks=1&boundaries=0")]
    public async Task More_entries_than_agreed_to_get_409(string counts)
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var response = await scenario.DeleteModuleAsync("M1", counts);

        // Assert
        await scenario.AssertRefusedAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.ModuleEntriesChanged);
    }

    [Fact]
    public async Task Fewer_entries_than_agreed_to_are_fine()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var response = await scenario.DeleteModuleAsync("M3", Agreed);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        await scenario.AssertModulesAsync("M1", "M2");
    }

    [Theory]
    [InlineData("")]
    [InlineData("?risks=1&boundaries=1")]
    [InlineData("?workItems=2&boundaries=1")]
    [InlineData("?workItems=2&risks=1")]
    [InlineData("?workItems=many&risks=1&boundaries=1")]
    public async Task A_missing_or_malformed_number_gets_400(string counts)
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var response = await scenario.DeleteModuleAsync("M1", counts);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_module_and_one_of_another_project_get_404()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var foreign = await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me);

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Delete, $"/modules/{Guid.NewGuid()}{Agreed}");
        var ofAnotherProject = await scenario.SendAsync(HttpMethod.Delete, $"/modules/{foreign.Id}{Agreed}");

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.NotFound), (unknown.StatusCode, ofAnotherProject.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_entry_assigned_meanwhile_stops_the_delete()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => AssignBuildAsync(scenario));

        // Act
        var response = await scenario.DeleteModuleAsync("M1", app: app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.ModuleEntriesChanged);
        await scenario.AssertModulesAsync("M1");
    }

    [Fact]
    public async Task A_module_deleted_meanwhile_cannot_be_assigned()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.DeleteModuleAsync("M1"));

        // Act
        var response = await AssignBuildAsync(scenario, app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNotFound);
        await scenario.AssertModulesAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> AssignBuildAsync(VariantScenario scenario, TestedApp<Program>? app = null)
        => scenario.SendAsync(
            HttpMethod.Put,
            $"/work-items/{scenario.WorkItem("Build").Id}/module",
            new { moduleId = scenario["M1"].Id, version = scenario.WorkItem("Build").ModuleConcurrencyToken },
            app: app);

    private Task<VariantScenario> CreateAsync() => VariantScenario.CreateAsync(_data, ["M1", "M2", "M3"], project =>
    {
        ProjectTestData.Assign(project, "M1", "Plan", "Storm", "No pool");
        ProjectTestData.Assign(project, "M2", "Build");
        ProjectTestData.AddVariant(project, "Basic", "M1", "M2");
    });
}
