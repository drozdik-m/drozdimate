using Drozdimate.Business.Api.Projects.WorkItems;
using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Brings back the own modules that an assignment or a move removed, from the changes it answered with.
/// </summary>
public class RestoreWorkItemModulesRequest
{
    /// <summary>
    /// Gets or sets the own module the work item had, or <see langword="null"/> for none. The property must be present, so a forgotten one cannot remove anything.
    /// </summary>
    public required Guid? ModuleId { get; set; }

    /// <summary>
    /// Gets or sets the <c>moduleVersion</c> the work item got when its module changed.
    /// </summary>
    public required Guid Version { get; set; }

    /// <summary>
    /// Gets or sets the former modules of the items below it. One that was changed, moved away or deleted meanwhile is skipped, and so is one whose module is gone.
    /// </summary>
    public required IReadOnlyList<RestoreWorkItemModuleRequest> Below { get; set; } = [];
}

/// <summary>
/// Validates the shape of a <see cref="RestoreWorkItemModulesRequest"/>; the domain checks the modules and the versions.
/// </summary>
public class RestoreWorkItemModulesRequestValidator : AbstractValidator<RestoreWorkItemModulesRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RestoreWorkItemModulesRequestValidator"/> class.
    /// </summary>
    public RestoreWorkItemModulesRequestValidator()
    {
        RuleFor(x => x.ModuleId)
            .NotEqual(Guid.Empty);
        RuleFor(x => x.Version)
            .NotEmpty();
        RuleFor(x => x.Below)
            .NotNull()
            .Must(below => below is null || below.Count <= WorkItemLimits.MaxItems)
            .WithMessage($"At most {WorkItemLimits.MaxItems} modules can be restored at once.");
        RuleForEach(x => x.Below)
            .NotNull()
            .SetValidator(new RestoreWorkItemModuleRequestValidator());
    }
}
