using Drozdimate.Business.Api.Projects.Estimation;
using FluentValidation;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// The content of one deleted work item to restore.
/// </summary>
public class RestoreWorkItemRequest
{
    /// <summary>
    /// Gets or sets the id the item had. The restored item gets a new one.
    /// </summary>
    public required Guid Id { get; set; }

    /// <summary>
    /// Gets or sets the id of its parent among the restored items. For the first item, <see cref="RestoreWorkItemsRequest.ParentWorkItemId"/> decides instead.
    /// </summary>
    public required Guid? ParentWorkItemId { get; set; }

    /// <summary>
    /// Gets or sets the name, under the same rules as when adding.
    /// </summary>
    public required string Name { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the description, under the same rules as when changing it.
    /// </summary>
    public required string Description { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the estimate, under the same rules as when estimating, or <see langword="null"/> when there was none.
    /// </summary>
    public required ThreePointEstimateModel? Estimate { get; set; }

    /// <summary>
    /// Gets or sets the own module the item had, or <see langword="null"/>. One that no longer exists is left out.
    /// </summary>
    public required Guid? ModuleId { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RestoreWorkItemRequest"/>; the domain checks the values.
/// </summary>
public class RestoreWorkItemRequestValidator : AbstractValidator<RestoreWorkItemRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RestoreWorkItemRequestValidator"/> class.
    /// </summary>
    public RestoreWorkItemRequestValidator()
    {
        RuleFor(x => x.Id)
            .NotEmpty();
        RuleFor(x => x.Name)
            .NotNull();
        RuleFor(x => x.Description)
            .NotNull();
    }
}
