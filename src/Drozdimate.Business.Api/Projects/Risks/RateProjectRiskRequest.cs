using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Sets or removes the rating of a risk.
/// </summary>
public class RateProjectRiskRequest
{
    /// <summary>
    /// Gets or sets the picked cell of the matrix, or <see langword="null"/> to remove the rating. The property must be present, so a forgotten one cannot remove anything.
    /// </summary>
    public required RiskRatingModel? Rating { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectRiskModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RateProjectRiskRequest"/>; the domain checks the version.
/// </summary>
public class RateProjectRiskRequestValidator : AbstractValidator<RateProjectRiskRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RateProjectRiskRequestValidator"/> class.
    /// </summary>
    public RateProjectRiskRequestValidator()
    {
        RuleFor(x => x.Rating!)
            .SetValidator(new RiskRatingModelValidator());
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
