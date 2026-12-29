using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.Estimation;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// <c>PUT /api/projects/{id}/estimation-settings</c> (contracts/http-api.md of feature 008, test matrix row "Settings").
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class UpdateEstimationSettingsTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets settings with both ends of every limit and each confidence.
    /// </summary>
    public static TheoryData<decimal, decimal, int> Allowed => new()
    {
        { 0.4m, 2.6m, 95 },
        { 0, 1, 50 },
        { 1, 6, 90 },
        { 0.63m, 3.3m, 80 },
    };

    /// <summary>
    /// Gets settings outside the limits, with the code and the field of the answer.
    /// </summary>
    public static TheoryData<decimal, decimal, int, string, string> Refused => new()
    {
        { -0.01m, 6, 80, EstimationErrorCodes.CorrelationOutOfRange, "Correlation" },
        { 1.01m, 6, 80, EstimationErrorCodes.CorrelationOutOfRange, "Correlation" },
        { 0.255m, 6, 80, EstimationErrorCodes.CorrelationTooPrecise, "Correlation" },
        { 0.2m, 0.9m, 80, EstimationErrorCodes.SpreadDivisorOutOfRange, "SpreadDivisor" },
        { 0.2m, 6.1m, 80, EstimationErrorCodes.SpreadDivisorOutOfRange, "SpreadDivisor" },
        { 0.2m, 2.65m, 80, EstimationErrorCodes.SpreadDivisorTooPrecise, "SpreadDivisor" },
        { 0.2m, 6, 70, EstimationErrorCodes.RangeConfidenceNotAllowed, "RangeConfidence" },
    };

    [Theory]
    [MemberData(nameof(Allowed))]
    public async Task The_settings_are_stored_with_a_version_of_their_own(decimal correlation, decimal divisor, int confidence)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var other = await ProjectTestData.CreateProjectAsync(app, "Other", me);

        // Act
        var response = await PutAsync(app, project.Id, correlation, divisor, confidence, project.EstimationConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal((correlation, divisor, confidence), (model.Estimation.Correlation, model.Estimation.SpreadDivisor, model.Estimation.RangeConfidence));
        Assert.NotEqual(project.EstimationConcurrencyToken, model.Estimation.Version);
        Assert.Equal(project.ConcurrencyToken, model.Version);

        var stored = await FindAsync(app, project.Id);
        Assert.Equal(Settings(correlation, divisor, confidence), stored.EstimationSettings);
        Assert.Equal((model.Estimation.Version, project.ConcurrencyToken), (stored.EstimationConcurrencyToken, stored.ConcurrencyToken));

        var storedOther = await FindAsync(app, other.Id);
        Assert.Equal((EstimationSettings.Default, other.EstimationConcurrencyToken), (storedOther.EstimationSettings, storedOther.EstimationConcurrencyToken));
    }

    [Fact]
    public async Task Estimates_and_work_items_stay_as_they_are()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateWithEstimatesAsync(_data);

        // Act
        var response = await PutAsync(scenario.App, scenario.Project.Id, 0.4m, 2.6m, 95, scenario.Project.EstimationConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_rename_in_between_is_no_conflict()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var renamed = await RenameAsync(app, project);

        // Act
        var response = await PutAsync(app, project.Id, 0.4m, 6, 80, project.EstimationConcurrencyToken);

        // Assert
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (renamed.StatusCode, response.StatusCode));
        var stored = await FindAsync(app, project.Id);
        Assert.Equal(("Renamed", 0.4m), (stored.Name.Value, stored.EstimationSettings.Correlation.Value));
    }

    [Fact]
    public async Task A_rename_at_the_same_moment_does_not_refuse_the_settings()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var responses = await Task.WhenAll(
            PutAsync(app, project.Id, 0.4m, 6, 80, project.EstimationConcurrencyToken),
            RenameAsync(app, project));

        // Assert: the rename may lose the race and answers 409 then (research R-04), so only its own outcome is compared
        Assert.Equal(HttpStatusCode.OK, responses[0].StatusCode);
        var stored = await FindAsync(app, project.Id);
        Assert.Equal(0.4m, stored.EstimationSettings.Correlation.Value);
        Assert.Equal(responses[1].StatusCode == HttpStatusCode.OK ? "Renamed" : "Garden", stored.Name.Value);
    }

    [Theory]
    [MemberData(nameof(Refused))]
    public async Task Numbers_outside_their_limits_get_400_and_nothing_is_stored(decimal correlation, decimal divisor, int confidence, string code, string field)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, correlation, divisor, confidence, project.EstimationConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, problem.Code);
        Assert.Contains(field, problem.Errors.Keys);
        await AssertUnchangedAsync(app, project);
    }

    [Fact]
    public async Task An_outdated_version_gets_409_and_changes_nothing()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, 0.4m, 6, 80, Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(EstimationErrorCodes.SettingsChanged, (await ProjectTestData.ReadProblemAsync(response)).Code);
        await AssertUnchangedAsync(app, project);
    }

    [Fact]
    public async Task Settings_that_lose_every_attempt_get_409_for_a_busy_project_and_change_nothing()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var interceptor = new DeadlockInterceptor("UPDATE [projects].[Project]", deadlocks: 3);
        await using var busyApp = new ServerAppBuilder(testOutputHelper)
            .WithSession([AppRoles.User], me)
            .WithServices(services => services.ConfigureDbContext<AppDomainContext>(options => options.AddInterceptors(interceptor)))
            .Build();

        // Act
        var response = await PutAsync(busyApp, project.Id, 0.4m, 6, 80, project.EstimationConcurrencyToken);

        // Assert
        Assert.Equal(3, interceptor.Thrown);
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ProjectErrorCodes.Busy, (await ProjectTestData.ReadProblemAsync(response)).Code);
        await AssertUnchangedAsync(app, project);
    }

    [Fact]
    public async Task Without_the_csrf_header_nothing_is_stored()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, 0.4m, 6, 80, project.EstimationConcurrencyToken, csrf: false);

        // Assert
        Assert.Equal("CsrfHeaderMissing", (await ProjectTestData.ReadProblemAsync(response)).Code);
        await AssertUnchangedAsync(app, project);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static EstimationSettings Settings(decimal correlation, decimal divisor, int confidence)
        => EstimationSettings.Create(ItemCorrelation.CreateOrThrow(correlation), SpreadDivisor.CreateOrThrow(divisor), RangeConfidence.CreateOrThrow(confidence));

    private static Task<HttpResponseMessage> PutAsync(TestedApp<Program> app, Guid id, decimal correlation, decimal divisor, int confidence, Guid version, bool csrf = true)
        => ProjectTestData.ClientOf(app, csrf).PutAsJsonAsync(
            $"/api/projects/{id}/estimation-settings",
            new { correlation, spreadDivisor = divisor, rangeConfidence = confidence, version },
            TestContext.Current.CancellationToken);

    private static Task<HttpResponseMessage> RenameAsync(TestedApp<Program> app, Project project)
        => ProjectTestData.ClientOf(app).PutAsJsonAsync($"/api/projects/{project.Id}/name", new { name = "Renamed", version = project.ConcurrencyToken }, TestContext.Current.CancellationToken);

    private static async Task<Project> FindAsync(TestedApp<Program> app, Guid id)
    {
        var project = await ProjectTestData.FindProjectAsync(app, id);
        Assert.NotNull(project);
        return project;
    }

    private static async Task AssertUnchangedAsync(TestedApp<Program> app, Project project)
    {
        var stored = await FindAsync(app, project.Id);
        Assert.Equal((project.EstimationSettings, project.EstimationConcurrencyToken), (stored.EstimationSettings, stored.EstimationConcurrencyToken));
    }
}
