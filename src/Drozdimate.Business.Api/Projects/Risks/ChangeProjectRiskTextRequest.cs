using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Replaces the statement of a risk.
/// </summary>
public class ChangeProjectRiskTextRequest
{
    /// <summary>
    /// Gets or sets the statement. The domain puts it on one line and trims it; it must then hold 1 to <see cref="ProjectRiskLimits.TextMaxLength"/> characters.
    /// </summary>
    public required string Text { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the <see cref="ProjectRiskModel.Version"/> the person started editing from.
    /// </summary>
    public required Guid Version { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="ChangeProjectRiskTextRequest"/>; the domain checks the text and the version.
/// </summary>
public class ChangeProjectRiskTextRequestValidator : AbstractValidator<ChangeProjectRiskTextRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="ChangeProjectRiskTextRequestValidator"/> class.
    /// </summary>
    public ChangeProjectRiskTextRequestValidator()
    {
        RuleFor(x => x.Text)
            .NotNull();
        RuleFor(x => x.Version)
            .NotEmpty();
    }
}
