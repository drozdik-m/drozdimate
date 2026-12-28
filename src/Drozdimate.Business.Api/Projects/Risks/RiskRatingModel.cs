using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// The picked cell of the matrix: a likelihood and an impact, always sent and stored together.
/// </summary>
public class RiskRatingModel
{
    /// <summary>
    /// Gets how probable the risk is during the project.
    /// </summary>
    public required RiskLikelihoodModel Likelihood { get; init; }

    /// <summary>
    /// Gets how much extra effort it costs if it happens.
    /// </summary>
    public required RiskImpactModel Impact { get; init; }
}

/// <summary>
/// Validates a <see cref="RiskRatingModel"/>.
/// </summary>
public class RiskRatingModelValidator : AbstractValidator<RiskRatingModel>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RiskRatingModelValidator"/> class.
    /// </summary>
    public RiskRatingModelValidator()
    {
        RuleFor(x => x.Likelihood)
            .IsInEnum();
        RuleFor(x => x.Impact)
            .IsInEnum();
    }
}
