using System.Globalization;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.WorkItems;

/// <summary>
/// Plain text that explains a work item to the people estimating it.
/// </summary>
/// <remarks>
/// The rules neither trim nor rewrite it: line breaks are part of the text. An empty text means no description.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class WorkItemDescription(CheckedText<WorkItemDescription> text)
    : TextValueObject<WorkItemDescription>(text), ITextValueObject<WorkItemDescription>
{
    /// <summary>
    /// The longest description, in UTF-16 code units.
    /// </summary>
    public const int ValueMaxLength = 5_000;

    /// <summary>
    /// The code of a description longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "WorkItemDescriptionTooLong";

    /// <inheritdoc />
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectWorkItem.Description))
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage(string.Create(CultureInfo.InvariantCulture, $"A work item description cannot be longer than {ValueMaxLength:N0} characters."));

    /// <inheritdoc />
    static WorkItemDescription ITextValueObject<WorkItemDescription>.New(CheckedText<WorkItemDescription> text) => new(text);
}
