using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>PUT /api/projects/{projectId}/modules/{moduleId}/description</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DescribeProjectModuleTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("Cards and bank transfers.\nNo cash.")]
    [InlineData("")]
    public async Task The_description_is_stored_with_a_new_version(string description)
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"], project =>
            project.DescribeModule(ProjectTestData.ModuleOf(project, "M1").Id, ModuleDescription.CreateOrThrow("Before"), ProjectTestData.ModuleOf(project, "M1").ConcurrencyToken));

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectModuleModel>(await scenario.PutModuleAsync("M1", "description", description));

        // Assert
        Assert.Equal(description, model.Description);
        Assert.NotEqual(scenario["M1"].ConcurrencyToken, model.Version);
        await scenario.AssertStoredAsync(model);
    }

    [Fact]
    public async Task The_description_has_a_maximum_length()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2"]);

        // Act
        var longest = await scenario.PutModuleAsync("M1", "description", new string('d', ProjectModuleLimits.DescriptionMaxLength));
        var tooLong = await scenario.PutModuleAsync("M2", "description", new string('d', ProjectModuleLimits.DescriptionMaxLength + 1));

        // Assert
        Assert.Equal(HttpStatusCode.OK, longest.StatusCode);
        await WorkItemScenario.AssertProblemAsync(tooLong, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleDescriptionTooLong);
        Assert.Equal([ProjectModuleLimits.DescriptionMaxLength, 0], (await scenario.ReadPlanAsync()).Modules.Select(e => e.Description.Value.Length));
    }

    [Fact]
    public async Task An_old_version_an_unknown_module_and_a_missing_description_are_refused()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);

        // Act and assert
        await scenario.AssertGuardedAsync("description", "Changed");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
