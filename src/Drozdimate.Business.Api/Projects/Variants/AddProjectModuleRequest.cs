using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Adds a module after the last one. The server picks its color.
/// </summary>
public class AddProjectModuleRequest
{
    /// <summary>
    /// Gets or sets the name. The domain puts it on one line and trims it; it must then hold 1 to <see cref="ProjectModuleLimits.NameMaxLength"/> characters, and no other module of the project may have it.
    /// </summary>
    public required string Name { get; set; } = string.Empty;
}

/// <summary>
/// Validates the shape of a <see cref="AddProjectModuleRequest"/>; the domain checks the name.
/// </summary>
public class AddProjectModuleRequestValidator : AbstractValidator<AddProjectModuleRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="AddProjectModuleRequestValidator"/> class.
    /// </summary>
    public AddProjectModuleRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
    }
}
