using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// Saves the four texts of a document at once.
/// </summary>
public class UpdateProjectDocumentRequest
{
    /// <summary>
    /// Gets or sets the name. The domain trims it; it must then be one line of 1 to <see cref="ProjectDocumentLimits.NameMaxLength"/> characters,
    /// and no other document of the project may have it, ignoring letter case and character width.
    /// </summary>
    public required string Name { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the short description. The domain keeps it as sent; it may be empty and holds at most <see cref="ProjectDocumentLimits.ShortDescriptionMaxLength"/> characters.
    /// </summary>
    public required string ShortDescription { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets where the document came from. The domain trims it; it may be empty and is one line of at most <see cref="ProjectDocumentLimits.OriginMaxLength"/> characters.
    /// </summary>
    public required string Origin { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the content. The domain keeps it as sent; it may be empty and holds at most <see cref="ProjectDocumentLimits.ContentMaxLength"/> characters.
    /// </summary>
    public required string Content { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectDocumentModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of an <see cref="UpdateProjectDocumentRequest"/>; the domain checks the values and the version.
/// </summary>
public class UpdateProjectDocumentRequestValidator : AbstractValidator<UpdateProjectDocumentRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="UpdateProjectDocumentRequestValidator"/> class.
    /// </summary>
    public UpdateProjectDocumentRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
        RuleFor(x => x.ShortDescription)
            .NotNull();
        RuleFor(x => x.Origin)
            .NotNull();
        RuleFor(x => x.Content)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
