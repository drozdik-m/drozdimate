using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// Adds a document after the last one.
/// </summary>
public class AddProjectDocumentRequest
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
}

/// <summary>
/// Validates the shape of an <see cref="AddProjectDocumentRequest"/>; the domain checks the values.
/// </summary>
public class AddProjectDocumentRequestValidator : AbstractValidator<AddProjectDocumentRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="AddProjectDocumentRequestValidator"/> class.
    /// </summary>
    public AddProjectDocumentRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotNull();
        RuleFor(x => x.ShortDescription)
            .NotNull();
        RuleFor(x => x.Origin)
            .NotNull();
        RuleFor(x => x.Content)
            .NotNull();
    }
}
