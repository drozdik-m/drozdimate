namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// A deleted risk: what a <see cref="RestoreProjectRiskRequest"/> needs to undo the delete.
/// </summary>
/// <remarks>
/// The server keeps no copy a person could come back to later, so the caller holds this one for as long as it offers the undo.
/// </remarks>
public class DeletedProjectRiskModel
{
    /// <summary>
    /// Gets the risks that were before the deleted one, the nearest first.
    /// </summary>
    public required IReadOnlyList<Guid> PreviousRiskIds { get; init; } = [];

    /// <summary>
    /// Gets the statement, on one line.
    /// </summary>
    public required string Text { get; init; } = string.Empty;

    /// <summary>
    /// Gets the background of the statement, exactly as saved; empty when there is none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the picked cell of the matrix, or <see langword="null"/> when the risk is not rated.
    /// </summary>
    public required RiskRatingModel? Rating { get; init; }

    /// <summary>
    /// Gets the known impact in man-hours, which replaces the share of the rating in calculations, or <see langword="null"/>.
    /// </summary>
    public required decimal? ImpactMh { get; init; }

    /// <summary>
    /// Gets what the team does about the risk, or <see langword="null"/>.
    /// </summary>
    public required RiskResponseModel? Response { get; init; }

    /// <summary>
    /// Gets the note about the response, exactly as saved; empty when there is none. It can exist without a response.
    /// </summary>
    public required string ResponseNote { get; init; } = string.Empty;

    /// <summary>
    /// Gets the linked work item of the project, or <see langword="null"/>.
    /// </summary>
    public required Guid? WorkItemId { get; init; }

    /// <summary>
    /// Gets the linked boundary of the project, or <see langword="null"/>.
    /// </summary>
    public required Guid? BoundaryId { get; init; }

    /// <summary>
    /// Gets the own module, or <see langword="null"/> when there is none.
    /// </summary>
    public required Guid? ModuleId { get; init; }
}
