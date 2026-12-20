using FluentValidation;
using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Users;

/// <summary>
/// The name a person is shown under, such as "Jana Nováková".
/// </summary>
public class DisplayName : ValueObject
{
    /// <summary>
    /// The longest name kept.
    /// </summary>
    public const int ValueMaxLength = 200;

    private DisplayName(string value)
    {
        Value = value;
    }

    /// <summary>
    /// Gets the name.
    /// </summary>
    public string Value { get; }

    /// <summary>
    /// Creates a name from a value that must be valid as given.
    /// </summary>
    /// <param name="value">The name to keep.</param>
    /// <returns>The validated name.</returns>
    public static DisplayName Create(string value)
    {
        var result = new DisplayName((value ?? string.Empty).Trim());
        Validator.Instance.ValidateAndThrowBusiness(result);
        return result;
    }

    /// <summary>
    /// Creates a name from what an identity provider reports, which may be absent or too long.
    /// </summary>
    /// <remarks>
    /// A provider's name never blocks sign-in: a missing name gives no name, and a long one is cut to <see cref="ValueMaxLength"/>.
    /// </remarks>
    /// <param name="value">The reported name, if any.</param>
    /// <returns>The name, or <see langword="null"/> when none was reported.</returns>
    public static DisplayName? CreateOptional(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        return Create(value.Trim().Truncate(ValueMaxLength));
    }

    /// <inheritdoc />
    public override string ToString() => Value;

    /// <inheritdoc />
    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Value;
    }

    private sealed class Validator : AbstractValidator<DisplayName>
    {
        public Validator()
        {
            RuleFor(e => e.Value)
                .NotEmpty()
                .WithMessage("A display name cannot be empty.");
            RuleFor(e => e.Value)
                .MaximumLength(ValueMaxLength)
                .WithMessage($"A display name cannot be longer than {ValueMaxLength} characters.");
        }

        public static Validator Instance { get; } = new();
    }
}
