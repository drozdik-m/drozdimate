using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Boundaries;

/// <summary>
/// The statement of a boundary, such as "Must run in the client's Azure.": one line without surrounding spaces.
/// </summary>
/// <remarks>
/// Texts need not be unique, not even within one type.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class BoundaryText(CheckedText<BoundaryText> text)
    : TextValueObject<BoundaryText>(text), ITextValueObject<BoundaryText>
{
    /// <summary>
    /// The longest text, in UTF-16 code units after trimming.
    /// </summary>
    public const int ValueMaxLength = 500;

    /// <summary>
    /// The code of a text that is empty after trimming.
    /// </summary>
    public const string EmptyErrorCode = "BoundaryTextEmpty";

    /// <summary>
    /// The code of a text longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "BoundaryTextTooLong";

    /// <inheritdoc />
    /// <remarks>
    /// Every kind of line break becomes a space, because the text is one line of the context for AI.
    /// </remarks>
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectBoundary.Text))
        .Normalize(LineBreaks.ReplaceWithSpaces)
        .Trim()
        .NotEmpty().WithCode(EmptyErrorCode).WithMessage("The text of a boundary cannot be empty.")
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage($"The text of a boundary cannot be longer than {ValueMaxLength} characters.");

    /// <inheritdoc />
    static BoundaryText ITextValueObject<BoundaryText>.New(CheckedText<BoundaryText> text) => new(text);
}
