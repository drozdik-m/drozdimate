using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// The name of a project area, such as "Analysis", without surrounding spaces.
/// </summary>
/// <remarks>
/// The value alone does not have to be unique. <see cref="Project"/> keeps the names of its areas unique, ignoring letter case and character width.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ProjectAreaName(CheckedText<ProjectAreaName> text)
    : TextValueObject<ProjectAreaName>(text), ITextValueObject<ProjectAreaName>
{
    /// <summary>
    /// The longest name, in UTF-16 code units after trimming.
    /// </summary>
    public const int ValueMaxLength = 100;

    /// <summary>
    /// The code of a name that is empty after trimming.
    /// </summary>
    public const string EmptyErrorCode = "ProjectAreaNameEmpty";

    /// <summary>
    /// The code of a name longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ProjectAreaNameTooLong";

    /// <inheritdoc />
    /// <remarks>
    /// The detail key is the field clients send, so a form can show the message next to it.
    /// </remarks>
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectArea.Name))
        .Trim()
        .NotEmpty().WithCode(EmptyErrorCode).WithMessage("An area name cannot be empty.")
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage($"An area name cannot be longer than {ValueMaxLength} characters.");

    /// <inheritdoc />
    static ProjectAreaName ITextValueObject<ProjectAreaName>.New(CheckedText<ProjectAreaName> text) => new(text);
}
