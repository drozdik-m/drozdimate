using System.Globalization;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// What a module contains, as plain text. It also reads as an exclusion, because the export lists the modules that a variant leaves out.
/// </summary>
/// <remarks>
/// The rules neither trim nor rewrite it: line breaks are part of the text. An empty text means no description.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ModuleDescription(CheckedText<ModuleDescription> text)
    : TextValueObject<ModuleDescription>(text), ITextValueObject<ModuleDescription>
{
    /// <summary>
    /// The longest description, in UTF-16 code units.
    /// </summary>
    public const int ValueMaxLength = 1_000;

    /// <summary>
    /// The code of a description longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ModuleDescriptionTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectModule.Description))
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage(string.Create(CultureInfo.InvariantCulture, $"The description of a module cannot be longer than {ValueMaxLength:N0} characters."));

    /// <inheritdoc />
    static ModuleDescription ITextValueObject<ModuleDescription>.New(CheckedText<ModuleDescription> text) => new(text);
}
