using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>PUT /api/projects/{projectId}/variants/{variantId}/place</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class MoveProjectVariantTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("V1", "V3", "V2 V3 V1")]
    [InlineData("V1", "V2", "V2 V1 V3")]
    [InlineData("V3", null, "V3 V1 V2")]
    [InlineData("V2", "V1", "V1 V2 V3")]
    public async Task The_new_order_is_stored(string variant, string? after, string expected)
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectVariantModel>(await MoveAsync(scenario, variant, after is not null ? scenario.Variant(after).Id : null));

        // Assert: nobody's rename is refused because of a move
        Assert.Equal((scenario.Variant(variant).Id, scenario.Variant(variant).ConcurrencyToken), (model.Id, model.Version));
        await scenario.AssertStoredAsync(model);
        await scenario.AssertVariantsAsync([.. expected.Split(' ').Select(e => $"{e}:")]);
    }

    [Fact]
    public async Task A_missing_neighbor_gets_409()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var response = await MoveAsync(scenario, "V1", Guid.NewGuid());

        // Assert
        await scenario.AssertRefusedAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.VariantMoveTargetChanged);
    }

    [Fact]
    public async Task An_unknown_variant_gets_404_and_a_body_without_the_neighbor_400()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/variants/{Guid.NewGuid()}/place", new { afterVariantId = scenario.Variant("V2").Id });
        var missing = await scenario.SendAsync(HttpMethod.Put, $"/variants/{scenario.Variant("V2").Id}/place", new { });

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.BadRequest), (unknown.StatusCode, missing.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task Two_moves_at_once_leave_no_gap()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => MoveAsync(scenario, "V3", null));

        // Act
        var response = await MoveAsync(scenario, "V1", scenario.Variant("V2").Id, app);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertVariantsAsync("V3:", "V2:", "V1:");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> MoveAsync(VariantScenario scenario, string variant, Guid? afterVariantId, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Put, $"/variants/{scenario.Variant(variant).Id}/place", new { afterVariantId }, app: app);

    private Task<VariantScenario> CreateAsync()
        => VariantScenario.CreateAsync(_data, [], project => Array.ForEach(["V1", "V2", "V3"], e => ProjectTestData.AddVariant(project, e)));
}
