using Drozdimate.Business.Api.Projects.Estimation;
using FluentValidation;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// Stores, replaces or removes the estimate of a work item without children.
/// </summary>
public class EstimateWorkItemRequest
{
    /// <summary>
    /// Gets or sets the estimate, or <see langword="null"/> to remove it.
    /// </summary>
    /// <remarks>
    /// The property itself is required, so a forgotten field cannot remove an estimate.
    /// </remarks>
    public required ThreePointEstimateModel? Estimate { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectWorkItemModel.EstimateVersion"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of an <see cref="EstimateWorkItemRequest"/>; the domain checks the numbers and the version.
/// </summary>
public class EstimateWorkItemRequestValidator : AbstractValidator<EstimateWorkItemRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="EstimateWorkItemRequestValidator"/> class.
    /// </summary>
    public EstimateWorkItemRequestValidator()
    {
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
