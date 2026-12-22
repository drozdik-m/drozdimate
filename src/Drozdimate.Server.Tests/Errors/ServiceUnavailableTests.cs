using System.Net;
using System.Text.Json;
using Drozdimate.Infrastructure.Databases;
using Drozdimate.Server.Authentication;
using MartinDrozdik.DDD.Web.Databases;
using MartinDrozdik.DDD.Web.Middlewares.Exceptions;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;

namespace Drozdimate.Server.Tests.Errors;

/// <summary>
/// An unreachable database answers 503 with a retry hint, not 500 (spec FR-039).
/// The library's handler answers; <see cref="SqlServerUnavailableDetector"/> tells it which SQL Server errors count.
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ServiceUnavailableTests(ITestOutputHelper testOutputHelper)
{
    // Port 1 on the loopback refuses at once; nothing listens there
    private const string UnreachableDatabase = "Server=tcp:127.0.0.1,1;Database=DrozdimateTests;Connect Timeout=1;Encrypt=false";

    /// <summary>
    /// Gets every SQL Server error number the detector treats as a connection failure.
    /// </summary>
    public static TheoryData<int> ConnectionErrorNumbers => [.. SqlServerUnavailableDetector.ConnectionErrorNumbers];

    [Fact]
    public async Task Unreachable_database_answers_503_with_retry_after()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper)
            .WithSession([AppRoles.User, AppRoles.Admin])
            .WithOption<DatabaseOptions>(e => e.ConnectionString, UnreachableDatabase)
            .Build();

        // Act
        var response = await app.CreateClient().GetAsync("/api/admin/summary", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(TimeSpan.FromSeconds(DatabaseUnavailableExceptionHandler.RetryAfterSeconds), response.Headers.RetryAfter?.Delta);

        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        Assert.Equal(503, problem.RootElement.GetProperty("status").GetInt32());
        Assert.True(problem.RootElement.TryGetProperty("traceId", out _));
    }

    [Fact]
    public void Server_registers_the_sql_server_detector()
    {
        // Arrange
        using var app = new ServerAppBuilder(testOutputHelper).Build();

        // Act
        var detectors = app.Services.GetServices<IDatabaseUnavailableDetector>();

        // Assert
        Assert.Single(detectors, detector => detector is SqlServerUnavailableDetector);
    }

    [Theory]
    [MemberData(nameof(ConnectionErrorNumbers))]
    public void Connection_errors_count_as_unavailable(int number)
    {
        // Arrange
        var detector = new SqlServerUnavailableDetector();

        // Act & Assert
        Assert.True(detector.IsUnavailable(SqlExceptions.WithNumber(number)));
    }

    [Theory]
    [InlineData(208)] // invalid object name
    [InlineData(547)] // constraint conflict
    [InlineData(1205)] // deadlock victim
    [InlineData(2601)] // duplicate key in a unique index
    [InlineData(2627)] // unique constraint violation
    public void Errors_in_the_query_itself_do_not_count(int number)
    {
        // Arrange
        var detector = new SqlServerUnavailableDetector();

        // Act & Assert
        Assert.False(detector.IsUnavailable(SqlExceptions.WithNumber(number)));
    }

    [Theory]
    [InlineData(20, true)] // refused connection on Linux
    [InlineData(11, false)] // query cancelled by the caller
    public void Errors_without_a_number_count_only_when_they_end_the_connection(byte errorClass, bool unavailable)
    {
        // Arrange
        var detector = new SqlServerUnavailableDetector();

        // Act & Assert
        Assert.Equal(unavailable, detector.IsUnavailable(SqlExceptions.WithNumber(0, errorClass)));
    }

    [Fact]
    public void Other_exceptions_do_not_count()
    {
        // Arrange
        var detector = new SqlServerUnavailableDetector();

        // Act & Assert
        Assert.False(detector.IsUnavailable(new TimeoutException("Not a SqlException")));
    }

    [Fact]
    public void Library_handler_finds_a_wrapped_connection_error_through_the_detector()
    {
        // Arrange
        var handler = new DatabaseUnavailableExceptionHandler(
            new TestHostEnvironment(),
            [new SqlServerUnavailableDetector()],
            NullLogger<DatabaseUnavailableExceptionHandler>.Instance);
        var wrapped = new InvalidOperationException("An exception has been raised that is likely due to a transient failure.", SqlExceptions.WithNumber(10061));
        var unrelated = new InvalidOperationException("Sequence contains no elements", SqlExceptions.WithNumber(2627));

        // Act & Assert
        Assert.True(handler.IsDatabaseUnavailable(wrapped));
        Assert.False(handler.IsDatabaseUnavailable(unrelated));
    }

    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Testing";

        public string ApplicationName { get; set; } = "Drozdimate.Server.Tests";

        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;

        public Microsoft.Extensions.FileProviders.IFileProvider ContentRootFileProvider { get; set; } = new Microsoft.Extensions.FileProviders.NullFileProvider();
    }
}
