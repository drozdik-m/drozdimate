using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// The name of a variant, such as "Basic portal": one line without surrounding spaces.
/// </summary>
/// <remarks>
/// The value alone does not have to be unique. <see cref="VariantPlan"/> keeps the names of its variants unique, ignoring letter case and character width.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class VariantName(CheckedText<VariantName> text)
    : TextValueObject<VariantName>(text), ITextValueObject<VariantName>
{
    /// <summary>
    /// The longest name, in UTF-16 code units after trimming.
    /// </summary>
    public const int ValueMaxLength = 60;

    /// <summary>
    /// The code of a name that is empty after trimming.
    /// </summary>
    public const string EmptyErrorCode = "VariantNameEmpty";

    /// <summary>
    /// The code of a name longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "VariantNameTooLong";

    /// <inheritdoc />
    /// <remarks>
    /// Every kind of line break becomes a space, because the name is one line of a card and of the switch.
    /// </remarks>
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectVariant.Name))
        .Normalize(LineBreaks.ReplaceWithSpaces)
        .Trim()
        .NotEmpty().WithCode(EmptyErrorCode).WithMessage("The name of a variant cannot be empty.")
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage($"The name of a variant cannot be longer than {ValueMaxLength} characters.");

    /// <inheritdoc />
    static VariantName ITextValueObject<VariantName>.New(CheckedText<VariantName> text) => new(text);
}
