using System.Data.Common;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Authentication;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// Lets another request finish in the middle of one: between its loading and its saving, or right before its loading.
/// </summary>
/// <param name="other">The other request; it must succeed.</param>
/// <param name="marker">The text of the command that waits for the other request.</param>
internal sealed class RaceInterceptor(Func<Task<HttpResponseMessage>> other, string marker) : DbCommandInterceptor
{
    /// <summary>
    /// Part of the command that loads a project.
    /// </summary>
    public const string LoadMarker = "FROM [projects].[Project]";

    // EF starts the first command of a save with it, before any row is locked
    private const string SaveMarker = "SET NOCOUNT ON";

    private bool _isDone;

    /// <summary>
    /// Builds an app whose first save, or first command with another marker, waits until the other request is done.
    /// </summary>
    /// <param name="testOutputHelper">The test output.</param>
    /// <param name="userId">The signed-in person.</param>
    /// <param name="other">The other request, sent through another app.</param>
    /// <param name="marker">The text of the command that waits.</param>
    /// <returns>The app; the caller disposes it.</returns>
    public static TestedApp<Program> AppWithRace(ITestOutputHelper testOutputHelper, Guid userId, Func<Task<HttpResponseMessage>> other, string marker = SaveMarker)
    {
        var interceptor = new RaceInterceptor(other, marker);
        return new ServerAppBuilder(testOutputHelper)
            .WithSession([AppRoles.User], userId)
            .WithServices(services => services.ConfigureDbContext<AppDomainContext>(options => options.AddInterceptors(interceptor)))
            .Build();
    }

    /// <inheritdoc />
    public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
        DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
    {
        if (!_isDone && command.CommandText.Contains(marker, StringComparison.Ordinal))
        {
            _isDone = true;
            var response = await other();
            Assert.True(response.IsSuccessStatusCode, $"The other request failed: {response.StatusCode}.");
        }

        return await base.ReaderExecutingAsync(command, eventData, result, cancellationToken);
    }
}
