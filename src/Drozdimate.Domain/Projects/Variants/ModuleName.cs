using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Texts;

namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// The name of a module, such as "Online payments": one line without surrounding spaces.
/// </summary>
/// <remarks>
/// The value alone does not have to be unique. <see cref="VariantPlan"/> keeps the names of its modules unique, ignoring letter case and character width.
/// </remarks>
/// <param name="text">The checked text.</param>
public sealed class ModuleName(CheckedText<ModuleName> text)
    : TextValueObject<ModuleName>(text), ITextValueObject<ModuleName>
{
    /// <summary>
    /// The longest name, in UTF-16 code units after trimming.
    /// </summary>
    public const int ValueMaxLength = 60;

    /// <summary>
    /// The code of a name that is empty after trimming.
    /// </summary>
    public const string EmptyErrorCode = "ModuleNameEmpty";

    /// <summary>
    /// The code of a name longer than <see cref="ValueMaxLength"/>.
    /// </summary>
    public const string TooLongErrorCode = "ModuleNameTooLong";

    /// <inheritdoc />
    /// <remarks>
    /// Every kind of line break becomes a space, because the name is one line of a list and of a chip.
    /// </remarks>
    public static TextRules Rules { get; } = TextRules.For(nameof(ProjectModule.Name))
        .Normalize(LineBreaks.ReplaceWithSpaces)
        .Trim()
        .NotEmpty().WithCode(EmptyErrorCode).WithMessage("The name of a module cannot be empty.")
        .MaxLength(ValueMaxLength).WithCode(TooLongErrorCode).WithMessage($"The name of a module cannot be longer than {ValueMaxLength} characters.");

    /// <inheritdoc />
    static ModuleName ITextValueObject<ModuleName>.New(CheckedText<ModuleName> text) => new(text);
}
