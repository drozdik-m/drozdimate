using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Adds a variant after the last one, without a module.
/// </summary>
public class AddProjectVariantRequest
{
    /// <summary>
    /// Gets or sets the name. The domain puts it on one line and trims it; it must then hold 1 to <see cref="ProjectVariantLimits.NameMaxLength"/> characters, and no other variant of the project may have it.
    /// </summary>
    public required string Name { get; set; } = string.Empty;
}

/// <summary>
/// Validates the shape of a <see cref="AddProjectVariantRequest"/>; the domain checks the name.
/// </summary>
public class AddProjectVariantRequestValidator : AbstractValidator<AddProjectVariantRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="AddProjectVariantRequestValidator"/> class.
    /// </summary>
    public AddProjectVariantRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
    }
}
