using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Areas;

/// <summary>
/// Moves one area to another place in the order; the areas in between shift by one.
/// </summary>
public class MoveProjectAreaRequest
{
    /// <summary>
    /// Gets or sets the area's new position, from 1 to the number of areas.
    /// </summary>
    public required int Position { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectAreasModel.Version"/> of the list the person moved the area in.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="MoveProjectAreaRequest"/>; the domain checks the position and the version.
/// </summary>
public class MoveProjectAreaRequestValidator : AbstractValidator<MoveProjectAreaRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="MoveProjectAreaRequestValidator"/> class.
    /// </summary>
    public MoveProjectAreaRequestValidator()
    {
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
