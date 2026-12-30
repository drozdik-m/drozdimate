using Drozdimate.Business.Api.Projects.Risks;

namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// One risk with the extra effort it stands for.
/// </summary>
public class ExportRiskModel
{
    /// <summary>
    /// Gets the risk id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the text.
    /// </summary>
    public required string Text { get; init; } = string.Empty;

    /// <summary>
    /// Gets the description; empty when there is none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the likelihood and the impact; <see langword="null"/> while the risk is not rated.
    /// </summary>
    public required RiskRatingModel? Rating { get; init; }

    /// <summary>
    /// Gets how much the risk deserves attention; <see langword="null"/> while it is not rated.
    /// </summary>
    public required RiskLevelModel? Level { get; init; }

    /// <summary>
    /// Gets the extra effort if the risk happens, in man-hours; <see langword="null"/> while it is not known.
    /// </summary>
    public required double? Impact { get; init; }

    /// <summary>
    /// Gets a value indicating whether a person entered the impact in man-hours, instead of deriving it from the rating.
    /// </summary>
    public required bool IsImpactEntered { get; init; }

    /// <summary>
    /// Gets the impact weighted by the probability, in man-hours; <see langword="null"/> while it is not known.
    /// </summary>
    public required double? Expected { get; init; }

    /// <summary>
    /// Gets what the team does about it; <see langword="null"/> while nobody has decided.
    /// </summary>
    public required RiskResponseModel? Response { get; init; }

    /// <summary>
    /// Gets the note of the response; empty when there is none.
    /// </summary>
    public required string ResponseNote { get; init; } = string.Empty;

    /// <summary>
    /// Gets the id of the linked work item, which is in the same answer; <see langword="null"/> without one.
    /// </summary>
    public required Guid? WorkItemId { get; init; }

    /// <summary>
    /// Gets the id of the linked boundary, which is in the same answer; <see langword="null"/> without one.
    /// </summary>
    public required Guid? BoundaryId { get; init; }
}
