using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// Marks a document as current or outdated.
/// </summary>
public class MarkProjectDocumentRequest
{
    /// <summary>
    /// Gets or sets the new state. The state the document already has changes nothing.
    /// </summary>
    public required ProjectDocumentStateModel State { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="MarkProjectDocumentRequest"/>; the domain checks nothing more.
/// </summary>
public class MarkProjectDocumentRequestValidator : AbstractValidator<MarkProjectDocumentRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="MarkProjectDocumentRequestValidator"/> class.
    /// </summary>
    public MarkProjectDocumentRequestValidator()
    {
        RuleFor(x => x.State)
            .IsInEnum();
    }
}
