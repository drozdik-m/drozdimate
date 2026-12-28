using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Sets or removes the linked boundary of a risk.
/// </summary>
public class LinkProjectRiskToBoundaryRequest
{
    /// <summary>
    /// Gets or sets a boundary of the same project, or <see langword="null"/> to remove the link. The property must be present, so a forgotten one cannot remove anything.
    /// </summary>
    public required Guid? BoundaryId { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectRiskModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="LinkProjectRiskToBoundaryRequest"/>; the domain checks the boundary and the version.
/// </summary>
public class LinkProjectRiskToBoundaryRequestValidator : AbstractValidator<LinkProjectRiskToBoundaryRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="LinkProjectRiskToBoundaryRequestValidator"/> class.
    /// </summary>
    public LinkProjectRiskToBoundaryRequestValidator()
    {
        RuleFor(x => x.BoundaryId)
            .NotEqual(Guid.Empty);
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
