using FluentValidation;

namespace Drozdimate.Business.Api.Projects;

/// <summary>
/// Changes the warranty of a project.
/// </summary>
public class UpdateProjectWarrantyRequest
{
    /// <summary>
    /// Gets or sets the warranty in whole percent, from <see cref="ProjectLimits.WarrantyMin"/> to <see cref="ProjectLimits.WarrantyMax"/>.
    /// </summary>
    public required int Warranty { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectModel.WarrantyVersion"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of an <see cref="UpdateProjectWarrantyRequest"/>; the domain checks the number and the version.
/// </summary>
/// <remarks>
/// Failures here carry the library's <c>InvalidObject</c> code, so the limits are left to the domain, which answers with <see cref="ProjectErrorCodes.WarrantyOutOfRange"/>.
/// </remarks>
public class UpdateProjectWarrantyRequestValidator : AbstractValidator<UpdateProjectWarrantyRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="UpdateProjectWarrantyRequestValidator"/> class.
    /// </summary>
    public UpdateProjectWarrantyRequestValidator()
    {
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
