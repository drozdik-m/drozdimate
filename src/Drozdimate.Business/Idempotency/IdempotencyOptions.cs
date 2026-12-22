using FluentValidation;
using MartinDrozdik.DDD.Options;

namespace Drozdimate.Business.Idempotency;

/// <summary>
/// How long the answers of changes are kept for repeated requests (<c>App:Idempotency</c>).
/// </summary>
public class IdempotencyOptions : IValidatedAppOptions<IdempotencyOptions>
{
    /// <inheritdoc />
    public static string Section => "App:Idempotency";

    /// <inheritdoc />
    public static AbstractValidator<IdempotencyOptions> Validator { get; } = new IdempotencyOptionsValidator();

    /// <summary>
    /// Gets or sets the age at which an answer is deleted. People can repeat a request at least this long.
    /// </summary>
    public TimeSpan Retention { get; set; } = TimeSpan.FromHours(24);

    private sealed class IdempotencyOptionsValidator : AbstractValidator<IdempotencyOptions>
    {
        public IdempotencyOptionsValidator()
        {
            RuleFor(e => e.Retention)
                .InclusiveBetween(TimeSpan.FromHours(24), TimeSpan.FromDays(30));
        }
    }
}
