using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Areas;

/// <summary>
/// The content of one area, as a person enters it: shared by adding an area, the entries of a set-up and updating an area.
/// </summary>
public class ProjectAreaContentRequest
{
    /// <summary>
    /// Gets or sets the name. The domain trims it; it must then hold 1 to <see cref="ProjectAreaLimits.NameMaxLength"/> characters,
    /// and no other area of the project may have it, ignoring letter case and character width.
    /// </summary>
    public required string Name { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the description. The domain keeps it as sent; it may be empty and holds at most <see cref="ProjectAreaLimits.DescriptionMaxLength"/> characters.
    /// </summary>
    public required string Description { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the share of the project's effort, in whole percent from <see cref="ProjectAreaLimits.ShareMin"/> to <see cref="ProjectAreaLimits.ShareMax"/>.
    /// </summary>
    public required int TargetWorkloadShare { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="ProjectAreaContentRequest"/>; the domain checks the values.
/// </summary>
/// <remarks>
/// Failures here carry the library's <c>InvalidObject</c> code, so the domain checks the value rules. It answers with the codes
/// of <see cref="ProjectAreaErrorCodes"/> under the field they refer to.
/// </remarks>
public class ProjectAreaContentRequestValidator : AbstractValidator<ProjectAreaContentRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="ProjectAreaContentRequestValidator"/> class.
    /// </summary>
    public ProjectAreaContentRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
        RuleFor(x => x.Description)
            .NotNull();
    }
}
