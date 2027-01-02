using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Replaces the name of a variant.
/// </summary>
public class RenameProjectVariantRequest
{
    /// <summary>
    /// Gets or sets the name. The domain puts it on one line and trims it; it must then hold 1 to <see cref="ProjectVariantLimits.NameMaxLength"/> characters, and no other variant of the project may have it.
    /// </summary>
    public required string Name { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectVariantModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RenameProjectVariantRequest"/>; the domain checks the name and the version.
/// </summary>
public class RenameProjectVariantRequestValidator : AbstractValidator<RenameProjectVariantRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RenameProjectVariantRequestValidator"/> class.
    /// </summary>
    public RenameProjectVariantRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
