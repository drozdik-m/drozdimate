using FluentValidation;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// Replaces the description of a work item.
/// </summary>
public class DescribeWorkItemRequest
{
    /// <summary>
    /// Gets or sets the description. The domain keeps it as sent; it may be empty and holds at most <see cref="WorkItemLimits.DescriptionMaxLength"/> characters.
    /// </summary>
    public required string Description { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectWorkItemModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="DescribeWorkItemRequest"/>; the domain checks the description and the version.
/// </summary>
public class DescribeWorkItemRequestValidator : AbstractValidator<DescribeWorkItemRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="DescribeWorkItemRequestValidator"/> class.
    /// </summary>
    public DescribeWorkItemRequestValidator()
    {
        RuleFor(x => x.Description)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
