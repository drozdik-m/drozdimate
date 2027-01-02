using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Replaces the description of a module.
/// </summary>
public class DescribeProjectModuleRequest
{
    /// <summary>
    /// Gets or sets the description. The domain keeps it as sent; it may be empty and holds at most <see cref="ProjectModuleLimits.DescriptionMaxLength"/> characters.
    /// </summary>
    public required string Description { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectModuleModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="DescribeProjectModuleRequest"/>; the domain checks the description and the version.
/// </summary>
public class DescribeProjectModuleRequestValidator : AbstractValidator<DescribeProjectModuleRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="DescribeProjectModuleRequestValidator"/> class.
    /// </summary>
    public DescribeProjectModuleRequestValidator()
    {
        RuleFor(x => x.Description)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
