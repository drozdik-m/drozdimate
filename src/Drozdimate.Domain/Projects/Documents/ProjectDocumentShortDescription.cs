using System.Globalization;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// A few sentences of Markdown that say what a document is about, kept exactly as the person wrote them.
/// </summary>
/// <remarks>
/// The rules neither trim nor rewrite it. An empty text means no short description.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ProjectDocumentShortDescription(CheckedText<ProjectDocumentShortDescription> text)
    : TextValueObject<ProjectDocumentShortDescription>(text), ITextValueObject<ProjectDocumentShortDescription>
{
    /// <summary>
    /// The longest short description, in UTF-16 code units.
    /// </summary>
    public const int ValueMaxLength = 1_000;

    /// <summary>
    /// The code of a short description longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ProjectDocumentShortDescriptionTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectDocument.ShortDescription))
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage(string.Create(CultureInfo.InvariantCulture, $"A short description cannot be longer than {ValueMaxLength:N0} characters."));

    /// <inheritdoc />
    static ProjectDocumentShortDescription ITextValueObject<ProjectDocumentShortDescription>.New(CheckedText<ProjectDocumentShortDescription> text) => new(text);
}
