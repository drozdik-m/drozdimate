using System.Net.Http.Json;
using Drozdimate.Business.Api.Users;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Users;
using MartinDrozdik.DDD.Testing;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Drozdimate.Server.Tests.Admin;

/// <summary>
/// <c>GET /api/admin/summary</c> (contracts/http-api.md).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AdminEndpointsTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly UserTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Summary_counts_the_records()
    {
        // Arrange: other tests share the database and add and remove their own rows, so only a lower bound is stable
        await using var app = new ServerAppBuilder(testOutputHelper).WithSession([AppRoles.User, AppRoles.Admin]).Build();
        await UserTestData.SignInAsync(app, _data.Request(UserTestData.NewSubject(), UserTestData.NewEmail()));
        var client = app.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });

        // Act
        var summary = await client.GetFromJsonAsync<AdminSummaryModel>("/api/admin/summary", TestContext.Current.CancellationToken);

        // Assert
        Assert.NotNull(summary);
        Assert.True(summary.UserCount >= 1, $"Expected the inserted row to be counted, got {summary.UserCount}");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}
