using FluentValidation;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// Adds a work item after its last sibling.
/// </summary>
public class AddWorkItemRequest
{
    /// <summary>
    /// Gets or sets the area.
    /// </summary>
    public required Guid AreaId { get; set; }

    /// <summary>
    /// Gets or sets the item of the same area to add it under, or <see langword="null"/> for the top level.
    /// </summary>
    public required Guid? ParentWorkItemId { get; set; }

    /// <summary>
    /// Gets or sets the name. The domain puts it on one line and trims it; it must then hold 1 to <see cref="WorkItemLimits.NameMaxLength"/> characters.
    /// </summary>
    public required string Name { get; set; } = string.Empty;
}

/// <summary>
/// Validates the shape of a <see cref="AddWorkItemRequest"/>; the domain checks the name and the place.
/// </summary>
public class AddWorkItemRequestValidator : AbstractValidator<AddWorkItemRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="AddWorkItemRequestValidator"/> class.
    /// </summary>
    public AddWorkItemRequestValidator()
    {
        RuleFor(x => x.AreaId)
            .NotEmpty();
        RuleFor(x => x.Name)
            .NotNull();
    }
}
