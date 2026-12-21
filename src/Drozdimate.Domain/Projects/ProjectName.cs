using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// The name of a project, such as "Garden 2027", without surrounding spaces.
/// </summary>
/// <remarks>
/// Names need not be unique: two projects, even of one person, may share a name.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ProjectName(CheckedText<ProjectName> text)
    : TextValueObject<ProjectName>(text), ITextValueObject<ProjectName>
{
    /// <summary>
    /// The longest name, in UTF-16 code units after trimming.
    /// </summary>
    public const int ValueMaxLength = 100;

    /// <summary>
    /// The code of a name that is empty after trimming.
    /// </summary>
    public const string EmptyErrorCode = "ProjectNameEmpty";

    /// <summary>
    /// The code of a name longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ProjectNameTooLong";

    /// <inheritdoc />
    /// <remarks>
    /// The detail key is the field clients send, so a form can show the message next to it.
    /// </remarks>
    public static TextRules Rules { get; } = TextRules.For(nameof(Project.Name))
        .Trim()
        .NotEmpty().WithCode(EmptyErrorCode).WithMessage("A project name cannot be empty.")
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage($"A project name cannot be longer than {ValueMaxLength} characters.");

    /// <inheritdoc />
    static ProjectName ITextValueObject<ProjectName>.New(CheckedText<ProjectName> text) => new(text);
}
