using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// The former module of one work item below the one that is restored.
/// </summary>
public class RestoreWorkItemModuleRequest
{
    /// <summary>
    /// Gets or sets the work item.
    /// </summary>
    public required Guid WorkItemId { get; set; }

    /// <summary>
    /// Gets or sets the own module it had.
    /// </summary>
    public required Guid ModuleId { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="WorkItemModuleChangeModel.ModuleVersion"/> of the answer that removed the module.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RestoreWorkItemModuleRequest"/>; the domain checks the values.
/// </summary>
public class RestoreWorkItemModuleRequestValidator : AbstractValidator<RestoreWorkItemModuleRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RestoreWorkItemModuleRequestValidator"/> class.
    /// </summary>
    public RestoreWorkItemModuleRequestValidator()
    {
        RuleFor(x => x.WorkItemId)
            .NotEmpty();
        RuleFor(x => x.ModuleId)
            .NotEmpty();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
