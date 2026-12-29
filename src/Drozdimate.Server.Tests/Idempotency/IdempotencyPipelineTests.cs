using Drozdimate.Business.Idempotency;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Tests.Projects;

namespace Drozdimate.Server.Tests.Idempotency;

/// <summary>
/// A command needs no project to take effect once. The commands on projects are tested through their endpoints.
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class IdempotencyPipelineTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task A_repeat_of_a_command_without_a_project_gets_the_first_answer()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var context = app.GetScopedService<AppDomainContext>();
        var pipeline = new IdempotencyPipeline<CountCommand, int>(context, TimeProvider.System);
        var command = new CountCommand(await _data.CreateUserAsync(), Guid.NewGuid());
        var runs = 0;

        // Act
        var first = await pipeline.HandleAsync(command, _ => Task.FromResult(++runs), TestContext.Current.CancellationToken);
        await context.SaveChangesAsync(TestContext.Current.CancellationToken);
        var repeated = await pipeline.HandleAsync(command, _ => Task.FromResult(++runs), TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(1, first);
        Assert.Equal(1, repeated);
        Assert.Equal(1, runs);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private sealed record CountCommand(Guid UserId, Guid IdempotencyKey) : IIdempotentCommand
    {
        /// <inheritdoc />
        public object Content => new { };
    }
}
