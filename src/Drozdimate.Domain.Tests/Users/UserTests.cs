using Drozdimate.Domain.Users;

namespace Drozdimate.Domain.Tests.Users;

public class UserTests
{
    private static readonly DateTimeOffset FirstSignIn = new(2026, 12, 1, 8, 0, 0, TimeSpan.Zero);

    private static readonly ExternalIdentity Identity = ExternalIdentity.Create("http://localhost:8180/realms/drozdimate", "subject-1");

    [Fact]
    public void Register_records_the_first_sign_in()
    {
        // Act
        var user = User.Register(Identity, EmailAddress.CreateOrThrow("jan@x.cz"), DisplayName.CreateOptional("Jan"), FirstSignIn);

        // Assert
        Assert.Equal(Identity, user.Identity);
        Assert.Equal(EmailAddress.CreateOrThrow("jan@x.cz"), user.Email);
        Assert.Equal(DisplayName.CreateOrThrow("Jan"), user.DisplayName);
        Assert.Equal(FirstSignIn, user.FirstSignInAt);
        Assert.Equal(FirstSignIn, user.LastSignInAt);
    }

    [Fact]
    public void Register_creates_a_version_7_id()
    {
        // Act
        var user = User.Register(Identity, EmailAddress.CreateOrThrow("jan@x.cz"), null, FirstSignIn);

        // Assert
        Assert.NotEqual(Guid.Empty, user.Id);
        Assert.Equal(7, user.Id.Version);
    }

    [Fact]
    public void Register_stores_times_in_utc()
    {
        // Arrange
        var localTime = new DateTimeOffset(2026, 12, 1, 9, 0, 0, TimeSpan.FromHours(1));

        // Act
        var user = User.Register(Identity, EmailAddress.CreateOrThrow("jan@x.cz"), null, localTime);

        // Assert
        Assert.Equal(TimeSpan.Zero, user.FirstSignInAt.Offset);
        Assert.Equal(localTime, user.FirstSignInAt);
    }

    [Fact]
    public void RecordSignIn_replaces_email_and_name_and_moves_the_last_sign_in_forward()
    {
        // Arrange
        var user = User.Register(Identity, EmailAddress.CreateOrThrow("jan@x.cz"), DisplayName.CreateOptional("Jan"), FirstSignIn);
        var later = FirstSignIn.AddDays(3);

        // Act
        user.RecordSignIn(EmailAddress.CreateOrThrow("jan.novak@x.cz"), DisplayName.CreateOptional("Jan Novák"), later);

        // Assert
        Assert.Equal(EmailAddress.CreateOrThrow("jan.novak@x.cz"), user.Email);
        Assert.Equal(DisplayName.CreateOrThrow("Jan Novák"), user.DisplayName);
        Assert.Equal(FirstSignIn, user.FirstSignInAt);
        Assert.Equal(later, user.LastSignInAt);
    }

    [Fact]
    public void RecordSignIn_without_a_name_clears_the_stored_name()
    {
        // Arrange
        var user = User.Register(Identity, EmailAddress.CreateOrThrow("jan@x.cz"), DisplayName.CreateOptional("Jan"), FirstSignIn);

        // Act
        user.RecordSignIn(EmailAddress.CreateOrThrow("jan@x.cz"), null, FirstSignIn.AddHours(1));

        // Assert
        Assert.Null(user.DisplayName);
    }

    [Fact]
    public void RecordSignIn_with_an_older_time_keeps_the_last_sign_in()
    {
        // Arrange
        var user = User.Register(Identity, EmailAddress.CreateOrThrow("jan@x.cz"), null, FirstSignIn);
        var latest = FirstSignIn.AddHours(2);
        user.RecordSignIn(EmailAddress.CreateOrThrow("jan@x.cz"), null, latest);

        // Act
        user.RecordSignIn(EmailAddress.CreateOrThrow("jan@x.cz"), null, FirstSignIn.AddHours(1));

        // Assert
        Assert.Equal(latest, user.LastSignInAt);
    }

    [Fact]
    public void RecordSignIn_regenerates_the_concurrency_token()
    {
        // Arrange
        var user = User.Register(Identity, EmailAddress.CreateOrThrow("jan@x.cz"), null, FirstSignIn);
        var tokenBefore = user.ConcurrencyToken;

        // Act
        user.RecordSignIn(EmailAddress.CreateOrThrow("jan@x.cz"), null, FirstSignIn.AddHours(1));

        // Assert
        Assert.NotEqual(tokenBefore, user.ConcurrencyToken);
    }

    [Fact]
    public void RecordSignIn_never_changes_the_identity()
    {
        // Arrange
        var user = User.Register(Identity, EmailAddress.CreateOrThrow("jan@x.cz"), null, FirstSignIn);
        var id = user.Id;

        // Act
        user.RecordSignIn(EmailAddress.CreateOrThrow("someone.else@x.cz"), DisplayName.CreateOptional("Someone Else"), FirstSignIn.AddDays(1));

        // Assert
        Assert.Equal(Identity, user.Identity);
        Assert.Equal(id, user.Id);
    }
}
