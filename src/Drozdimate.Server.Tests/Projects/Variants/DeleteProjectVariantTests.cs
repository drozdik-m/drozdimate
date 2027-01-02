using System.Net;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>DELETE /api/projects/{projectId}/variants/{variantId}</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DeleteProjectVariantTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_variant_goes_and_all_modules_and_entries_stay()
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);
        var before = await scenario.SnapshotAsync();

        // Act
        var response = await DeleteAsync(scenario, scenario.Variant("V1").Id);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        await scenario.AssertVariantsAsync("V2: M1 M2");
        Assert.Equal(WithoutVariants(before), WithoutVariants(await scenario.SnapshotAsync()));
    }

    [Fact]
    public async Task A_variant_that_is_gone_gets_404()
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);
        await DeleteAsync(scenario, scenario.Variant("V1").Id);

        // Act
        var again = await DeleteAsync(scenario, scenario.Variant("V1").Id);
        var unknown = await DeleteAsync(scenario, Guid.NewGuid());

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.NotFound), (again.StatusCode, unknown.StatusCode));
        await scenario.AssertVariantsAsync("V2: M1 M2");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static IEnumerable<string> WithoutVariants(IEnumerable<string> snapshot)
        => snapshot.Where(e => !e.StartsWith("variant ", StringComparison.Ordinal) && !e.StartsWith("plan ", StringComparison.Ordinal));

    private static Task<HttpResponseMessage> DeleteAsync(VariantScenario scenario, Guid variantId)
        => scenario.SendAsync(HttpMethod.Delete, $"/variants/{variantId}");
}
