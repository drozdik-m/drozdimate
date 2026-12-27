using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Replaces the statement of a boundary.
/// </summary>
public class ChangeProjectBoundaryTextRequest
{
    /// <summary>
    /// Gets or sets the statement. The domain puts it on one line and trims it; it must then hold 1 to <see cref="ProjectBoundaryLimits.TextMaxLength"/> characters.
    /// </summary>
    public required string Text { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectBoundaryModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="ChangeProjectBoundaryTextRequest"/>; the domain checks the text and the version.
/// </summary>
public class ChangeProjectBoundaryTextRequestValidator : AbstractValidator<ChangeProjectBoundaryTextRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="ChangeProjectBoundaryTextRequestValidator"/> class.
    /// </summary>
    public ChangeProjectBoundaryTextRequestValidator()
    {
        RuleFor(x => x.Text)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
