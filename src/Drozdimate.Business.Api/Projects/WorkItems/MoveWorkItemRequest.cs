using FluentValidation;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// Moves a work item with everything below it to another place of the project.
/// </summary>
public class MoveWorkItemRequest
{
    /// <summary>
    /// Gets or sets the target area.
    /// </summary>
    public required Guid AreaId { get; set; }

    /// <summary>
    /// Gets or sets the item of that area to put it under, or <see langword="null"/> for the top level.
    /// </summary>
    public required Guid? ParentWorkItemId { get; set; }

    /// <summary>
    /// Gets or sets the item directly before the new place, a child of the same parent, or <see langword="null"/> for the first place.
    /// </summary>
    public required Guid? AfterItemId { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="MoveWorkItemRequest"/>; the domain checks the place.
/// </summary>
public class MoveWorkItemRequestValidator : AbstractValidator<MoveWorkItemRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="MoveWorkItemRequestValidator"/> class.
    /// </summary>
    public MoveWorkItemRequestValidator()
    {
        RuleFor(x => x.AreaId)
            .NotEmpty();
    }
}
