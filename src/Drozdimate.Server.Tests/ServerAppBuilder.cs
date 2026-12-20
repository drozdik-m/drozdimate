using MartinDrozdik.DDD.Testing;
using MartinDrozdik.DDD.Web.Databases;

namespace Drozdimate.Server.Tests;

/// <summary>
/// Builds the server for integration tests, pointed at the Tests database (Tests.publish.xml of db/DrozdimateDb).
/// </summary>
public class ServerAppBuilder : TestedAppBuilder<Program>
{
    private const string TestsConnectionString = "Server=MARTINPC\\DB;Database=DrozdimateTests;Trusted_Connection=True;Encrypt=false;MultipleActiveResultSets=true";

    public ServerAppBuilder(ITestOutputHelper testOutputHelper)
        : base(testOutputHelper)
    {
        WithOption<DatabaseOptions>(e => e.ConnectionString, TestsConnectionString);
    }
}
