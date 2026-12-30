using System.Globalization;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// A few sentences of plain text that say what work a project area covers.
/// </summary>
/// <remarks>
/// The rules neither trim nor rewrite it: line breaks are part of the text. An empty text means no description.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ProjectAreaDescription(CheckedText<ProjectAreaDescription> text)
    : TextValueObject<ProjectAreaDescription>(text), ITextValueObject<ProjectAreaDescription>
{
    /// <summary>
    /// The longest description, in UTF-16 code units.
    /// </summary>
    public const int ValueMaxLength = 1_000;

    /// <summary>
    /// The code of a description longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ProjectAreaDescriptionTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectArea.Description))
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage(string.Create(CultureInfo.InvariantCulture, $"An area description cannot be longer than {ValueMaxLength:N0} characters."));

    /// <inheritdoc />
    static ProjectAreaDescription ITextValueObject<ProjectAreaDescription>.New(CheckedText<ProjectAreaDescription> text) => new(text);
}
