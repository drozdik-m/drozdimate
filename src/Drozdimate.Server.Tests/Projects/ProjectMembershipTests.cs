using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Server.Authentication;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// Only its members reach a project, through any endpoint (constitution, "Data access rules").
/// </summary>
/// <remarks>
/// The same request is sent by a member and by others, so a 404 can only come from the membership and not from a request that fits nothing.
/// Requests without a session or without the <c>user</c> role are covered by the access tests of each controller and by <c>AccessRulesTests</c>.
/// </remarks>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ProjectMembershipTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    /// <summary>
    /// The endpoints that address no existing project. A new endpoint belongs here only when it reads and changes no project data of other people.
    /// </summary>
    private static readonly string[] EndpointsWithoutProject =
    [
        "GET api/projects",
        "POST api/projects",
        "GET api/admin/summary",
        "POST api/admin/seeds/test-project",
        "GET api/auth/login",
        "POST api/auth/logout",
        "GET api/auth/me",
    ];

    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets every endpoint that addresses a project.
    /// </summary>
    public static TheoryData<string> Endpoints => [.. ProjectEndpoints.Names];

    /// <summary>
    /// Gets every endpoint that addresses a part of a project by the id of the part.
    /// </summary>
    public static TheoryData<string> PartEndpoints => [.. ProjectEndpoints.Names.Where(e => e.Contains("{areaId", StringComparison.Ordinal) || e.Contains("{documentId", StringComparison.Ordinal) || e.Contains("{itemId", StringComparison.Ordinal))];

    [Fact]
    public async Task Every_endpoint_of_the_server_is_covered_here()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();

        // Act: controller routes have no leading slash, the 404 fallback has one
        var endpoints = app.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText?.StartsWith("api/", StringComparison.Ordinal) == true)
            .SelectMany(e => (e.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods ?? ["ANY"]).Select(method => $"{method} {e.RoutePattern.RawText}"));

        // Assert
        Assert.Equal(ProjectEndpoints.Names.Concat(EndpointsWithoutProject).Order(StringComparer.Ordinal), endpoints.Order(StringComparer.Ordinal));
    }

    [Theory]
    [MemberData(nameof(Endpoints))]
    public async Task A_member_is_served(string endpoint)
    {
        // Arrange
        var member = await _data.CreateUserAsync();
        await using var app = _data.AppFor(member);
        var scenario = await ProjectEndpointScenario.CreateAsync(app, member);
        var before = await scenario.ReadStoredAsync(app);

        // Act
        var response = await scenario.SendAsync(app, endpoint);

        // Assert
        Assert.True(response.IsSuccessStatusCode, $"{response.StatusCode}: {await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)}");

        // A change shows in the comparison the tests below rely on
        Assert.Equal(endpoint.StartsWith("GET ", StringComparison.Ordinal), before.SequenceEqual(await scenario.ReadStoredAsync(app)));
    }

    [Theory]
    [MemberData(nameof(Endpoints))]
    public async Task An_outsider_gets_404_and_nothing_changes(string endpoint)
    {
        // Arrange: administrators are no exception
        var member = await _data.CreateUserAsync();
        var outsider = await _data.CreateUserAsync();
        await using var app = _data.AppFor(outsider, AppRoles.User, AppRoles.Admin);
        var scenario = await ProjectEndpointScenario.CreateAsync(app, member);
        var before = await scenario.ReadStoredAsync(app);

        // Act
        var response = await scenario.SendAsync(app, endpoint);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(before, await scenario.ReadStoredAsync(app));
    }

    [Theory]
    [MemberData(nameof(PartEndpoints))]
    public async Task A_part_of_a_foreign_project_is_not_found_through_an_own_project(string endpoint)
    {
        // Arrange
        var member = await _data.CreateUserAsync();
        var outsider = await _data.CreateUserAsync();
        await using var app = _data.AppFor(outsider);
        var scenario = await ProjectEndpointScenario.CreateAsync(app, member);
        var own = await ProjectEndpointScenario.CreateAsync(app, outsider);
        var before = await scenario.ReadStoredAsync(app);

        // Act
        var response = await scenario.SendAsync(app, endpoint, own.Project);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(before, await scenario.ReadStoredAsync(app));
    }

    [Fact]
    public async Task The_list_has_only_the_projects_of_the_person()
    {
        // Arrange
        var member = await _data.CreateUserAsync();
        var outsider = await _data.CreateUserAsync();
        await using var app = _data.AppFor(outsider);
        await ProjectTestData.CreateProjectAsync(app, "Foreign", member);
        var own = await ProjectTestData.CreateProjectAsync(app, "Own", outsider);

        // Act
        var list = await ProjectTestData.ClientOf(app).GetFromJsonAsync<List<ProjectListModel>>("/api/projects", TestContext.Current.CancellationToken);

        // Assert
        Assert.NotNull(list);
        Assert.Equal([own.Id], list.Select(e => e.Id));
    }

    [Fact]
    public async Task A_session_without_a_record_sees_no_project()
    {
        // Arrange
        var member = await _data.CreateUserAsync();
        await using var app = new ServerAppBuilder(testOutputHelper).WithUserAndRoles("someone", [AppRoles.User]).Build();
        var project = await ProjectTestData.CreateProjectAsync(app, "Foreign", member);
        var client = ProjectTestData.ClientOf(app);

        // Act
        var list = await client.GetFromJsonAsync<List<ProjectListModel>>("/api/projects", TestContext.Current.CancellationToken);
        var response = await client.GetAsync($"/api/projects/{project.Id}", TestContext.Current.CancellationToken);

        // Assert
        Assert.NotNull(list);
        Assert.Empty(list);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
