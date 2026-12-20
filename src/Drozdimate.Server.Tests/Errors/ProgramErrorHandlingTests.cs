using MartinDrozdik.DDD.Testing.Errors;

namespace Drozdimate.Server.Tests.Errors;

/// <summary>
/// The library's error endpoints sit behind the deny-by-default policy like any other, so the requests are signed in.
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public class ProgramErrorHandlingTests(ITestOutputHelper testOutputHelper)
    : ErrorHandlingTests<Program>(new ServerAppBuilder(testOutputHelper).WithSession([]))
{
}
