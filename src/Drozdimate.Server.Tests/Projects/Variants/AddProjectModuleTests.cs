using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>POST /api/projects/{projectId}/modules</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AddProjectModuleTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task A_module_is_stored_last()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectModuleModel>(await scenario.AddModuleAsync("  Online payments  "));

        // Assert
        Assert.Equal((2, "Online payments", string.Empty), (model.Position, model.Name, model.Description));
        await scenario.AssertStoredAsync(model);
        await scenario.AssertModulesAsync("M1", "Online payments");
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(9, 9)]
    [InlineData(10, 0)]
    [InlineData(11, 1)]
    public async Task The_color_is_the_first_of_the_least_used(int modules, int expected)
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, VariantScenario.Fillers(modules));

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectModuleModel>(await scenario.AddModuleAsync("New"));

        // Assert
        Assert.Equal(ModuleColor.InOrder[expected], ModuleColor.FromStructEnum(model.Color));
    }

    [Theory]
    [InlineData("Payments", "Payments")]
    [InlineData("Payments", "PAYMENTS")]
    [InlineData("Payments", "\uff30ayments")]
    [InlineData("Strasse", "Straße")] // Only the database takes these two for one name
    public async Task A_taken_name_gets_400(string existing, string name)
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, [existing]);

        // Act
        var response = await scenario.AddModuleAsync(name);

        // Assert
        await scenario.AssertRefusedAsync(response, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNameTaken);
    }

    [Fact]
    public async Task The_same_name_in_another_project_is_free()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, []);
        var foreign = await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me);

        // Act
        var response = await scenario.AddModuleAsync(foreign.Name.Value);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertModulesAsync(foreign.Name.Value);
    }

    [Theory]
    [InlineData(" ", ProjectVariantErrorCodes.ModuleNameEmpty)]
    [InlineData(null, ProjectVariantErrorCodes.ModuleNameTooLong)]
    public async Task An_invalid_name_gets_400(string? name, string code)
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);

        // Act
        var response = await scenario.AddModuleAsync(name ?? new string('n', ProjectModuleLimits.NameMaxLength + 1));

        // Assert
        await scenario.AssertRefusedAsync(response, HttpStatusCode.BadRequest, code);
    }

    [Fact]
    public async Task A_name_of_the_maximum_length_is_stored()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, []);
        var name = new string('n', ProjectModuleLimits.NameMaxLength);

        // Act
        var response = await scenario.AddModuleAsync(name);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertModulesAsync(name);
    }

    [Fact]
    public async Task A_body_without_a_name_gets_400()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, "/modules", new { });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task The_last_free_place_can_be_used_and_no_further_one()
    {
        // Arrange
        var fillers = VariantScenario.Fillers(ProjectModuleLimits.MaxModules - 1);
        await using var scenario = await VariantScenario.CreateAsync(_data, fillers);

        // Act
        var last = await scenario.AddModuleAsync("Last");
        var further = await scenario.AddModuleAsync("Further");

        // Assert
        Assert.Equal(HttpStatusCode.OK, last.StatusCode);
        await WorkItemScenario.AssertProblemAsync(further, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleLimitReached);
        await scenario.AssertModulesAsync([.. fillers, "Last"]);
    }

    [Fact]
    public async Task Two_people_adding_at_once_both_succeed()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.AddModuleAsync("Theirs"));

        // Act
        var mine = await WorkItemScenario.ReadAsync<ProjectModuleModel>(await scenario.AddModuleAsync("Mine", app));

        // Assert
        Assert.Equal((3, ModuleColorModel.Blue), (mine.Position, mine.Color));
        await scenario.AssertModulesAsync("M1", "Theirs", "Mine");
    }

    [Fact]
    public async Task Of_two_people_adding_the_same_name_at_once_one_gets_400()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, []);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.AddModuleAsync("New"));

        // Act
        var response = await scenario.AddModuleAsync("new", app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNameTaken);
        await scenario.AssertModulesAsync("New");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
