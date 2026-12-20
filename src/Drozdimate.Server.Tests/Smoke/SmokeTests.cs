using MartinDrozdik.DDD.Testing.Smoke;

namespace Drozdimate.Server.Tests.Smoke;

public class SmokeTests(ITestOutputHelper testOutputHelper)
    : WebApplicationSmokeTests<Program>(new ServerAppBuilder(testOutputHelper))
{
}
