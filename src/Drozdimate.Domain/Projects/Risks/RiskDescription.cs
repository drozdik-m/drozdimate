using System.Globalization;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// The background of a risk as plain text, kept exactly as the person wrote it.
/// </summary>
/// <remarks>
/// The rules neither trim nor rewrite it. An empty text means no description.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class RiskDescription(CheckedText<RiskDescription> text)
    : TextValueObject<RiskDescription>(text), ITextValueObject<RiskDescription>
{
    /// <summary>
    /// The longest description, in UTF-16 code units.
    /// </summary>
    public const int ValueMaxLength = 5_000;

    /// <summary>
    /// The code of a description longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "RiskDescriptionTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectRisk.Description))
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage(string.Create(CultureInfo.InvariantCulture, $"The description of a risk cannot be longer than {ValueMaxLength:N0} characters."));

    /// <inheritdoc />
    static RiskDescription ITextValueObject<RiskDescription>.New(CheckedText<RiskDescription> text) => new(text);
}
