using Drozdimate.Server.Authentication;
using Microsoft.Extensions.Options;

namespace Drozdimate.Server.Tests.Authentication;

/// <summary>
/// The sign-in settings are checked at startup, so a deployment cannot run with a half-configured provider
/// (contracts/configuration.md, spec FR-006, FR-022).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AuthenticationOptionsTests(ITestOutputHelper testOutputHelper)
{
    [Fact]
    public void Complete_provider_settings_are_valid()
    {
        // Act
        var result = OidcOptions.Validator.Validate(ValidOidc());

        // Assert
        Assert.True(result.IsValid, result.ToString());
    }

    [Theory]
    [InlineData("", "test-client", "test-secret", "")]
    [InlineData("not-a-uri", "test-client", "test-secret", "")]
    [InlineData("/realms/relative", "test-client", "test-secret", "")]
    [InlineData("file:///realms/test", "test-client", "test-secret", "")]
    [InlineData("https://idp.test/realms/test", "", "test-secret", "")]
    [InlineData("https://idp.test/realms/test", "test-client", "", "")]
    [InlineData("https://idp.test/realms/test", "test-client", "test-secret", "profile,email")]
    public void Incomplete_provider_settings_are_rejected(string authority, string clientId, string clientSecret, string scopes)
    {
        // Arrange
        var options = ValidOidc();
        options.Authority = authority;
        options.ClientId = clientId;
        options.ClientSecret = clientSecret;
        options.Scopes = [.. scopes.Split(',', StringSplitOptions.RemoveEmptyEntries)];

        // Act
        var result = OidcOptions.Validator.Validate(options);

        // Assert
        Assert.False(result.IsValid);
    }

    [Fact]
    public void Default_scopes_are_used_when_none_are_set()
    {
        // Act & Assert
        Assert.Equal(["openid", "profile", "email"], ValidOidc().GetScopes());
    }

    [Theory]
    [InlineData("00:04:59", false)]
    [InlineData("00:05:00", true)]
    [InlineData("08:00:00", true)]
    [InlineData("7.00:00:00", true)]
    [InlineData("7.00:00:01", false)]
    public void Idle_timeout_is_between_five_minutes_and_seven_days(string idleTimeout, bool valid)
    {
        // Arrange
        var options = new SessionOptions { IdleTimeout = TimeSpan.Parse(idleTimeout, System.Globalization.CultureInfo.InvariantCulture) };

        // Act
        var result = SessionOptions.Validator.Validate(options);

        // Assert
        Assert.Equal(valid, result.IsValid);
    }

    [Fact]
    public void Session_ends_after_eight_idle_hours_by_default()
    {
        // Act & Assert
        Assert.Equal(TimeSpan.FromHours(8), new SessionOptions().IdleTimeout);
    }

    [Fact]
    public async Task Server_does_not_start_without_a_provider_authority()
    {
        // Arrange
        await using var app = new ServerAppBuilder(testOutputHelper).WithOption<OidcOptions>(e => e.Authority, string.Empty).Build();

        // Act
        var exception = Record.Exception(() => app.CreateClient());

        // Assert
        Assert.NotNull(exception);
        Assert.Contains(
            FlattenMessages(exception),
            message => message.Contains(nameof(OidcOptions.Authority), StringComparison.Ordinal));
    }

    private static OidcOptions ValidOidc() => new()
    {
        Authority = "https://idp.test/realms/test",
        ClientId = "test-client",
        ClientSecret = "test-secret",
    };

    private static IEnumerable<string> FlattenMessages(Exception exception)
    {
        for (var current = exception; current != null; current = current.InnerException)
        {
            yield return current.Message;
            if (current is OptionsValidationException validation)
            {
                foreach (var failure in validation.Failures)
                {
                    yield return failure;
                }
            }

            if (current is AggregateException aggregate)
            {
                foreach (var message in aggregate.InnerExceptions.SelectMany(FlattenMessages))
                {
                    yield return message;
                }
            }
        }
    }
}
