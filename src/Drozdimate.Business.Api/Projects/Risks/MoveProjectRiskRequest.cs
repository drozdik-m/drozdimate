using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Moves a risk.
/// </summary>
public class MoveProjectRiskRequest
{
    /// <summary>
    /// Gets or sets the risk directly before the new place, or <see langword="null"/> for the first place. The property must be present, so a forgotten one cannot move the risk.
    /// </summary>
    public required Guid? AfterRiskId { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="MoveProjectRiskRequest"/>; the domain checks the place.
/// </summary>
public class MoveProjectRiskRequestValidator : AbstractValidator<MoveProjectRiskRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="MoveProjectRiskRequestValidator"/> class.
    /// </summary>
    public MoveProjectRiskRequestValidator()
    {
        RuleFor(x => x.AfterRiskId)
            .NotEqual(Guid.Empty);
    }
}
