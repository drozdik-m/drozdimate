using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Chooses or removes the document a boundary comes from.
/// </summary>
public class SetProjectBoundarySourceRequest
{
    /// <summary>
    /// Gets or sets a document of the same project, or <see langword="null"/> for none. The property must be present, so a forgotten one cannot remove the source.
    /// </summary>
    public required Guid? SourceDocumentId { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectBoundaryModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="SetProjectBoundarySourceRequest"/>; the domain checks the document and the version.
/// </summary>
public class SetProjectBoundarySourceRequestValidator : AbstractValidator<SetProjectBoundarySourceRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="SetProjectBoundarySourceRequestValidator"/> class.
    /// </summary>
    public SetProjectBoundarySourceRequestValidator()
    {
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
