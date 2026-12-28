using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Sets or removes the impact in man-hours of a risk.
/// </summary>
public class SetProjectRiskImpactMhRequest
{
    /// <summary>
    /// Gets or sets the known impact in man-hours, or <see langword="null"/> to use the share of the rating again.
    /// It is from 0 to <see cref="ProjectRiskLimits.ImpactMhMax"/> with at most <see cref="ProjectRiskLimits.ImpactMhMaxDecimals"/> decimal places. The property must be present, so a forgotten one cannot remove anything.
    /// </summary>
    public required decimal? ImpactMh { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectRiskModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="SetProjectRiskImpactMhRequest"/>; the domain checks the number and the version.
/// </summary>
public class SetProjectRiskImpactMhRequestValidator : AbstractValidator<SetProjectRiskImpactMhRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="SetProjectRiskImpactMhRequestValidator"/> class.
    /// </summary>
    public SetProjectRiskImpactMhRequestValidator()
    {
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
