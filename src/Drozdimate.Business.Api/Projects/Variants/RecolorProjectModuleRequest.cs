using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// Replaces the color of a module.
/// </summary>
public class RecolorProjectModuleRequest
{
    /// <summary>
    /// Gets or sets the color. Several modules may have the same one.
    /// </summary>
    public required ModuleColorModel Color { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectModuleModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RecolorProjectModuleRequest"/>; the domain checks the version.
/// </summary>
public class RecolorProjectModuleRequestValidator : AbstractValidator<RecolorProjectModuleRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RecolorProjectModuleRequestValidator"/> class.
    /// </summary>
    public RecolorProjectModuleRequestValidator()
    {
        RuleFor(x => x.Color)
            .IsInEnum();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
