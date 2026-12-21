using MartinDrozdik.DDD.Extensions;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Users;

/// <summary>
/// The name a person is shown under, such as "Jana Nováková".
/// </summary>
/// <param name="text">The checked text.</param>
public sealed class DisplayName(CheckedText<DisplayName> text)
    : TextValueObject<DisplayName>(text), ITextValueObject<DisplayName>
{
    /// <summary>
    /// The longest name kept.
    /// </summary>
    public const int ValueMaxLength = 200;

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(Value))
        .Trim()
        .NotEmpty().WithMessage("A display name cannot be empty.")
        .MaxLength(ValueMaxLength).WithMessage($"A display name cannot be longer than {ValueMaxLength} characters.");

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

        return CreateOrThrow(value.Trim().Truncate(ValueMaxLength));
    }

    /// <inheritdoc />
    static DisplayName ITextValueObject<DisplayName>.New(CheckedText<DisplayName> text) => new(text);
}
