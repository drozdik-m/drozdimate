using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Moves a module.
/// </summary>
public class MoveProjectModuleRequest
{
    /// <summary>
    /// Gets or sets the module directly before the new place, or <see langword="null"/> for the first place. The property must be present, so a forgotten one cannot move the module.
    /// </summary>
    public required Guid? AfterModuleId { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="MoveProjectModuleRequest"/>; the domain checks the place.
/// </summary>
public class MoveProjectModuleRequestValidator : AbstractValidator<MoveProjectModuleRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="MoveProjectModuleRequestValidator"/> class.
    /// </summary>
    public MoveProjectModuleRequestValidator()
    {
        RuleFor(x => x.AfterModuleId)
            .NotEqual(Guid.Empty);
    }
}
