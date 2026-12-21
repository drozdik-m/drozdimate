using MartinDrozdik.DDD.Testing.Smoke;
using MartinDrozdik.DDD.Web.Databases;

namespace Drozdimate.Server.Tests.Smoke;

/// <summary>
/// The API description is served in Development only, and without sign-in (spec FR-035).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public class OpenApiTests(ITestOutputHelper testOutputHelper)
    : OpenApiSmokeTests<Program>(new ServerAppBuilder(testOutputHelper)
        .WithEnvironment("Development")
        .WithOption<DatabaseOptions>(e => e.ConnectionString, "Server=unused;Database=None"))
{
    /// <inheritdoc />
    protected override IEnumerable<OpenApiEndpoint> GetOpenApiEndpoints() =>
    [
        new OpenApiEndpoint("/openapi/v1.json", OpenApiType.Json),
    ];
}
