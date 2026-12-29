using System.Net;
using System.Net.Http.Json;
using System.Net.Mime;
using System.Text;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Projects.Risks;
using MartinDrozdik.DDD.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// <c>PUT /api/projects/{id}/warranty</c> (contracts/http-api.md of feature 013, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class UpdateProjectWarrantyTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets bodies that are no whole number with a version. <c>VERSION</c> stands for the current one.
    /// </summary>
    public static TheoryData<string> Malformed =>
    [
        """{ "warranty": 2.5, "version": "VERSION" }""",
        """{ "warranty": "some", "version": "VERSION" }""",
        """{ "warranty": null, "version": "VERSION" }""",
        """{ "version": "VERSION" }""",
        """{ "warranty": 30 }""",
        """{ "warranty": 30, "version": "00000000-0000-0000-0000-000000000000" }""",
    ];

    [Theory]
    [InlineData(30)]
    [InlineData(0)]
    [InlineData(100)]
    public async Task The_warranty_is_stored_with_a_version_of_its_own(int warranty)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var other = await ProjectTestData.CreateProjectAsync(app, "Other", me);

        // Act
        var response = await PutAsync(app, project.Id, warranty, project.WarrantyConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(warranty, model.Warranty);
        Assert.NotEqual(project.WarrantyConcurrencyToken, model.WarrantyVersion);
        Assert.Equal((project.ConcurrencyToken, project.EstimationConcurrencyToken), (model.Version, model.Estimation.Version));

        var stored = await FindAsync(app, project.Id);
        Assert.Equal((warranty, model.WarrantyVersion), (stored.Warranty.Value, stored.WarrantyConcurrencyToken));
        Assert.Equal((project.ConcurrencyToken, project.EstimationConcurrencyToken), (stored.ConcurrencyToken, stored.EstimationConcurrencyToken));
        await AssertUnchangedAsync(app, other);
    }

    [Fact]
    public async Task Estimates_work_items_and_risks_stay_as_they_are()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(
            _data,
            [new TestRisk("The cloud may change", Rating: RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major))],
            project => ProjectTestData.EstimateItem(project, "Draw", 10, 20, 60));
        var before = await ReadAnswersAsync(scenario);

        // Act
        var response = await PutAsync(scenario.App, scenario.Project.Id, 30, scenario.Project.WarrantyConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(before, await ReadAnswersAsync(scenario));
    }

    [Fact]
    public async Task A_rename_and_changed_estimation_settings_in_between_are_no_conflict()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var renamed = await RenameAsync(app, project);
        var changed = await ProjectTestData.ClientOf(app).PutAsJsonAsync(
            $"/api/projects/{project.Id}/estimation-settings",
            new { correlation = 0.4, spreadDivisor = 6, rangeConfidence = 80, version = project.EstimationConcurrencyToken },
            TestContext.Current.CancellationToken);

        // Act
        var response = await PutAsync(app, project.Id, 30, project.WarrantyConcurrencyToken);

        // Assert
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.OK), (renamed.StatusCode, changed.StatusCode, response.StatusCode));
        var stored = await FindAsync(app, project.Id);
        Assert.Equal(("Renamed", 0.4m, 30), (stored.Name.Value, stored.EstimationSettings.Correlation.Value, stored.Warranty.Value));
    }

    [Fact]
    public async Task A_rename_at_the_same_moment_does_not_refuse_the_warranty()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var responses = await Task.WhenAll(
            PutAsync(app, project.Id, 30, project.WarrantyConcurrencyToken),
            RenameAsync(app, project));

        // Assert: the rename may lose the race and answers 409 then (research R-02), so only its own outcome is compared
        Assert.Equal(HttpStatusCode.OK, responses[0].StatusCode);
        var stored = await FindAsync(app, project.Id);
        Assert.Equal(30, stored.Warranty.Value);
        Assert.Equal(responses[1].StatusCode == HttpStatusCode.OK ? "Renamed" : "Garden", stored.Name.Value);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(101)]
    public async Task A_warranty_outside_its_limits_gets_400_and_nothing_is_stored(int warranty)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);

        // Act
        var response = await PutAsync(app, project.Id, warranty, project.WarrantyConcurrencyToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(ProjectErrorCodes.WarrantyOutOfRange, problem.Code);
        Assert.Contains("Warranty", problem.Errors.Keys);
        await AssertUnchangedAsync(app, project);
    }

    [Theory]
    [MemberData(nameof(Malformed))]
    public async Task A_body_without_a_whole_number_or_a_version_gets_400_and_nothing_is_stored(string body)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", me);
        var json = body.Replace("VERSION", project.WarrantyConcurrencyToken.ToString(), StringComparison.Ordinal);
        using var content = new StringContent(json, Encoding.UTF8, MediaTypeNames.Application.Json);

        // Act
        var response = await ProjectTestData.ClientOf(app).PutAsync($"/api/projects/{project.Id}/warranty", content, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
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
        var response = await PutAsync(app, project.Id, 30, Guid.NewGuid());

        // Assert
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ProjectErrorCodes.WarrantyChanged, (await ProjectTestData.ReadProblemAsync(response)).Code);
        await AssertUnchangedAsync(app, project);
    }

    [Fact]
    public async Task A_warranty_that_loses_every_attempt_gets_409_for_a_busy_project_and_changes_nothing()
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
        var response = await PutAsync(busyApp, project.Id, 30, project.WarrantyConcurrencyToken);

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
        var response = await PutAsync(app, project.Id, 30, project.WarrantyConcurrencyToken, csrf: false);

        // Assert
        Assert.Equal("CsrfHeaderMissing", (await ProjectTestData.ReadProblemAsync(response)).Code);
        await AssertUnchangedAsync(app, project);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> PutAsync(TestedApp<Program> app, Guid id, int warranty, Guid version, bool csrf = true)
        => ProjectTestData.ClientOf(app, csrf).PutAsJsonAsync($"/api/projects/{id}/warranty", new { warranty, version }, TestContext.Current.CancellationToken);

    private static Task<HttpResponseMessage> RenameAsync(TestedApp<Program> app, Project project)
        => ProjectTestData.ClientOf(app).PutAsJsonAsync($"/api/projects/{project.Id}/name", new { name = "Renamed", version = project.ConcurrencyToken }, TestContext.Current.CancellationToken);

    /// <summary>
    /// Reads what the API answers for the areas, work items and risks, which every number on the pages is calculated from.
    /// </summary>
    private static async Task<IReadOnlyList<string>> ReadAnswersAsync(RiskScenario scenario)
    {
        var client = ProjectTestData.ClientOf(scenario.App);
        var answers = new List<string>();
        foreach (var part in new[] { "areas", "work-items", "risks" })
        {
            answers.Add(await client.GetStringAsync($"/api/projects/{scenario.Project.Id}/{part}", TestContext.Current.CancellationToken));
        }

        return answers;
    }

    private static async Task<Project> FindAsync(TestedApp<Program> app, Guid id)
    {
        var project = await ProjectTestData.FindProjectAsync(app, id);
        Assert.NotNull(project);
        return project;
    }

    private static async Task AssertUnchangedAsync(TestedApp<Program> app, Project project)
    {
        var stored = await FindAsync(app, project.Id);
        Assert.Equal((project.Warranty, project.WarrantyConcurrencyToken), (stored.Warranty, stored.WarrantyConcurrencyToken));
    }
}
