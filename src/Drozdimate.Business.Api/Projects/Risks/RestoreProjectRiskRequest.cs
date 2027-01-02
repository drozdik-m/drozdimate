using FluentValidation;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Undoes a delete, from the <see cref="DeletedProjectRiskModel"/> it answered with.
/// </summary>
public class RestoreProjectRiskRequest
{
    /// <summary>
    /// Gets or sets the risks that were before the deleted one, the nearest first. The risk returns after the first one that is still there, else to the first place.
    /// </summary>
    public required IReadOnlyList<Guid> PreviousRiskIds { get; set; } = [];

    /// <summary>
    /// Gets or sets the statement.
    /// </summary>
    public required string Text { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the description; may be empty.
    /// </summary>
    public required string Description { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the picked cell of the matrix, or <see langword="null"/>.
    /// </summary>
    public required RiskRatingModel? Rating { get; set; }

    /// <summary>
    /// Gets or sets the known impact in man-hours, or <see langword="null"/>.
    /// </summary>
    public required decimal? ImpactMh { get; set; }

    /// <summary>
    /// Gets or sets what the team does about the risk, or <see langword="null"/>.
    /// </summary>
    public required RiskResponseModel? Response { get; set; }

    /// <summary>
    /// Gets or sets the note about the response; may be empty.
    /// </summary>
    public required string ResponseNote { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets the formerly linked work item, or <see langword="null"/>. One that no longer exists is left out.
    /// </summary>
    public required Guid? WorkItemId { get; set; }

    /// <summary>
    /// Gets or sets the formerly linked boundary, or <see langword="null"/>. One that no longer exists is left out.
    /// </summary>
    public required Guid? BoundaryId { get; set; }

    /// <summary>
    /// Gets or sets the own module the risk had, or <see langword="null"/>. One that no longer exists is left out.
    /// </summary>
    public required Guid? ModuleId { get; set; }
}

/// <summary>
/// Validates the shape of a <see cref="RestoreProjectRiskRequest"/>; the domain checks the values.
/// </summary>
public class RestoreProjectRiskRequestValidator : AbstractValidator<RestoreProjectRiskRequest>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="RestoreProjectRiskRequestValidator"/> class.
    /// </summary>
    public RestoreProjectRiskRequestValidator()
    {
        RuleFor(x => x.PreviousRiskIds)
            .NotNull();
        RuleFor(x => x.Text)
            .NotNull();
        RuleFor(x => x.Description)
            .NotNull();
        RuleFor(x => x.Rating!)
            .SetValidator(new RiskRatingModelValidator());
        RuleFor(x => x.Response)
            .IsInEnum();
        RuleFor(x => x.ResponseNote)
            .NotNull();
    }
}
