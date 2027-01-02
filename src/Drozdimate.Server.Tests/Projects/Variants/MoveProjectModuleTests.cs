using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>PUT /api/projects/{projectId}/modules/{moduleId}/place</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class MoveProjectModuleTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("M1", "M3", "M2 M3 M1")]
    [InlineData("M1", "M2", "M2 M1 M3")]
    [InlineData("M3", null, "M3 M1 M2")]
    [InlineData("M3", "M1", "M1 M3 M2")]
    [InlineData("M2", "M1", "M1 M2 M3")]
    public async Task The_new_order_is_stored(string module, string? after, string expected)
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2", "M3"]);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectModuleModel>(await MoveAsync(scenario, module, after is not null ? scenario[after].Id : null));

        // Assert: nobody's edit of a module is refused because of a move
        Assert.Equal((scenario[module].Id, scenario[module].ConcurrencyToken), (model.Id, model.Version));
        await scenario.AssertStoredAsync(model);
        await scenario.AssertModulesAsync(expected.Split(' '));
        Assert.Equal(
            (scenario.Project.VariantPlan?.Modules ?? []).Select(e => e.ConcurrencyToken).Order(),
            (await scenario.ReadPlanAsync()).Modules.Select(e => e.ConcurrencyToken).Order());
    }

    [Fact]
    public async Task A_missing_neighbor_gets_409()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2"]);
        var foreign = await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me);

        // Act
        var unknown = await MoveAsync(scenario, "M1", Guid.NewGuid());
        var ofAnotherProject = await MoveAsync(scenario, "M1", foreign.Id);

        // Assert
        await scenario.AssertRefusedAsync(unknown, HttpStatusCode.Conflict, ProjectVariantErrorCodes.ModuleMoveTargetChanged);
        await scenario.AssertRefusedAsync(ofAnotherProject, HttpStatusCode.Conflict, ProjectVariantErrorCodes.ModuleMoveTargetChanged);
    }

    [Fact]
    public async Task An_unknown_module_gets_404_and_a_body_without_the_neighbor_400()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2"]);

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/modules/{Guid.NewGuid()}/place", new { afterModuleId = scenario["M2"].Id });
        var missing = await scenario.SendAsync(HttpMethod.Put, $"/modules/{scenario["M2"].Id}/place", new { });

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.BadRequest), (unknown.StatusCode, missing.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task Two_moves_at_once_leave_no_gap()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2", "M3"]);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => MoveAsync(scenario, "M3", null));

        // Act
        var response = await MoveAsync(scenario, "M1", scenario["M2"].Id, app);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertModulesAsync("M3", "M2", "M1");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> MoveAsync(VariantScenario scenario, string module, Guid? afterModuleId, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Put, $"/modules/{scenario[module].Id}/place", new { afterModuleId }, app: app);
}
