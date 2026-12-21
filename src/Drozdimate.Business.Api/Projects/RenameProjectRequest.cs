using FluentValidation;

namespace Drozdimate.Business.Api.Projects;

/// <summary>
/// Renames a project.
/// </summary>
public class RenameProjectRequest
{
    /// <summary>
    /// Gets or sets the new name. It is trimmed and must then hold 1 to <see cref="ProjectLimits.NameMaxLength"/> characters.
    /// </summary>
    public required string Name { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RenameProjectRequest"/>; the domain checks the name and the version.
/// </summary>
/// <remarks>
/// Failures here carry the library's <c>InvalidObject</c> code, so the name rules are left to the domain, which answers
/// with <see cref="ProjectErrorCodes.NameEmpty"/> or <see cref="ProjectErrorCodes.NameTooLong"/> on the <c>Name</c> field.
/// </remarks>
public class RenameProjectRequestValidator : AbstractValidator<RenameProjectRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RenameProjectRequestValidator"/> class.
    /// </summary>
    public RenameProjectRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
