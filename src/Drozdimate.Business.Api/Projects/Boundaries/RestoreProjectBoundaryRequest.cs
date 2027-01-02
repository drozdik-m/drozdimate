using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Undoes a delete, from the <see cref="DeletedProjectBoundaryModel"/> it answered with.
/// </summary>
public class RestoreProjectBoundaryRequest
{
    /// <summary>
    /// Gets or sets the type.
    /// </summary>
    public required ProjectBoundaryTypeModel Type { get; set; }

    /// <summary>
    /// Gets or sets the boundaries of the type that were before the deleted one, the nearest first. The boundary returns after the first one that is still there, else to the first place.
    /// </summary>
    public required IReadOnlyList<Guid> PreviousBoundaryIds { get; set; } = [];

    /// <summary>
    /// Gets or sets the statement.
    /// </summary>
    public required string Text { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the description; may be empty.
    /// </summary>
    public required string Description { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the former source, or <see langword="null"/>. A document that no longer exists is left out.
    /// </summary>
    public required Guid? SourceDocumentId { get; set; }

    /// <summary>
    /// Gets or sets the own module the boundary had, or <see langword="null"/>. One that no longer exists is left out.
    /// </summary>
    public required Guid? ModuleId { get; set; }

    /// <summary>
    /// Gets or sets the risks to link again. One that is gone or has another boundary by now is ignored.
    /// </summary>
    public required IReadOnlyList<Guid> LinkedRiskIds { get; set; } = [];
}

/// <summary>
/// Validates the shape of a <see cref="RestoreProjectBoundaryRequest"/>; the domain checks the values.
/// </summary>
public class RestoreProjectBoundaryRequestValidator : AbstractValidator<RestoreProjectBoundaryRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RestoreProjectBoundaryRequestValidator"/> class.
    /// </summary>
    public RestoreProjectBoundaryRequestValidator()
    {
        RuleFor(x => x.Type)
            .IsInEnum();
        RuleFor(x => x.PreviousBoundaryIds)
            .NotNull();
        RuleFor(x => x.Text)
            .NotNull();
        RuleFor(x => x.Description)
            .NotNull();
        RuleFor(x => x.LinkedRiskIds)
            .NotNull();
    }
}
