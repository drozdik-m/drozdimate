using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Sets or removes the own module of a work item, a risk or a boundary.
/// </summary>
public class AssignModuleRequest
{
    /// <summary>
    /// Gets or sets a module of the same project, or <see langword="null"/> for none. The property must be present, so a forgotten one cannot remove anything.
    /// </summary>
    public required Guid? ModuleId { get; set; }

    /// <summary>
    /// Gets or sets the <c>moduleVersion</c> of the entry the person saw.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="AssignModuleRequest"/>; the domain checks the module and the version.
/// </summary>
public class AssignModuleRequestValidator : AbstractValidator<AssignModuleRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="AssignModuleRequestValidator"/> class.
    /// </summary>
    public AssignModuleRequestValidator()
    {
        RuleFor(x => x.ModuleId)
            .NotEqual(Guid.Empty);
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
