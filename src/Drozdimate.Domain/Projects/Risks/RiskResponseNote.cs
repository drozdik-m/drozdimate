using System.Globalization;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// What exactly the team does about a risk, as plain text, kept exactly as the person wrote it.
/// </summary>
/// <remarks>
/// It is independent of the chosen <see cref="RiskResponse"/>, so it stays when the response is removed.
/// The rules neither trim nor rewrite it. An empty text means no note.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class RiskResponseNote(CheckedText<RiskResponseNote> text)
    : TextValueObject<RiskResponseNote>(text), ITextValueObject<RiskResponseNote>
{
    /// <summary>
    /// The longest note, in UTF-16 code units.
    /// </summary>
    public const int ValueMaxLength = 5_000;

    /// <summary>
    /// The code of a note longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "RiskResponseNoteTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectRisk.ResponseNote))
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage(string.Create(CultureInfo.InvariantCulture, $"The note about a response cannot be longer than {ValueMaxLength:N0} characters."));

    /// <inheritdoc />
    static RiskResponseNote ITextValueObject<RiskResponseNote>.New(CheckedText<RiskResponseNote> text) => new(text);
}
