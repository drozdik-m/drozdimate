using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>PUT /api/projects/{projectId}/variants/{variantId}/modules/{moduleId}</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class IncludeModuleInVariantTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("M3", true, "V1: M1 M3")]
    [InlineData("M1", false, "V1:")]
    [InlineData("M1", true, "V1: M1")]
    [InlineData("M2", false, "V1: M1")]
    public async Task The_choice_is_stored_and_keeps_the_version_of_the_name(string module, bool isIncluded, string expected)
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectVariantModel>(await IncludeAsync(scenario, scenario[module].Id, isIncluded));

        // Assert
        Assert.Equal((scenario.Variant("V1").Id, scenario.Variant("V1").ConcurrencyToken), (model.Id, model.Version));
        await scenario.AssertStoredAsync(model);
        await scenario.AssertVariantsAsync(expected, "V2: M1 M2");
    }

    [Fact]
    public async Task An_unknown_module_and_one_of_another_project_get_400()
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);
        var foreign = await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me);

        // Act
        var unknown = await IncludeAsync(scenario, Guid.NewGuid(), isIncluded: true);
        var ofAnotherProject = await IncludeAsync(scenario, foreign.Id, isIncluded: true);

        // Assert
        await scenario.AssertRefusedAsync(unknown, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNotFound);
        await scenario.AssertRefusedAsync(ofAnotherProject, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNotFound);
    }

    [Fact]
    public async Task An_unknown_variant_gets_404_and_a_body_without_the_choice_400()
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/variants/{Guid.NewGuid()}/modules/{scenario["M1"].Id}", new { isIncluded = true });
        var missing = await scenario.SendAsync(HttpMethod.Put, $"/variants/{scenario.Variant("V1").Id}/modules/{scenario["M1"].Id}", new { });

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.BadRequest), (unknown.StatusCode, missing.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [InlineData("M3", "M3", "V1: M1 M3")]
    [InlineData("M2", "M3", "V1: M1 M2 M3")]
    public async Task Two_people_adding_modules_at_once_both_succeed(string theirs, string mine, string expected)
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => IncludeAsync(scenario, scenario[theirs].Id, isIncluded: true));

        // Act
        var response = await IncludeAsync(scenario, scenario[mine].Id, isIncluded: true, app);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertVariantsAsync(expected, "V2: M1 M2");
    }

    [Fact]
    public async Task A_module_that_is_deleted_at_once_gets_400()
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.DeleteModuleAsync("M3"));

        // Act
        var response = await IncludeAsync(scenario, scenario["M3"].Id, isIncluded: true, app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNotFound);
        await scenario.AssertVariantsAsync("V1: M1", "V2: M1 M2");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> IncludeAsync(VariantScenario scenario, Guid moduleId, bool isIncluded, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Put, $"/variants/{scenario.Variant("V1").Id}/modules/{moduleId}", new { isIncluded }, app: app);
}
