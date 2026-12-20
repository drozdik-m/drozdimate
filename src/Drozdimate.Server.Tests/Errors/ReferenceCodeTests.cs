using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using Drozdimate.Server.Authentication;
using MartinDrozdik.DDD.Testing.Logging;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace Drozdimate.Server.Tests.Errors;

/// <summary>
/// An unexpected failure answers with a reference code the log also holds, and nothing technical (spec FR-032, FR-039).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ReferenceCodeTests(ITestOutputHelper testOutputHelper)
{
    private const string SecretMessage = "Connection string Password=hunter2 leaked";

    [Fact]
    public async Task Unexpected_failure_answers_with_a_reference_code_that_is_in_the_log()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper)
            .WithSession([AppRoles.User])
            .WithTestingLogger(out var logs)
            .WithEndpoints(endpoints => endpoints.MapGet("/api/test-failure", ThrowUnexpected).RequireAuthorization(Policies.AppUser))
            .Build();

        // Act
        var response = await app.CreateClient().GetAsync("/api/test-failure", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        using var problem = JsonDocument.Parse(body);

        // The response carries the W3C id (version-traceid-spanid-flags); the trace id inside is the reference code
        var traceParent = problem.RootElement.GetProperty("traceId").GetString();
        var match = Regex.Match(traceParent ?? string.Empty, "^[0-9a-f]{2}-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$");
        Assert.True(match.Success, $"traceId '{traceParent}' is not a W3C trace parent");
        var referenceCode = match.Groups[1].Value;

        Assert.DoesNotContain("hunter2", body, StringComparison.Ordinal);
        Assert.DoesNotContain(nameof(ThrowUnexpected), body, StringComparison.Ordinal);
        Assert.DoesNotContain(" at ", body, StringComparison.Ordinal);

        // The library's exception logging already writes the trace id; no extra logger is needed (research R-13)
        Assert.Contains(logs.AtLeast(LogLevel.Error), entry => entry.Message.Contains(referenceCode, StringComparison.Ordinal));
    }

    private static IResult ThrowUnexpected() => throw new InvalidOperationException(SecretMessage);
}
