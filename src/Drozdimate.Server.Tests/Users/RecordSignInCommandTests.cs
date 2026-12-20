using Drozdimate.Business.Api.Users;
using Drozdimate.Infrastructure;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Time.Testing;

namespace Drozdimate.Server.Tests.Users;

public sealed class RecordSignInCommandTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private static readonly DateTimeOffset Start = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);

    private readonly UserTestData _data = new(testOutputHelper);

    [Fact]
    public async Task First_sign_in_creates_one_record()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithFakeTime(Start).Build();
        var subject = UserTestData.NewSubject();
        var email = UserTestData.NewEmail();

        // Act
        var id = await UserTestData.SignInAsync(app, _data.Request(subject, email, "Jana Nováková"));

        // Assert
        var users = await UsersOfAsync(app);
        var user = Assert.Single(users);
        Assert.Equal(id, user.Id);
        Assert.Equal(subject, user.Identity.Subject);
        Assert.Equal(email, user.Email.Value);
        Assert.Equal("Jana Nováková", user.DisplayName?.Value);
        Assert.Equal(Start, user.FirstSignInAt);
        Assert.Equal(Start, user.LastSignInAt);
    }

    [Fact]
    public async Task Later_sign_in_updates_name_email_and_time_without_a_second_record()
    {
        // Arrange
        var time = new FakeTimeProvider(Start);
        await using var app = new ServerAppBuilder(testOutputHelper).WithFakeTime(time).Build();
        var subject = UserTestData.NewSubject();
        var firstId = await UserTestData.SignInAsync(app, _data.Request(subject, UserTestData.NewEmail(), "Jana"));
        time.Advance(TimeSpan.FromDays(2));
        var newEmail = UserTestData.NewEmail();

        // Act
        var secondId = await UserTestData.SignInAsync(app, _data.Request(subject, newEmail, "Jana Nováková"));

        // Assert
        Assert.Equal(firstId, secondId);
        var user = Assert.Single(await UsersOfAsync(app));
        Assert.Equal(newEmail, user.Email.Value);
        Assert.Equal("Jana Nováková", user.DisplayName?.Value);
        Assert.Equal(Start, user.FirstSignInAt);
        Assert.Equal(Start.AddDays(2), user.LastSignInAt);
    }

    [Fact]
    public async Task Sign_in_without_a_name_stores_no_name()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();

        // Act
        await UserTestData.SignInAsync(app, _data.Request(UserTestData.NewSubject(), UserTestData.NewEmail(), displayName: null));

        // Assert
        var user = Assert.Single(await UsersOfAsync(app));
        Assert.Null(user.DisplayName);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public async Task Sign_in_without_an_email_is_rejected_and_creates_no_record(string? email)
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();

        // Act
        var code = await FailureCodeOfAsync(() => UserTestData.SignInAsync(app, _data.Request(UserTestData.NewSubject(), email)));

        // Assert
        Assert.Equal(UserErrorCodes.EmailInvalid, code);
        Assert.Empty(await UsersOfAsync(app));
    }

    [Fact]
    public async Task Sign_in_with_a_malformed_email_is_rejected()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();

        // Act
        var code = await FailureCodeOfAsync(() => UserTestData.SignInAsync(app, _data.Request(UserTestData.NewSubject(), "not-an-email")));

        // Assert
        Assert.Equal(UserErrorCodes.EmailInvalid, code);
        Assert.Empty(await UsersOfAsync(app));
    }

    [Fact]
    public async Task Sign_in_with_an_over_long_email_is_rejected()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var email = new string('a', UserLimits.EmailMaxLength) + "@x.cz";

        // Act
        var code = await FailureCodeOfAsync(() => UserTestData.SignInAsync(app, _data.Request(UserTestData.NewSubject(), email)));

        // Assert
        Assert.Equal(UserErrorCodes.EmailInvalid, code);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Email_held_by_another_subject_is_rejected_and_the_other_record_is_unchanged(bool differentCase)
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var email = UserTestData.NewEmail();
        var ownerId = await UserTestData.SignInAsync(app, _data.Request(UserTestData.NewSubject(), email, "Owner"));
        var attemptedEmail = differentCase ? email.ToUpperInvariant() : email;

        // Act
        var exception = await Assert.ThrowsAnyAsync<BusinessRuleException>(
            () => UserTestData.SignInAsync(app, _data.Request(UserTestData.NewSubject(), attemptedEmail, "Intruder")));

        // Assert
        Assert.Equal(UserErrorCodes.EmailTaken, exception.Code?.Key);
        Assert.Equal(["The e-mail address belongs to another user."], exception.DetailsDictionary[nameof(RecordSignInRequest.Email)]);
        var owner = Assert.Single(await UsersOfAsync(app));
        Assert.Equal(ownerId, owner.Id);
        Assert.Equal("Owner", owner.DisplayName?.Value);
    }

    [Fact]
    public async Task Email_change_for_the_same_subject_updates_the_same_record()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var subject = UserTestData.NewSubject();
        var id = await UserTestData.SignInAsync(app, _data.Request(subject, UserTestData.NewEmail()));
        var changedEmail = UserTestData.NewEmail();

        // Act
        var idAfterChange = await UserTestData.SignInAsync(app, _data.Request(subject, changedEmail));

        // Assert
        Assert.Equal(id, idAfterChange);
        var user = Assert.Single(await UsersOfAsync(app));
        Assert.Equal(changedEmail, user.Email.Value);
    }

    [Fact]
    public async Task Two_simultaneous_first_sign_ins_create_exactly_one_record()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var request = _data.Request(UserTestData.NewSubject(), UserTestData.NewEmail());

        // Act: separate scopes, as two browser tabs completing sign-in at once
        var ids = await Task.WhenAll(UserTestData.SignInAsync(app, request), UserTestData.SignInAsync(app, request));

        // Assert
        Assert.Equal(ids[0], ids[1]);
        Assert.Single(await UsersOfAsync(app));
    }

    [Fact]
    public async Task Hundred_sequential_sign_ins_keep_one_record()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        var request = _data.Request(UserTestData.NewSubject(), UserTestData.NewEmail());
        var ids = new HashSet<Guid>();

        // Act
        for (var i = 0; i < 100; i++)
        {
            ids.Add(await UserTestData.SignInAsync(app, request));
        }

        // Assert
        Assert.Single(ids);
        Assert.Single(await UsersOfAsync(app));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    /// <summary>
    /// Gets the code of the validation error <paramref name="action"/> is refused with.
    /// </summary>
    private static async Task<string?> FailureCodeOfAsync(Func<Task<Guid>> action)
    {
        var exception = await Assert.ThrowsAnyAsync<BusinessRuleValidationException>(action);
        return exception.Code?.Key;
    }

    private Task<List<Domain.Users.User>> UsersOfAsync(TestedApp<Program> app)
    {
        var context = app.GetScopedService<AppDomainContext>();
        return context.Users.AsNoTracking()
            .Where(e => e.Identity.Issuer == _data.Issuer)
            .ToListAsync(TestContext.Current.CancellationToken);
    }
}
