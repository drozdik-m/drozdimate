using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// Moves one document to another place in the order; the documents in between shift by one.
/// </summary>
public class MoveProjectDocumentRequest
{
    /// <summary>
    /// Gets or sets the document's new position, from 1 to the number of documents.
    /// </summary>
    public required int Position { get; set; }

    /// <summary>
    /// Gets or sets the <see cref="ProjectDocumentsModel.Version"/> of the list the person moved the document in.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="MoveProjectDocumentRequest"/>; the domain checks the position and the version.
/// </summary>
public class MoveProjectDocumentRequestValidator : AbstractValidator<MoveProjectDocumentRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="MoveProjectDocumentRequestValidator"/> class.
    /// </summary>
    public MoveProjectDocumentRequestValidator()
    {
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
