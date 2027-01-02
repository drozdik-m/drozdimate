using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>PUT /api/projects/{projectId}/modules/{moduleId}/color</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RecolorProjectModuleTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_color_is_stored_with_a_new_version_also_when_another_module_has_it()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2"]);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectModuleModel>(await scenario.PutModuleAsync("M1", "color", "orange"));

        // Assert
        Assert.Equal(ModuleColorModel.Orange, model.Color);
        Assert.NotEqual(scenario["M1"].ConcurrencyToken, model.Version);
        await scenario.AssertStoredAsync(model);
        Assert.Equal(scenario["M2"].Color, (await scenario.ReadPlanAsync()).Modules.Last().Color);
    }

    [Theory]
    [InlineData("red")]
    [InlineData("")]
    [InlineData(null)]
    public async Task An_unknown_color_gets_400(string? color)
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);

        // Act
        var response = await scenario.PutModuleAsync("M1", "color", color);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_old_version_an_unknown_module_and_a_missing_color_are_refused()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);

        // Act and assert
        await scenario.AssertGuardedAsync("color", "pink");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
