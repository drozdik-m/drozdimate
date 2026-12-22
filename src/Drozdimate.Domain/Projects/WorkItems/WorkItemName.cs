using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.WorkItems;

/// <summary>
/// The name of a work item, such as "Login form": one line without surrounding spaces.
/// </summary>
/// <remarks>
/// Names need not be unique, not even among siblings.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class WorkItemName(CheckedText<WorkItemName> text)
    : TextValueObject<WorkItemName>(text), ITextValueObject<WorkItemName>
{
    /// <summary>
    /// The longest name, in UTF-16 code units after trimming.
    /// </summary>
    public const int ValueMaxLength = 200;

    /// <summary>
    /// The code of a name that is empty after trimming.
    /// </summary>
    public const string EmptyErrorCode = "WorkItemNameEmpty";

    /// <summary>
    /// The code of a name longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "WorkItemNameTooLong";

    /// <inheritdoc />
    /// <remarks>
    /// Line breaks become spaces before trimming, so a name pasted from several lines stays readable on one.
    /// </remarks>
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectWorkItem.Name))
        .Normalize(value => value.ReplaceLineEndings(" "))
        .Trim()
        .NotEmpty().WithCode(EmptyErrorCode).WithMessage("A work item name cannot be empty.")
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage($"A work item name cannot be longer than {ValueMaxLength} characters.");

    /// <inheritdoc />
    static WorkItemName ITextValueObject<WorkItemName>.New(CheckedText<WorkItemName> text) => new(text);
}
