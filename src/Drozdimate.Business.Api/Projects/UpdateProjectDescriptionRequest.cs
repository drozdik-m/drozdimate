using FluentValidation;

namespace Drozdimate.Business.Api.Projects;

/// <summary>
/// Replaces a project's description.
/// </summary>
public class UpdateProjectDescriptionRequest
{
    /// <summary>
    /// Gets or sets the Markdown text, stored exactly as sent; empty clears the description.
    /// At most <see cref="ProjectLimits.DescriptionMaxLength"/> characters.
    /// </summary>
    public required string Description { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of an <see cref="UpdateProjectDescriptionRequest"/>; the domain checks the text and the version.
/// </summary>
/// <remarks>
/// Failures here carry the library's <c>InvalidObject</c> code, so the length is left to the domain, which answers with
/// <see cref="ProjectErrorCodes.DescriptionTooLong"/> on the <c>Description</c> field.
/// </remarks>
public class UpdateProjectDescriptionRequestValidator : AbstractValidator<UpdateProjectDescriptionRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="UpdateProjectDescriptionRequestValidator"/> class.
    /// </summary>
    public UpdateProjectDescriptionRequestValidator()
    {
        RuleFor(x => x.Description)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
