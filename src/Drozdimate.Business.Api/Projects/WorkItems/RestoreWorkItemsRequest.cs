using FluentValidation;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// Undoes a delete, from the <see cref="DeletedWorkItemsModel"/> it answered with.
/// </summary>
public class RestoreWorkItemsRequest
{
    /// <summary>
    /// Gets or sets the area the items belonged to.
    /// </summary>
    public required Guid AreaId { get; set; }

    /// <summary>
    /// Gets or sets the former parent, or <see langword="null"/> for the top level.
    /// </summary>
    public required Guid? ParentWorkItemId { get; set; }

    /// <summary>
    /// Gets or sets the siblings that were before the deleted item, the nearest first. The item returns after the first one that is still there.
    /// </summary>
    public required IReadOnlyList<Guid> PreviousSiblingIds { get; set; } = [];

    /// <summary>
    /// Gets or sets the deleted item, then everything below it, each parent before its children and siblings in their order.
    /// </summary>
    public required IReadOnlyList<RestoreWorkItemRequest> Items { get; set; } = [];
}

/// <summary>
/// Validates the shape of a <see cref="RestoreWorkItemsRequest"/>; the domain checks the subtree and its values.
/// </summary>
public class RestoreWorkItemsRequestValidator : AbstractValidator<RestoreWorkItemsRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RestoreWorkItemsRequestValidator"/> class.
    /// </summary>
    public RestoreWorkItemsRequestValidator()
    {
        RuleFor(x => x.AreaId)
            .NotEmpty();
        RuleFor(x => x.PreviousSiblingIds)
            .NotNull();
        RuleFor(x => x.Items)
            .NotNull();
        RuleForEach(x => x.Items)
            .NotNull()
            .SetValidator(new RestoreWorkItemRequestValidator());
    }
}
