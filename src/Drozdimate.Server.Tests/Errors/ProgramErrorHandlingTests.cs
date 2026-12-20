using MartinDrozdik.DDD.Testing.Errors;

namespace Drozdimate.Server.Tests.Errors;

public class ProgramErrorHandlingTests(ITestOutputHelper testOutputHelper)
    : ErrorHandlingTests<Program>(new ServerAppBuilder(testOutputHelper))
{
}
