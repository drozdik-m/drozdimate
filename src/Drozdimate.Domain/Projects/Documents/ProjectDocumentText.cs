using System.Globalization;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// The Markdown content of a document, kept exactly as the person wrote it.
/// </summary>
/// <remarks>
/// Any text is valid Markdown, so the only rule is the length; an empty text means no content yet.
/// The rules neither trim nor rewrite it: line breaks, indentation and blank lines are part of the text.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ProjectDocumentText(CheckedText<ProjectDocumentText> text)
    : TextValueObject<ProjectDocumentText>(text), ITextValueObject<ProjectDocumentText>
{
    /// <summary>
    /// The longest content, in UTF-16 code units (what .NET, JavaScript and <c>NVARCHAR</c> all count).
    /// </summary>
    public const int ValueMaxLength = 200_000;

    /// <summary>
    /// The code of a content longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ProjectDocumentContentTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectDocument.Content))
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage(string.Create(CultureInfo.InvariantCulture, $"The content of a document cannot be longer than {ValueMaxLength:N0} characters."));

    /// <inheritdoc />
    static ProjectDocumentText ITextValueObject<ProjectDocumentText>.New(CheckedText<ProjectDocumentText> text) => new(text);
}
