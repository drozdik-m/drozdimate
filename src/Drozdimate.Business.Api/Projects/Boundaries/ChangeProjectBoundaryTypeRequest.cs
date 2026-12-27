using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Makes a boundary the last one of another type.
/// </summary>
public class ChangeProjectBoundaryTypeRequest
{
    /// <summary>
    /// Gets or sets the new type. The type the boundary already has changes nothing.
    /// </summary>
    public required ProjectBoundaryTypeModel Type { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="ChangeProjectBoundaryTypeRequest"/>; the domain checks nothing more.
/// </summary>
public class ChangeProjectBoundaryTypeRequestValidator : AbstractValidator<ChangeProjectBoundaryTypeRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="ChangeProjectBoundaryTypeRequestValidator"/> class.
    /// </summary>
    public ChangeProjectBoundaryTypeRequestValidator()
    {
        RuleFor(x => x.Type)
            .IsInEnum();
    }
}
