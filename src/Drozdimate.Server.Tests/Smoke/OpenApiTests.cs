using MartinDrozdik.DDD.Testing.Smoke;

namespace Drozdimate.Server.Tests.Smoke;

public class OpenApiTests(ITestOutputHelper testOutputHelper)
    : OpenApiSmokeTests<Program>(new ServerAppBuilder(testOutputHelper))
{
    /// <inheritdoc />
    protected override IEnumerable<OpenApiEndpoint> GetOpenApiEndpoints() =>
    [
        new OpenApiEndpoint("/openapi/v1.json", OpenApiType.Json),
    ];
}
