using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// <c>POST /api/projects</c> (contracts/http-api.md, test matrix row <c>CreateProjectTests</c>).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class CreateProjectTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets names the domain refuses, with the code it answers.
    /// </summary>
    public static TheoryData<string, string> InvalidNames => new()
    {
        { string.Empty, ProjectErrorCodes.NameEmpty },
        { "   ", ProjectErrorCodes.NameEmpty },
        { new string('n', ProjectLimits.NameMaxLength + 1), ProjectErrorCodes.NameTooLong },
    };

    [Fact]
    public async Task Creates_the_project_with_the_caller_as_only_member()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await PostAsync(app, "Garden");

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal("Garden", model.Name);
        Assert.NotEqual(Guid.Empty, model.Version);
        Assert.Equal($"/api/projects/{model.Id}", response.Headers.Location?.AbsolutePath);

        var stored = await ProjectTestData.FindProjectAsync(app, model.Id);
        Assert.NotNull(stored);
        Assert.Equal(me, Assert.Single(stored.Members).UserId);
        Assert.Equal(model.Version, stored.ConcurrencyToken);
        Assert.Equal(1, await ProjectTestData.CountMembershipsAsync(app, model.Id));
    }

    [Fact]
    public async Task A_new_project_has_the_default_estimation_settings()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await PostAsync(app, "Garden");

        // Assert
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal((0.2m, 6m, 80), (model.Estimation.Correlation, model.Estimation.SpreadDivisor, model.Estimation.RangeConfidence));

        var stored = await ProjectTestData.FindProjectAsync(app, model.Id);
        Assert.NotNull(stored);
        Assert.Equal(EstimationSettings.Default, stored.EstimationSettings);
        Assert.Equal(model.Estimation.Version, stored.EstimationConcurrencyToken);
    }

    [Fact]
    public async Task A_new_project_has_the_default_warranty()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await PostAsync(app, "Garden");

        // Assert
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.NotNull(model);
        Assert.Equal(ProjectLimits.WarrantyDefault, model.Warranty);
        Assert.Equal(ProjectLimits.WarrantyDefault, Warranty.Default.Value);

        var stored = await ProjectTestData.FindProjectAsync(app, model.Id);
        Assert.NotNull(stored);
        Assert.Equal((Warranty.Default, model.WarrantyVersion), (stored.Warranty, stored.WarrantyConcurrencyToken));
    }

    [Theory]
    [InlineData("  Garden  ", "Garden")]
    [InlineData("Zahrada – léto 🌱", "Zahrada – léto 🌱")]
    public async Task Stores_the_trimmed_name(string sent, string expected)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await PostAsync(app, sent);

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var model = await response.Content.ReadFromJsonAsync<ProjectModel>(TestContext.Current.CancellationToken);
        Assert.Equal(expected, model?.Name);
    }

    [Fact]
    public async Task Accepts_a_name_of_the_maximum_length()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);
        var name = new string('n', ProjectLimits.NameMaxLength);

        // Act
        var response = await PostAsync(app, name);

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Theory]
    [MemberData(nameof(InvalidNames))]
    public async Task Rejects_an_invalid_name_with_a_code_and_a_name_error(string name, string code)
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await PostAsync(app, name);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, problem.Code);
        Assert.Contains("Name", problem.Errors.Keys);
        Assert.Empty(await ListAsync(app));
    }

    [Fact]
    public async Task Without_the_csrf_header_creates_nothing()
    {
        // Arrange
        var me = await _data.CreateUserAsync();
        await using var app = _data.AppFor(me);

        // Act
        var response = await ProjectTestData.ClientOf(app, csrf: false)
            .PostAsJsonAsync("/api/projects", new { name = "Garden" }, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("CsrfHeaderMissing", (await ProjectTestData.ReadProblemAsync(response)).Code);
        Assert.Empty(await ListAsync(app));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> PostAsync(TestedApp<Program> app, string name)
        => ProjectTestData.ClientOf(app).PostAsJsonAsync("/api/projects", new { name }, TestContext.Current.CancellationToken);

    private static async Task<List<ProjectListModel>> ListAsync(TestedApp<Program> app)
        => await ProjectTestData.ClientOf(app).GetFromJsonAsync<List<ProjectListModel>>("/api/projects", TestContext.Current.CancellationToken) ?? [];
}
