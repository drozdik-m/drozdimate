using Drozdimate.Business.Api.Users;
using Drozdimate.Business.Users;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Mediator;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Users;

/// <summary>
/// Unique user data for one test class, removed from the Tests database when the class is done.
/// </summary>
/// <remarks>
/// Every record a test creates carries this instance's issuer, so cleanup deletes exactly those rows.
/// </remarks>
/// <param name="testOutputHelper">The output of the test using the data.</param>
public sealed class UserTestData(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    /// <summary>
    /// Gets the issuer unique to this instance.
    /// </summary>
    public string Issuer { get; } = $"https://idp.test/{Guid.NewGuid():N}";

    /// <summary>
    /// Gets a new unique e-mail address.
    /// </summary>
    /// <returns>The address.</returns>
    public static string NewEmail() => $"{Guid.NewGuid():N}@drozdimate.test";

    /// <summary>
    /// Gets a new unique subject.
    /// </summary>
    /// <returns>The subject.</returns>
    public static string NewSubject() => Guid.NewGuid().ToString("N");

    /// <summary>
    /// Records a sign-in through the mediator in a fresh scope, as the server's sign-in event does.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="request">The sign-in.</param>
    /// <returns>The id of the person's record.</returns>
    public static Task<Guid> SignInAsync(TestedApp<Program> app, RecordSignInRequest request)
        => app.GetScopedService<IMediator>().SendCommand<RecordSignInCommand, Guid>(new RecordSignInCommand(request), TestContext.Current.CancellationToken);

    /// <summary>
    /// Builds a sign-in request with this instance's issuer.
    /// </summary>
    /// <param name="subject">The subject.</param>
    /// <param name="email">The e-mail address.</param>
    /// <param name="displayName">The name.</param>
    /// <returns>The request.</returns>
    public RecordSignInRequest Request(string subject, string? email, string? displayName = null) => new()
    {
        Issuer = Issuer,
        Subject = subject,
        Email = email,
        DisplayName = displayName,
    };

    /// <inheritdoc />
    public async ValueTask DisposeAsync()
    {
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var context = app.GetScopedService<AppDomainContext>();
        await context.Users.Where(e => e.Identity.Issuer == Issuer).ExecuteDeleteAsync(CancellationToken.None);
    }
}
