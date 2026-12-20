using FluentValidation;
using MartinDrozdik.DDD.Errors;
using MartinDrozdik.DDD.Exceptions;
using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Users;

/// <summary>
/// A person's e-mail address, trimmed and lower-cased so that one mailbox has one value.
/// </summary>
public class EmailAddress : ValueObject
{
    /// <summary>
    /// The longest address accepted (the SMTP path limit).
    /// </summary>
    public const int ValueMaxLength = 254;

    /// <summary>
    /// The code of every rejected address, whatever the rule; <c>UserErrorCodes.EmailInvalid</c> repeats it for callers.
    /// </summary>
    public const string InvalidErrorCode = "UserEmailInvalid";

    private EmailAddress(string value)
    {
        Value = value;
    }

    /// <summary>
    /// Gets the normalised address.
    /// </summary>
    public string Value { get; }

    /// <summary>
    /// Creates the address, normalising case and surrounding spaces.
    /// </summary>
    /// <param name="value">The address as entered or as the identity provider sent it.</param>
    /// <returns>The address.</returns>
    /// <exception cref="BusinessRuleValidationException">
    /// The address is missing, too long or malformed: code <see cref="InvalidErrorCode"/>, the reason under <see cref="Value"/>.
    /// </exception>
    public static EmailAddress Create(string? value)
    {
        var result = new EmailAddress((value ?? string.Empty).Trim().ToLowerInvariant());
        if (Validator.Instance.Validate(result).TryGetError(out var error))
        {
            // Sign-in reacts to an unusable address,
            throw new Error(InvalidErrorCode, error.Message, error.Details).ToValidationException();
        }

        return result;
    }

    /// <inheritdoc />
    public override string ToString() => Value;

    /// <summary>
    /// A valid stand-in that EF Core overwrites when it materialises a <see cref="User"/>.
    /// </summary>
    /// <returns>The placeholder address.</returns>
    internal static EmailAddress Placeholder() => new("placeholder@placeholder.invalid");

    /// <inheritdoc />
    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Value;
    }

    private sealed class Validator : AbstractValidator<EmailAddress>
    {
        public Validator()
        {
            RuleFor(e => e.Value)
                .NotEmpty()
                .WithMessage("An e-mail address is required.");
            RuleFor(e => e.Value)
                .MaximumLength(ValueMaxLength)
                .WithMessage($"An e-mail address cannot be longer than {ValueMaxLength} characters.");
            RuleFor(e => e.Value)
                .EmailAddress()
                .When(e => e.Value.Length > 0)
                .WithMessage("The e-mail address is not valid.");
        }

        public static Validator Instance { get; } = new();
    }
}
