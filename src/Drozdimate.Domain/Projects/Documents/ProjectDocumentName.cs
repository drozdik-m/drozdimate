using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// The name of a project document, such as "Requirements v2": one line without surrounding spaces.
/// </summary>
/// <remarks>
/// The value alone does not have to be unique. <see cref="Project"/> keeps the names of its documents unique, ignoring letter case and character width.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ProjectDocumentName(CheckedText<ProjectDocumentName> text)
    : TextValueObject<ProjectDocumentName>(text), ITextValueObject<ProjectDocumentName>
{
    /// <summary>
    /// The longest name, in UTF-16 code units after trimming.
    /// </summary>
    public const int ValueMaxLength = 100;

    /// <summary>
    /// The code of a name that is empty after trimming.
    /// </summary>
    public const string EmptyErrorCode = "ProjectDocumentNameEmpty";

    /// <summary>
    /// The code of a name with a line break inside.
    /// </summary>
    public const string NotOneLineErrorCode = "ProjectDocumentNameNotOneLine";

    /// <summary>
    /// The code of a name longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ProjectDocumentNameTooLong";

    /// <inheritdoc />
    /// <remarks>
    /// The detail key is the field clients send, so a form can show the message next to it.
    /// A line break is refused, because the name is a part of one line in the context for AI.
    /// </remarks>
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectDocument.Name))
        .Trim()
        .NotEmpty().WithCode(EmptyErrorCode).WithMessage("A document name cannot be empty.")
        .Must(LineBreaks.AreMissingIn, "A document name must be on one line.").WithCode(NotOneLineErrorCode)
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage($"A document name cannot be longer than {ValueMaxLength} characters.");

    /// <inheritdoc />
    static ProjectDocumentName ITextValueObject<ProjectDocumentName>.New(CheckedText<ProjectDocumentName> text) => new(text);
}
