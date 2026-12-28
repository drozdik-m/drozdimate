using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// The link of a risk to a work item that was deleted, so an undo can set it again.
/// </summary>
public class RiskLinkModel
{
    /// <summary>
    /// Gets the risk.
    /// </summary>
    public required Guid RiskId { get; init; }

    /// <summary>
    /// Gets the id the work item had before it was deleted.
    /// </summary>
    public required Guid WorkItemId { get; init; }
}

/// <summary>
/// Validates a <see cref="RiskLinkModel"/>.
/// </summary>
public class RiskLinkModelValidator : AbstractValidator<RiskLinkModel>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RiskLinkModelValidator"/> class.
    /// </summary>
    public RiskLinkModelValidator()
    {
        RuleFor(x => x.RiskId)
            .NotEmpty();
        RuleFor(x => x.WorkItemId)
            .NotEmpty();
    }
}
