using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Replaces the description of a risk.
/// </summary>
public class DescribeProjectRiskRequest
{
    /// <summary>
    /// Gets or sets the description. The domain keeps it as sent; it may be empty and holds at most <see cref="ProjectRiskLimits.DescriptionMaxLength"/> characters.
    /// </summary>
    public required string Description { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectRiskModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="DescribeProjectRiskRequest"/>; the domain checks the description and the version.
/// </summary>
public class DescribeProjectRiskRequestValidator : AbstractValidator<DescribeProjectRiskRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="DescribeProjectRiskRequestValidator"/> class.
    /// </summary>
    public DescribeProjectRiskRequestValidator()
    {
        RuleFor(x => x.Description)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
