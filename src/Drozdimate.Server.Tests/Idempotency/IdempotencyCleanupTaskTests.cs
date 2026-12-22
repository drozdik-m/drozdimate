using Drozdimate.Business.Idempotency;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Idempotency;
using Drozdimate.Server.Tests.Projects;
using MartinDrozdik.DDD.Testing.RecurringTasks;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Idempotency;

/// <summary>
/// The hourly task deletes stored answers once nobody can repeat their request any more.
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class IdempotencyCleanupTaskTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Answers_older_than_the_retention_are_deleted()
    {
        // Arrange: long ago, so the task does not reach the answers of tests running at the same time
        var now = new DateTimeOffset(2001, 1, 2, 12, 0, 0, TimeSpan.Zero);
        var retention = new IdempotencyOptions().Retention;
        var user = await _data.CreateUserAsync();
        await using var app = new ServerAppBuilder(testOutputHelper).WithFakeTime(now).Build();
        var old = Request(user, now - retention - TimeSpan.FromSeconds(1));
        var recent = Request(user, now - retention + TimeSpan.FromSeconds(1));
        var context = app.GetScopedService<AppDomainContext>();
        context.AddRange(old, recent);
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);

        // Act
        await app.RunRecurringTaskAsync<IdempotencyCleanupTask>(TestContext.Current.CancellationToken);

        // Assert
        var kept = await context.Set<IdempotentRequest>().AsNoTracking().Where(e => e.UserId == user).Select(e => e.Id).ToListAsync(TestContext.Current.CancellationToken);
        Assert.Equal([recent.Id], kept);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static IdempotentRequest Request(Guid userId, DateTimeOffset createdAt) => new()
    {
        UserId = userId,
        Key = Guid.NewGuid(),
        Operation = "Test",
        RequestHash = new byte[IdempotentRequest.RequestHashLength],
        Answer = "{}",
        CreatedAt = createdAt,
    };
}
