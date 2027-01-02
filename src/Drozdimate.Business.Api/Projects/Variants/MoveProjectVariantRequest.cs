using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Moves a variant.
/// </summary>
public class MoveProjectVariantRequest
{
    /// <summary>
    /// Gets or sets the variant directly before the new place, or <see langword="null"/> for the first place. The property must be present, so a forgotten one cannot move the variant.
    /// </summary>
    public required Guid? AfterVariantId { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="MoveProjectVariantRequest"/>; the domain checks the place.
/// </summary>
public class MoveProjectVariantRequestValidator : AbstractValidator<MoveProjectVariantRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="MoveProjectVariantRequestValidator"/> class.
    /// </summary>
    public MoveProjectVariantRequestValidator()
    {
        RuleFor(x => x.AfterVariantId)
            .NotEqual(Guid.Empty);
    }
}
