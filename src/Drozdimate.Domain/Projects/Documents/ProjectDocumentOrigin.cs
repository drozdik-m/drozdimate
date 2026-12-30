using System.Globalization;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// Where a document came from, such as a link to a Word file or "E-mail from the client, 12 March": one line without surrounding spaces.
/// </summary>
/// <remarks>
/// Any text is allowed, because it is a note for people. An empty text means an unknown origin.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ProjectDocumentOrigin(CheckedText<ProjectDocumentOrigin> text)
    : TextValueObject<ProjectDocumentOrigin>(text), ITextValueObject<ProjectDocumentOrigin>
{
    /// <summary>
    /// The longest origin, in UTF-16 code units after trimming.
    /// </summary>
    public const int ValueMaxLength = 1_000;

    /// <summary>
    /// The code of an origin with a line break inside.
    /// </summary>
    public const string NotOneLineErrorCode = "ProjectDocumentOriginNotOneLine";

    /// <summary>
    /// The code of an origin longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ProjectDocumentOriginTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectDocument.Origin))
        .Trim()
        .Must(LineBreaks.AreMissingIn, "An origin must be on one line.").WithCode(NotOneLineErrorCode)
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage(string.Create(CultureInfo.InvariantCulture, $"An origin cannot be longer than {ValueMaxLength:N0} characters."));

    /// <inheritdoc />
    static ProjectDocumentOrigin ITextValueObject<ProjectDocumentOrigin>.New(CheckedText<ProjectDocumentOrigin> text) => new(text);
}
