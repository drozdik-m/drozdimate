using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>POST /api/projects/{projectId}/variants/{variantId}/duplicate</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DuplicateProjectVariantTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_copy_follows_with_the_same_modules_and_the_next_free_name()
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);

        // Act
        var copy = await WorkItemScenario.ReadAsync<ProjectVariantModel>(await DuplicateAsync(scenario, scenario.Variant("V2").Id));
        var second = await WorkItemScenario.ReadAsync<ProjectVariantModel>(await DuplicateAsync(scenario, scenario.Variant("V2").Id));

        // Assert
        Assert.Equal((3, "V2 (2)", "V2 (3)"), (copy.Position, copy.Name, second.Name));
        Assert.Equal([scenario["M1"].Id, scenario["M2"].Id], copy.ModuleIds);
        Assert.NotEqual(scenario.Variant("V2").Id, copy.Id);
        await scenario.AssertStoredAsync(second);
        await scenario.AssertVariantsAsync("V1: M1", "V2: M1 M2", "V2 (3): M1 M2", "V2 (2): M1 M2");
    }

    [Fact]
    public async Task A_full_list_gets_400_and_an_unknown_variant_404()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, [], project => Array.ForEach(VariantScenario.Fillers(ProjectVariantLimits.MaxVariants), e => ProjectTestData.AddVariant(project, e)));

        // Act
        var full = await DuplicateAsync(scenario, scenario.Variant("Filler 1").Id);
        var unknown = await DuplicateAsync(scenario, Guid.NewGuid());

        // Assert
        await scenario.AssertRefusedAsync(full, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.VariantLimitReached);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DuplicateAsync(VariantScenario scenario, Guid variantId)
        => scenario.SendAsync(HttpMethod.Post, $"/variants/{variantId}/duplicate");
}
