using System.Globalization;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Boundaries;

/// <summary>
/// The background of a boundary as plain text, kept exactly as the person wrote it.
/// </summary>
/// <remarks>
/// The rules neither trim nor rewrite it. An empty text means no description.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class BoundaryDescription(CheckedText<BoundaryDescription> text)
    : TextValueObject<BoundaryDescription>(text), ITextValueObject<BoundaryDescription>
{
    /// <summary>
    /// The longest description, in UTF-16 code units.
    /// </summary>
    public const int ValueMaxLength = 5_000;

    /// <summary>
    /// The code of a description longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "BoundaryDescriptionTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectBoundary.Description))
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage(string.Create(CultureInfo.InvariantCulture, $"The description of a boundary cannot be longer than {ValueMaxLength:N0} characters."));

    /// <inheritdoc />
    static BoundaryDescription ITextValueObject<BoundaryDescription>.New(CheckedText<BoundaryDescription> text) => new(text);
}
