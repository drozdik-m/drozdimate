using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>PUT /api/projects/{projectId}/variants/{variantId}/name</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RenameProjectVariantTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("Basic version")]
    [InlineData("v1")]
    public async Task The_name_is_stored_with_a_new_version(string name)
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectVariantModel>(await RenameAsync(scenario, "V1", $" {name} "));

        // Assert
        Assert.Equal((scenario.Variant("V1").Id, name), (model.Id, model.Name));
        Assert.NotEqual(scenario.Variant("V1").ConcurrencyToken, model.Version);
        await scenario.AssertStoredAsync(model);
        await scenario.AssertVariantsAsync($"{name}: M1", "V2: M1 M2");
    }

    [Theory]
    [InlineData(" ", ProjectVariantErrorCodes.VariantNameEmpty)]
    [InlineData(null, ProjectVariantErrorCodes.VariantNameTooLong)]
    [InlineData("v2", ProjectVariantErrorCodes.VariantNameTaken)]
    public async Task An_invalid_or_taken_name_gets_400(string? name, string code)
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);

        // Act
        var response = await RenameAsync(scenario, "V1", name ?? new string('n', ProjectVariantLimits.NameMaxLength + 1));

        // Assert
        await scenario.AssertRefusedAsync(response, HttpStatusCode.BadRequest, code);
    }

    [Fact]
    public async Task An_old_version_an_unknown_variant_and_a_missing_name_are_refused()
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);
        var variant = scenario.Variant("V1");

        // Act
        var old = await RenameAsync(scenario, "V1", "Renamed", version: Guid.NewGuid());
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/variants/{Guid.NewGuid()}/name", new { name = "Renamed", version = variant.ConcurrencyToken });
        var missing = await scenario.SendAsync(HttpMethod.Put, $"/variants/{variant.Id}/name", new { version = variant.ConcurrencyToken });

        // Assert
        await WorkItemScenario.AssertProblemAsync(old, HttpStatusCode.Conflict, ProjectVariantErrorCodes.VariantChanged);
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.BadRequest), (unknown.StatusCode, missing.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_changed_choice_of_modules_does_not_refuse_a_rename()
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);
        await scenario.SendAsync(HttpMethod.Put, $"/variants/{scenario.Variant("V1").Id}/modules/{scenario["M3"].Id}", new { isIncluded = true });

        // Act
        var response = await RenameAsync(scenario, "V1", "Renamed");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertVariantsAsync("Renamed: M1 M3", "V2: M1 M2");
    }

    [Fact]
    public async Task Of_two_people_renaming_at_once_one_gets_409()
    {
        // Arrange
        await using var scenario = await VariantActions.CreateAsync(_data);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => RenameAsync(scenario, "V1", "Theirs"));

        // Act
        var response = await RenameAsync(scenario, "V1", "Mine", app: app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.VariantChanged);
        await scenario.AssertVariantsAsync("Theirs: M1", "V2: M1 M2");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> RenameAsync(VariantScenario scenario, string variant, string name, Guid? version = null, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Put, $"/variants/{scenario.Variant(variant).Id}/name", new { name, version = version ?? scenario.Variant(variant).ConcurrencyToken }, app: app);
}
