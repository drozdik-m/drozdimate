using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Replaces the name of a module.
/// </summary>
public class RenameProjectModuleRequest
{
    /// <summary>
    /// Gets or sets the name. The domain puts it on one line and trims it; it must then hold 1 to <see cref="ProjectModuleLimits.NameMaxLength"/> characters, and no other module of the project may have it.
    /// </summary>
    public required string Name { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectModuleModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RenameProjectModuleRequest"/>; the domain checks the name and the version.
/// </summary>
public class RenameProjectModuleRequestValidator : AbstractValidator<RenameProjectModuleRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RenameProjectModuleRequestValidator"/> class.
    /// </summary>
    public RenameProjectModuleRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
