using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Replaces the note about the response of a risk.
/// </summary>
public class NoteProjectRiskResponseRequest
{
    /// <summary>
    /// Gets or sets the note. The domain keeps it as sent; it may be empty and holds at most <see cref="ProjectRiskLimits.ResponseNoteMaxLength"/> characters.
    /// </summary>
    public required string Note { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectRiskModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="NoteProjectRiskResponseRequest"/>; the domain checks the note and the version.
/// </summary>
public class NoteProjectRiskResponseRequestValidator : AbstractValidator<NoteProjectRiskResponseRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="NoteProjectRiskResponseRequestValidator"/> class.
    /// </summary>
    public NoteProjectRiskResponseRequestValidator()
    {
        RuleFor(x => x.Note)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
