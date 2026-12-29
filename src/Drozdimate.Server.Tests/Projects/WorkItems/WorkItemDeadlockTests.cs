using System.Net;
using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// A change that SQL Server ends to resolve a deadlock starts over, and asks the person to try again only when that keeps happening.
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class WorkItemDeadlockTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private const string Load = "FROM [projects].[Project]";
    private const string Save = "INSERT INTO [idempotency].[IdempotentRequest]";

    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData(Load)]
    [InlineData(Save)]
    public async Task A_change_survives_two_deadlocks_and_happens_once(string sql)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var response = await AddWithDeadlocksAsync(scenario, sql, deadlocks: 2);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertDesignAsync("A", "B");
    }

    [Theory]
    [InlineData(Load)]
    [InlineData(Save)]
    public async Task After_the_third_deadlock_the_change_gets_409_and_nothing_is_stored(string sql)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var response = await AddWithDeadlocksAsync(scenario, sql, deadlocks: 3);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectErrorCodes.Busy);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private async Task<HttpResponseMessage> AddWithDeadlocksAsync(WorkItemScenario scenario, string sql, int deadlocks)
    {
        var interceptor = new DeadlockInterceptor(sql, deadlocks);
        await using var app = new ServerAppBuilder(testOutputHelper)
            .WithSession([AppRoles.User], scenario.Me)
            .WithServices(services => services.ConfigureDbContext<AppDomainContext>(options => options.AddInterceptors(interceptor)))
            .Build();
        var response = await scenario.SendAsync(
            HttpMethod.Post,
            string.Empty,
            new AddWorkItemRequest { AreaId = scenario.Design, ParentWorkItemId = null, Name = "B" },
            app: app);
        Assert.Equal(deadlocks, interceptor.Thrown);
        return response;
    }
}
