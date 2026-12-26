using System.Text.Json;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Databases;
using Drozdimate.Infrastructure.Idempotency;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Users;
using MartinDrozdik.DDD.Testing;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// Users and projects for one test class, removed from the Tests database when the class is done.
/// </summary>
/// <remarks>
/// Projects are deleted before their users, because a user who is still a member cannot be deleted.
/// That covers projects the tests create through the API too: their members are this instance's users.
/// </remarks>
/// <param name="testOutputHelper">The output of the test using the data.</param>
public sealed class ProjectTestData(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    /// <summary>
    /// How often a deadlock victim tries again. Test classes run in parallel, so storing and cleaning up can deadlock each other.
    /// </summary>
    private const int DeadlockAttempts = 3;

    private readonly UserTestData _users = new(testOutputHelper);

    /// <summary>
    /// Stores a project whose members are <paramref name="creatorId"/> and <paramref name="otherMemberIds"/>.
    /// </summary>
    /// <remarks>
    /// No endpoint adds members yet, so shared projects are built here through the domain.
    /// </remarks>
    /// <param name="app">The app under test.</param>
    /// <param name="name">The project name.</param>
    /// <param name="creatorId">The first member.</param>
    /// <param name="otherMemberIds">Further members.</param>
    /// <returns>The stored project.</returns>
    public static async Task<Project> CreateProjectAsync(TestedApp<Program> app, string name, Guid creatorId, params Guid[] otherMemberIds)
    {
        ArgumentNullException.ThrowIfNull(app);
        ArgumentNullException.ThrowIfNull(otherMemberIds);

        var project = Project.Create(ProjectName.CreateOrThrow(name), creatorId);
        foreach (var memberId in otherMemberIds)
        {
            project.AddMember(memberId);
        }

        await StoreAsync(app, project);
        return project;
    }

    /// <summary>
    /// Stores a project of <paramref name="creatorId"/> with areas, set up through the domain as a template would.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="name">The project name.</param>
    /// <param name="creatorId">The only member.</param>
    /// <param name="areas">The areas' names and shares, in their order; descriptions are empty.</param>
    /// <returns>The stored project.</returns>
    public static async Task<Project> CreateProjectWithAreasAsync(TestedApp<Program> app, string name, Guid creatorId, params (string Name, int Share)[] areas)
    {
        ArgumentNullException.ThrowIfNull(app);
        ArgumentNullException.ThrowIfNull(areas);

        var project = Project.Create(ProjectName.CreateOrThrow(name), creatorId);
        project.SetUpAreas([.. areas.Select(e => new ProjectAreaDefinition(ProjectAreaName.CreateOrThrow(e.Name), ProjectAreaDescription.Empty, WorkloadShare.CreateOrThrow(e.Share)))]);

        await StoreAsync(app, project);
        return project;
    }

    /// <summary>
    /// Stores a project built through the domain.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="project">The new project.</param>
    /// <returns>A task.</returns>
    public static async Task StoreAsync(TestedApp<Program> app, Project project)
    {
        ArgumentNullException.ThrowIfNull(app);

        var context = app.GetScopedService<AppDomainContext>();
        context.Projects.Add(project);
        for (var attempt = 1; attempt < DeadlockAttempts; attempt++)
        {
            try
            {
                await context.SaveChangesAsync(TestContext.Current.CancellationToken);
                return;
            }
            catch (Exception exception) when (SqlDeadlock.IsVictim(exception))
            {
                // Nothing was stored, and the context still holds everything as new
                await Task.Delay(TimeSpan.FromMilliseconds(100 * attempt), TestContext.Current.CancellationToken);
            }
        }

        await context.SaveChangesAsync(TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Estimates an item of a project that is not stored yet, through the domain.
    /// </summary>
    /// <param name="project">The project, with its breakdown.</param>
    /// <param name="itemName">The name of the item, a leaf.</param>
    /// <param name="optimistic">The optimistic effort.</param>
    /// <param name="mostLikely">The most likely effort.</param>
    /// <param name="pessimistic">The pessimistic effort.</param>
    public static void EstimateItem(Project project, string itemName, decimal optimistic, decimal mostLikely, decimal pessimistic)
    {
        ArgumentNullException.ThrowIfNull(project);
        var item = project.WorkBreakdown?.Items.Single(e => e.Name.Value == itemName) ?? throw new InvalidOperationException("Not loaded.");
        project.EstimateWorkItem(item.Id, Estimate(optimistic, mostLikely, pessimistic), item.EstimateConcurrencyToken);
    }

    /// <summary>
    /// Creates an estimate.
    /// </summary>
    /// <param name="optimistic">The optimistic effort.</param>
    /// <param name="mostLikely">The most likely effort.</param>
    /// <param name="pessimistic">The pessimistic effort.</param>
    /// <returns>The estimate.</returns>
    public static ThreePointEstimate Estimate(decimal optimistic, decimal mostLikely, decimal pessimistic)
        => ThreePointEstimate.Create(ManHours.CreateOrThrow(optimistic), ManHours.CreateOrThrow(mostLikely), ManHours.CreateOrThrow(pessimistic));

    /// <summary>
    /// Counts the areas of a project, read directly from the database.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="projectId">The project id.</param>
    /// <returns>The number of area rows.</returns>
    public static Task<int> CountAreasAsync(TestedApp<Program> app, Guid projectId)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>()
            .Set<ProjectArea>()
            .CountAsync(e => EF.Property<Guid>(e, "ProjectId") == projectId, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Reads a project as stored now, with its members and areas, untracked.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="id">The project id.</param>
    /// <returns>The project, or <see langword="null"/> when it does not exist.</returns>
    public static Task<Project?> FindProjectAsync(TestedApp<Program> app, Guid id)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>().Projects
            .AsNoTracking()
            .AsSplitQuery()
            .SingleOrDefaultAsync(e => e.Id == id, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Counts the memberships of a project, read directly from the database.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="projectId">The project id.</param>
    /// <returns>The number of membership rows.</returns>
    public static Task<int> CountMembershipsAsync(TestedApp<Program> app, Guid projectId)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>()
            .Set<ProjectMember>()
            .CountAsync(e => EF.Property<Guid>(e, "ProjectId") == projectId, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// A client of <paramref name="app"/> that sends the <c>X-CSRF: 1</c> header, as the front end does.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="csrf">Whether to send the header.</param>
    /// <returns>The client.</returns>
    public static HttpClient ClientOf(TestedApp<Program> app, bool csrf = true)
    {
        ArgumentNullException.ThrowIfNull(app);
        var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, BaseAddress = new Uri("https://localhost") });
        if (csrf)
        {
            client.DefaultRequestHeaders.Add(CsrfHeaderMiddleware.HeaderName, "1");
        }

        return client;
    }

    /// <summary>
    /// Reads the <c>code</c> and the <c>errors</c> of a problem-details answer.
    /// </summary>
    /// <param name="response">The answer.</param>
    /// <returns>The code, or <see langword="null"/>, and the messages per field.</returns>
    public static async Task<(string? Code, IReadOnlyDictionary<string, string[]> Errors)> ReadProblemAsync(HttpResponseMessage response)
    {
        ArgumentNullException.ThrowIfNull(response);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        var root = problem.RootElement;
        var code = root.TryGetProperty("code", out var codeElement) ? codeElement.GetString() : null;
        var errors = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase);
        if (root.TryGetProperty("errors", out var errorsElement) && errorsElement.ValueKind == JsonValueKind.Object)
        {
            foreach (var field in errorsElement.EnumerateObject())
            {
                errors[field.Name] = field.Value.EnumerateArray().Select(e => e.GetString() ?? string.Empty).ToArray();
            }
        }

        return (code, errors);
    }

    /// <summary>
    /// Creates a user record, as a first sign-in does, using its own short-lived app.
    /// </summary>
    /// <returns>The id of the record.</returns>
    public async Task<Guid> CreateUserAsync()
    {
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        return await CreateUserAsync(app);
    }

    /// <summary>
    /// Creates a user record, as a first sign-in does.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <returns>The id of the record.</returns>
    public Task<Guid> CreateUserAsync(TestedApp<Program> app)
        => UserTestData.SignInAsync(app, _users.Request(UserTestData.NewSubject(), UserTestData.NewEmail()));

    /// <summary>
    /// An app signed in as <paramref name="userId"/>.
    /// </summary>
    /// <param name="userId">The person's record id.</param>
    /// <param name="roles">The roles of the session; only <c>user</c> when none is given.</param>
    /// <returns>The app; the caller disposes it.</returns>
    public TestedApp<Program> AppFor(Guid userId, params string[] roles)
        => new ServerAppBuilder(testOutputHelper).WithSession(roles is { Length: > 0 } ? roles : [AppRoles.User], userId).Build();

    /// <inheritdoc />
    public async ValueTask DisposeAsync()
    {
        await using (var app = new ServerAppBuilder(testOutputHelper).Build())
        {
            var context = app.GetScopedService<AppDomainContext>();
            var userIds = context.Users.Where(e => e.Identity.Issuer == _users.Issuer).Select(e => e.Id);
            var projectIds = await context.Projects
                .Where(e => e.Members.Any(m => userIds.Contains(m.UserId)))
                .Select(e => e.Id)
                .ToListAsync(CancellationToken.None);

            // The answers of the users' changes
            var requesters = await userIds.ToListAsync(CancellationToken.None);
            await context.Set<IdempotentRequest>().Where(e => requesters.Contains(e.UserId)).ExecuteDeleteAsync(CancellationToken.None);

            // Test classes clean up in parallel, and the cascade to members, areas and work items can deadlock two of them.
            // On small tables SQL Server prefers to scan the items of every project for the cascade. The hint, which EF cannot express,
            // makes it look the rows up by key, so the locks stay on this project. A victim may still try again
            foreach (var projectId in projectIds)
            {
                for (var attempt = 1; attempt <= DeadlockAttempts; attempt++)
                {
                    try
                    {
                        await context.Database.ExecuteSqlAsync($"DELETE FROM [projects].[Project] WHERE [Id] = {projectId} OPTION (LOOP JOIN)", CancellationToken.None);
                        break;
                    }
                    catch (Exception exception) when (attempt < DeadlockAttempts && SqlDeadlock.IsVictim(exception))
                    {
                        await Task.Delay(TimeSpan.FromMilliseconds(100 * attempt), CancellationToken.None);
                    }
                }
            }
        }

        await _users.DisposeAsync();
    }
}
