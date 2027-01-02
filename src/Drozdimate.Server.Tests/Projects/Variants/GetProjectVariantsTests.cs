using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>GET /api/projects/{projectId}/variants</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectVariantsTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_variants_are_listed_in_their_order_with_their_modules_in_the_order_of_the_modules()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1", "M2", "M3"], project =>
        {
            ProjectTestData.AddVariant(project, "Basic", "M1");
            ProjectTestData.AddVariant(project, "Full", "M3", "M1");
            ProjectTestData.AddVariant(project, "None");
            project.MoveModule(ProjectTestData.ModuleOf(project, "M3").Id, null);
            project.MoveVariant(project.VariantPlan?.Variants.Last().Id ?? Guid.Empty, null);
        });

        // Act
        var list = await WorkItemScenario.ReadAsync<ProjectVariantsModel>(await scenario.SendAsync(HttpMethod.Get, "/variants"));

        // Assert
        Assert.Equal([(1, "None"), (2, "Basic"), (3, "Full")], list.Items.Select(e => (e.Position, e.Name)));
        Assert.Equal([[], [scenario["M1"].Id], [scenario["M3"].Id, scenario["M1"].Id]], list.Items.Select(e => e.ModuleIds));
        Assert.Equal(list.Items.Select(e => scenario.Variant(e.Name)).Select(e => (e.Id, e.ConcurrencyToken)), list.Items.Select(e => (e.Id, e.Version)));
    }

    [Fact]
    public async Task A_project_without_variants_has_an_empty_list()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);

        // Act
        var list = await WorkItemScenario.ReadAsync<ProjectVariantsModel>(await scenario.SendAsync(HttpMethod.Get, "/variants"));

        // Assert
        Assert.Empty(list.Items);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
