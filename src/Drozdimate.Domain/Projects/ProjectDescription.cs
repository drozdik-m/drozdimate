using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// The Markdown description of a project, kept exactly as the person wrote it.
/// </summary>
/// <remarks>
/// Any text is valid Markdown, so the only rule is the length; an empty text means no description.
/// The rules neither trim nor rewrite it: line breaks, indentation and blank lines are part of the text.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ProjectDescription(CheckedText<ProjectDescription> text)
    : TextValueObject<ProjectDescription>(text), ITextValueObject<ProjectDescription>
{
    /// <summary>
    /// The longest description, in UTF-16 code units (what .NET, JavaScript and <c>NVARCHAR</c> all count).
    /// </summary>
    public const int ValueMaxLength = 50_000;

    /// <summary>
    /// The code of a description longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ProjectDescriptionTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(Project.Description))
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage($"A project description cannot be longer than {ValueMaxLength} characters.");

    /// <inheritdoc />
    static ProjectDescription ITextValueObject<ProjectDescription>.New(CheckedText<ProjectDescription> text) => new(text);
}
