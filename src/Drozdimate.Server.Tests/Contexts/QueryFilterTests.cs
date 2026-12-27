using System.Reflection;
using Drozdimate.Domain.Users;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Idempotency;
using Drozdimate.Server.Tests.Projects;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Contexts;

/// <summary>
/// The domain context shows a person only the data they may see (constitution, "Data access rules").
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class QueryFilterTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    /// <summary>
    /// The entities anybody's request may read in full. Adding one is a decision about access, so it needs a reason here.
    /// </summary>
    private static readonly Type[] Unfiltered =
    [
        // Members of a project see who changed its documents, and signing in has to find the person first
        typeof(User),

        // Read by the person's id and key, and deleted by age for everybody
        typeof(IdempotentRequest),
    ];

    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Every_entity_that_can_be_queried_has_a_filter_or_is_listed()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var context = app.GetScopedService<AppDomainContext>();
        var sets = typeof(AppDomainContext).GetProperties(BindingFlags.Public | BindingFlags.Instance)
            .Select(e => e.PropertyType)
            .Where(e => e.IsGenericType && e.GetGenericTypeDefinition() == typeof(DbSet<>))
            .Select(e => e.GetGenericArguments()[0])
            .ToList();

        // Act
        var withoutFilter = sets.Where(e => context.Model.FindEntityType(e)?.GetDeclaredQueryFilters().Count is null or 0);

        // Assert
        Assert.NotEmpty(sets);
        Assert.Equal(Unfiltered.Select(e => e.Name).Order(), withoutFilter.Select(e => e.Name).Order());
    }

    [Fact]
    public async Task Nobody_signed_in_sees_no_project()
    {
        // Arrange: outside of a request there is no session, as in a recurring task
        var member = await _data.CreateUserAsync();
        await using var app = _data.AppFor(member);
        var project = await ProjectTestData.CreateProjectAsync(app, "Garden", member);
        var context = app.GetScopedService<AppDomainContext>();

        // Act
        var visible = await context.Projects.AnyAsync(TestContext.Current.CancellationToken);

        // Assert
        Assert.False(visible);
        Assert.True(await context.AllProjects().AnyAsync(e => e.Id == project.Id, TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task Each_query_is_made_for_the_person_of_its_own_context()
    {
        // Arrange: EF keeps one model for all contexts, which must not remember the first person
        var first = await _data.CreateUserAsync();
        var second = await _data.CreateUserAsync();
        var person = new Person();
        await using var app = new ServerAppBuilder(testOutputHelper).WithServices(services => services.AddSingleton<ICurrentUser>(person)).Build();
        var ofFirst = await ProjectTestData.CreateProjectAsync(app, "First", first);
        var ofSecond = await ProjectTestData.CreateProjectAsync(app, "Second", second);
        var shared = await ProjectTestData.CreateProjectAsync(app, "Shared", first, second);

        // Act
        var seenByFirst = await SeenByAsync(first);
        var seenBySecond = await SeenByAsync(second);

        // Assert
        Assert.Equal(new[] { ofFirst.Id, shared.Id }.Order(), seenByFirst);
        Assert.Equal(new[] { ofSecond.Id, shared.Id }.Order(), seenBySecond);

        async Task<IEnumerable<Guid>> SeenByAsync(Guid userId)
        {
            person.UserId = userId;
            var ids = await app.GetScopedService<AppDomainContext>().Projects.Select(e => e.Id).ToListAsync(TestContext.Current.CancellationToken);
            return ids.Order();
        }
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private sealed class Person : ICurrentUser
    {
        public Guid? UserId { get; set; }
    }
}
