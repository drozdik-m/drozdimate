using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// The statement of a risk, such as "Because of a new gateway, payments may fail, which means rework.": one line without surrounding spaces.
/// </summary>
/// <remarks>
/// The wording is a suggestion of the application, so nothing here checks it. Texts need not be unique.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class RiskText(CheckedText<RiskText> text)
    : TextValueObject<RiskText>(text), ITextValueObject<RiskText>
{
    /// <summary>
    /// The longest text, in UTF-16 code units after trimming.
    /// </summary>
    public const int ValueMaxLength = 500;

    /// <summary>
    /// The code of a text that is empty after trimming.
    /// </summary>
    public const string EmptyErrorCode = "RiskTextEmpty";

    /// <summary>
    /// The code of a text longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "RiskTextTooLong";

    /// <inheritdoc />
    /// <remarks>
    /// Every kind of line break becomes a space, because the text is one line of the list.
    /// </remarks>
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectRisk.Text))
        .Normalize(LineBreaks.ReplaceWithSpaces)
        .Trim()
        .NotEmpty().WithCode(EmptyErrorCode).WithMessage("The text of a risk cannot be empty.")
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage($"The text of a risk cannot be longer than {ValueMaxLength} characters.");

    /// <inheritdoc />
    static RiskText ITextValueObject<RiskText>.New(CheckedText<RiskText> text) => new(text);
}
