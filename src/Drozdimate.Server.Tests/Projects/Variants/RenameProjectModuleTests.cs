using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>PUT /api/projects/{projectId}/modules/{moduleId}/name</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RenameProjectModuleTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("Online payments")]
    [InlineData("m1")]
    public async Task The_name_is_stored_with_a_new_version(string name)
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2"]);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectModuleModel>(await scenario.PutModuleAsync("M1", "name", $" {name} "));

        // Assert
        Assert.Equal((scenario["M1"].Id, name), (model.Id, model.Name));
        Assert.NotEqual(scenario["M1"].ConcurrencyToken, model.Version);
        await scenario.AssertStoredAsync(model);
        await scenario.AssertModulesAsync(name, "M2");
    }

    [Theory]
    [InlineData(" ", ProjectVariantErrorCodes.ModuleNameEmpty)]
    [InlineData(null, ProjectVariantErrorCodes.ModuleNameTooLong)]
    [InlineData("m2", ProjectVariantErrorCodes.ModuleNameTaken)]
    [InlineData("\uff2d2", ProjectVariantErrorCodes.ModuleNameTaken)]
    public async Task An_invalid_or_taken_name_gets_400(string? name, string code)
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2"]);

        // Act
        var response = await scenario.PutModuleAsync("M1", "name", name ?? new string('n', ProjectModuleLimits.NameMaxLength + 1));

        // Assert
        await scenario.AssertRefusedAsync(response, HttpStatusCode.BadRequest, code);
    }

    [Fact]
    public async Task An_old_version_an_unknown_module_and_a_missing_name_are_refused()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);

        // Act and assert
        await scenario.AssertGuardedAsync("name", "Renamed");
    }

    [Fact]
    public async Task Of_two_people_renaming_at_once_one_gets_409()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.PutModuleAsync("M1", "name", "Theirs"));

        // Act
        var response = await scenario.PutModuleAsync("M1", "name", "Mine", app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.ModuleChanged);
        await scenario.AssertModulesAsync("Theirs");
    }

    [Fact]
    public async Task Of_two_modules_given_the_same_name_at_once_one_keeps_its_own()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2"]);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.PutModuleAsync("M2", "name", "New"));

        // Act
        var response = await scenario.PutModuleAsync("M1", "name", "New", app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNameTaken);
        await scenario.AssertModulesAsync("M1", "New");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
