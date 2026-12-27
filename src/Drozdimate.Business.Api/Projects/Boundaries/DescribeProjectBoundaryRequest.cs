using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Replaces the description of a boundary.
/// </summary>
public class DescribeProjectBoundaryRequest
{
    /// <summary>
    /// Gets or sets the description. The domain keeps it as sent; it may be empty and holds at most <see cref="ProjectBoundaryLimits.DescriptionMaxLength"/> characters.
    /// </summary>
    public required string Description { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectBoundaryModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="DescribeProjectBoundaryRequest"/>; the domain checks the description and the version.
/// </summary>
public class DescribeProjectBoundaryRequestValidator : AbstractValidator<DescribeProjectBoundaryRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="DescribeProjectBoundaryRequestValidator"/> class.
    /// </summary>
    public DescribeProjectBoundaryRequestValidator()
    {
        RuleFor(x => x.Description)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
