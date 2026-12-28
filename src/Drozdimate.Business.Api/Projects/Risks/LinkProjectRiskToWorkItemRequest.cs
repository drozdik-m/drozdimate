using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Sets or removes the linked work item of a risk.
/// </summary>
public class LinkProjectRiskToWorkItemRequest
{
    /// <summary>
    /// Gets or sets a work item of the same project, or <see langword="null"/> to remove the link. The property must be present, so a forgotten one cannot remove anything.
    /// </summary>
    public required Guid? WorkItemId { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectRiskModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="LinkProjectRiskToWorkItemRequest"/>; the domain checks the work item and the version.
/// </summary>
public class LinkProjectRiskToWorkItemRequestValidator : AbstractValidator<LinkProjectRiskToWorkItemRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="LinkProjectRiskToWorkItemRequestValidator"/> class.
    /// </summary>
    public LinkProjectRiskToWorkItemRequestValidator()
    {
        RuleFor(x => x.WorkItemId)
            .NotEqual(Guid.Empty);
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
