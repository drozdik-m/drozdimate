using Drozdimate.Business.Idempotency;
using MartinDrozdik.DDD.Testing.RecurringTasks;

namespace Drozdimate.Server.Tests.Idempotency;

/// <summary>
/// The clean-up task is registered with a valid schedule and all its dependencies.
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public class IdempotencyCleanupTaskSmokeTests(ITestOutputHelper testOutputHelper)
    : RecurringTaskSmokeTests<Program, IdempotencyCleanupTask>(new ServerAppBuilder(testOutputHelper))
{
}
