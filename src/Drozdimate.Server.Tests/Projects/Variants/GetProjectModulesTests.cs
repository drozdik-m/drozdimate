using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>GET /api/projects/{projectId}/modules</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectModulesTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_modules_are_listed_in_their_order()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2", "M3"], project =>
        {
            project.DescribeModule(ProjectTestData.ModuleOf(project, "M2").Id, ModuleDescription.CreateOrThrow("Cards only"), ProjectTestData.ModuleOf(project, "M2").ConcurrencyToken);
            project.MoveModule(ProjectTestData.ModuleOf(project, "M3").Id, null);
        });

        // Act
        var list = await WorkItemScenario.ReadAsync<ProjectModulesModel>(await scenario.SendAsync(HttpMethod.Get, "/modules"));

        // Assert
        Assert.Equal(
            [(1, "M3", ModuleColorModel.Blue, string.Empty), (2, "M1", ModuleColorModel.Violet, string.Empty), (3, "M2", ModuleColorModel.Indigo, "Cards only")],
            list.Items.Select(e => (e.Position, e.Name, e.Color, e.Description)));
        Assert.Equal(["M3", "M1", "M2"], list.Items.Select(e => scenario.Project.VariantPlan?.Modules.Single(module => module.Id == e.Id && module.ConcurrencyToken == e.Version).Name.Value));
    }

    [Fact]
    public async Task A_project_without_modules_has_an_empty_list()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, []);

        // Act
        var list = await WorkItemScenario.ReadAsync<ProjectModulesModel>(await scenario.SendAsync(HttpMethod.Get, "/modules"));

        // Assert
        Assert.Empty(list.Items);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
