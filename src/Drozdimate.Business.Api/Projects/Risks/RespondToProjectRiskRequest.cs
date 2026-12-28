using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Sets or removes the response of a risk.
/// </summary>
public class RespondToProjectRiskRequest
{
    /// <summary>
    /// Gets or sets what the team does about the risk, or <see langword="null"/> to remove the response. The note stays either way. The property must be present, so a forgotten one cannot remove anything.
    /// </summary>
    public required RiskResponseModel? Response { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectRiskModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RespondToProjectRiskRequest"/>; the domain checks the version.
/// </summary>
public class RespondToProjectRiskRequestValidator : AbstractValidator<RespondToProjectRiskRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RespondToProjectRiskRequestValidator"/> class.
    /// </summary>
    public RespondToProjectRiskRequestValidator()
    {
        RuleFor(x => x.Response)
            .IsInEnum();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
