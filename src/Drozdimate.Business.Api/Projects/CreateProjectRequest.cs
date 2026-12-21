using FluentValidation;

namespace Drozdimate.Business.Api.Projects;

/// <summary>
/// Creates a project; the caller becomes its only member.
/// </summary>
public class CreateProjectRequest
{
    /// <summary>
    /// Gets or sets the project name. It is trimmed and must then hold 1 to
    /// <see cref="ProjectLimits.NameMaxLength"/> characters.
    /// </summary>
    public required string Name { get; set; } = string.Empty;
}

/// <summary>
/// Validates the shape of a <see cref="CreateProjectRequest"/>; the domain checks the name itself.
/// </summary>
/// <remarks>
/// Failures here carry the library's <c>InvalidObject</c> code, so the name's length and emptiness are left to the domain,
/// which answers with <see cref="ProjectErrorCodes.NameEmpty"/> or <see cref="ProjectErrorCodes.NameTooLong"/> on the
/// <c>Name</c> field.
/// </remarks>
public class CreateProjectRequestValidator : AbstractValidator<CreateProjectRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="CreateProjectRequestValidator"/> class.
    /// </summary>
    public CreateProjectRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
    }
}
