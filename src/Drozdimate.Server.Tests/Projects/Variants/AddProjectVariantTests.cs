using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// <c>POST /api/projects/{projectId}/variants</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AddProjectVariantTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task A_variant_is_stored_last_and_without_a_module()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"], project => ProjectTestData.AddVariant(project, "Basic", "M1"));

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectVariantModel>(await AddAsync(scenario, "  Full version  "));

        // Assert
        Assert.Equal((2, "Full version"), (model.Position, model.Name));
        Assert.Empty(model.ModuleIds);
        await scenario.AssertStoredAsync(model);
        await scenario.AssertVariantsAsync("Basic: M1", "Full version:");
    }

    [Theory]
    [InlineData(" ", ProjectVariantErrorCodes.VariantNameEmpty)]
    [InlineData(null, ProjectVariantErrorCodes.VariantNameTooLong)]
    [InlineData("BASIC", ProjectVariantErrorCodes.VariantNameTaken)]
    [InlineData("\uff22asic", ProjectVariantErrorCodes.VariantNameTaken)]
    public async Task An_invalid_or_taken_name_gets_400(string? name, string code)
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"], project => ProjectTestData.AddVariant(project, "Basic"));

        // Act
        var response = await AddAsync(scenario, name ?? new string('n', ProjectVariantLimits.NameMaxLength + 1));

        // Assert
        await scenario.AssertRefusedAsync(response, HttpStatusCode.BadRequest, code);
    }

    [Fact]
    public async Task A_name_that_only_the_database_takes_for_one_in_use_gets_400()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, [], project => ProjectTestData.AddVariant(project, "Strasse"));

        // Act
        var response = await AddAsync(scenario, "Straße");

        // Assert
        await scenario.AssertRefusedAsync(response, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.VariantNameTaken);
    }

    [Fact]
    public async Task A_name_of_the_maximum_length_and_one_of_a_module_are_free()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);
        var name = new string('n', ProjectVariantLimits.NameMaxLength);

        // Act
        var longest = await AddAsync(scenario, name);
        var ofModule = await AddAsync(scenario, "M1");

        // Assert
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (longest.StatusCode, ofModule.StatusCode));
        await scenario.AssertVariantsAsync($"{name}:", "M1:");
    }

    [Fact]
    public async Task A_body_without_a_name_gets_400()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, ["M1"]);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, "/variants", new { });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task The_last_free_place_can_be_used_and_no_further_one()
    {
        // Arrange
        var fillers = VariantScenario.Fillers(ProjectVariantLimits.MaxVariants - 1);
        await using var scenario = await VariantScenario.CreateAsync(_data, [], project => Array.ForEach(fillers, e => ProjectTestData.AddVariant(project, e)));

        // Act
        var last = await AddAsync(scenario, "Last");
        var further = await AddAsync(scenario, "Further");

        // Assert
        Assert.Equal(HttpStatusCode.OK, last.StatusCode);
        await WorkItemScenario.AssertProblemAsync(further, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.VariantLimitReached);
        await scenario.AssertVariantsAsync([.. fillers.Append("Last").Select(e => $"{e}:")]);
    }

    [Fact]
    public async Task Two_people_adding_at_once_both_succeed()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, []);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => AddAsync(scenario, "Theirs"));

        // Act
        var mine = await WorkItemScenario.ReadAsync<ProjectVariantModel>(await AddAsync(scenario, "Mine", app));

        // Assert
        Assert.Equal(2, mine.Position);
        await scenario.AssertVariantsAsync("Theirs:", "Mine:");
    }

    [Fact]
    public async Task Of_two_people_adding_the_same_name_at_once_one_gets_400()
    {
        // Arrange
        await using var scenario = await VariantScenario.CreateAsync(_data, []);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => AddAsync(scenario, "New"));

        // Act
        var response = await AddAsync(scenario, "new", app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.VariantNameTaken);
        await scenario.AssertVariantsAsync("New:");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> AddAsync(VariantScenario scenario, string name, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Post, "/variants", new { name }, app: app);
}
