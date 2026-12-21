using System.ComponentModel.DataAnnotations;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Users;

/// <summary>
/// A person's e-mail address, trimmed and lower-cased so that one mailbox has one value.
/// </summary>
/// <remarks>
/// Every rejected address has code <see cref="InvalidErrorCode"/>, whatever the rule, with the reason under <see cref="TextValueObject{TSelf}.Value"/>.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class EmailAddress(CheckedText<EmailAddress> text)
    : TextValueObject<EmailAddress>(text), ITextValueObject<EmailAddress>
{
    /// <summary>
    /// The longest address accepted (the SMTP path limit).
    /// </summary>
    public const int ValueMaxLength = 254;

    /// <summary>
    /// The code of every rejected address, whatever the rule; <c>UserErrorCodes.EmailInvalid</c> repeats it for callers.
    /// </summary>
    public const string InvalidErrorCode = "UserEmailInvalid";

    // One '@', neither first nor last: the check FluentValidation's EmailAddress() made before
    private static readonly EmailAddressAttribute Format = new();

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(Value))
        .Trim()
        .ToLowerInvariant()
        .NotEmpty().WithCode(InvalidErrorCode).WithMessage("An e-mail address is required.")
        .MaxLength(ValueMaxLength).WithCode(InvalidErrorCode).WithMessage($"An e-mail address cannot be longer than {ValueMaxLength} characters.")
        .Must(Format.IsValid, "The e-mail address is not valid.").WithCode(InvalidErrorCode);

    /// <inheritdoc />
    static EmailAddress ITextValueObject<EmailAddress>.New(CheckedText<EmailAddress> text) => new(text);
}
