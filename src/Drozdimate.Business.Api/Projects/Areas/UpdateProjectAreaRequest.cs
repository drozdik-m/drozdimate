using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Areas;

/// <summary>
/// Saves a row: the area's name, description and share at once.
/// </summary>
public class UpdateProjectAreaRequest : ProjectAreaContentRequest
{
    /// <summary>
    /// Gets or sets the <see cref="ProjectAreaModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of an <see cref="UpdateProjectAreaRequest"/>; the domain checks the values and the version.
/// </summary>
public class UpdateProjectAreaRequestValidator : AbstractValidator<UpdateProjectAreaRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="UpdateProjectAreaRequestValidator"/> class.
    /// </summary>
    public UpdateProjectAreaRequestValidator()
    {
        Include(new ProjectAreaContentRequestValidator());
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
