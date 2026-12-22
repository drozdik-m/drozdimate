using FluentValidation;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// Renames a work item.
/// </summary>
public class RenameWorkItemRequest
{
    /// <summary>
    /// Gets or sets the name. The domain puts it on one line and trims it; it must then hold 1 to <see cref="WorkItemLimits.NameMaxLength"/> characters.
    /// </summary>
    public required string Name { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectWorkItemModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RenameWorkItemRequest"/>; the domain checks the name and the version.
/// </summary>
public class RenameWorkItemRequestValidator : AbstractValidator<RenameWorkItemRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RenameWorkItemRequestValidator"/> class.
    /// </summary>
    public RenameWorkItemRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
