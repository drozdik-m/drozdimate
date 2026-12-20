using FluentValidation;
using MartinDrozdik.DDD.Options;

namespace Drozdimate.Server.Authentication;

/// <summary>
/// The Drozdimate session that follows a sign-in (<c>App:Authentication:Session</c>).
/// </summary>
public class SessionOptions : IValidatedAppOptions<SessionOptions>
{
    /// <inheritdoc />
    public static string Section => "App:Authentication:Session";

    /// <inheritdoc />
    public static AbstractValidator<SessionOptions> Validator { get; } = new SessionOptionsValidator();

    /// <summary>
    /// Gets or sets how long a session lasts without a request before it ends. Every request restarts the period.
    /// </summary>
    public TimeSpan IdleTimeout { get; set; } = TimeSpan.FromHours(8);

    private sealed class SessionOptionsValidator : AbstractValidator<SessionOptions>
    {
        public SessionOptionsValidator()
        {
            RuleFor(e => e.IdleTimeout)
                .InclusiveBetween(TimeSpan.FromMinutes(5), TimeSpan.FromDays(7));
        }
    }
}
