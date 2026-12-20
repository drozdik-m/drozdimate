using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Testing;
using MartinDrozdik.DDD.Testing.Contexts;

namespace Drozdimate.Server.Tests.Contexts;

/// <summary>
/// Checks the EF Core mapping against the published Tests database.
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AppDomainContextTests(ITestOutputHelper testOutputHelper)
    : SqlDbContextIntegrationTests<AppDomainContext>, IDisposable
{
    private readonly TestedApp<Program> _app = new ServerAppBuilder(testOutputHelper).Build();

    public void Dispose() => _app.Dispose();

    /// <inheritdoc />
    protected override AppDomainContext GetContext() => _app.GetScopedService<AppDomainContext>();
}
