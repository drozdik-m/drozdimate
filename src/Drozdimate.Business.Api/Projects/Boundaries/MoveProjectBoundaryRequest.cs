using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Moves a boundary within its type or into another one.
/// </summary>
public class MoveProjectBoundaryRequest
{
    /// <summary>
    /// Gets or sets the target type.
    /// </summary>
    public required ProjectBoundaryTypeModel Type { get; set; }

    /// <summary>
    /// Gets or sets the boundary of that type directly before the new place, or <see langword="null"/> for the first place.
    /// </summary>
    public required Guid? AfterBoundaryId { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="MoveProjectBoundaryRequest"/>; the domain checks the place.
/// </summary>
public class MoveProjectBoundaryRequestValidator : AbstractValidator<MoveProjectBoundaryRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="MoveProjectBoundaryRequestValidator"/> class.
    /// </summary>
    public MoveProjectBoundaryRequestValidator()
    {
        RuleFor(x => x.Type)
            .IsInEnum();
    }
}
