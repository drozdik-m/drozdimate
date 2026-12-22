using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Areas;

/// <summary>
/// Gives a project without areas its first areas at once, such as those of a template.
/// </summary>
public class SetUpProjectAreasRequest
{
    /// <summary>
    /// Gets or sets the areas in the order they get. It holds 1 to <see cref="ProjectAreaLimits.MaxAreas"/> entries with different names.
    /// </summary>
    public required IReadOnlyList<ProjectAreaContentRequest> Areas { get; set; } = [];
}

/// <summary>
/// Validates the shape of a <see cref="SetUpProjectAreasRequest"/>; the domain checks the number of areas and their values.
/// </summary>
/// <remarks>
/// The domain answers an empty list with <see cref="ProjectAreaErrorCodes.AreasRequired"/> and too many areas with
/// <see cref="ProjectAreaErrorCodes.LimitReached"/>, so this validator checks neither.
/// </remarks>
public class SetUpProjectAreasRequestValidator : AbstractValidator<SetUpProjectAreasRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="SetUpProjectAreasRequestValidator"/> class.
    /// </summary>
    public SetUpProjectAreasRequestValidator()
    {
        RuleFor(x => x.Areas)
            .NotNull();
        RuleForEach(x => x.Areas)
            .NotNull()
            .SetValidator(new ProjectAreaContentRequestValidator());
    }
}
