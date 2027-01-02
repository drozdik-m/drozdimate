namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// A copy of a removed risk, holding what is needed to put it back.
/// </summary>
/// <remarks>
/// Content added to <see cref="ProjectRisk"/> later must be added here too, or an undo and a copy would lose it. A unit test compares the two.
/// </remarks>
/// <param name="PreviousRiskIds">The risks that were before the removed one, the nearest first.</param>
/// <param name="Text">The statement.</param>
/// <param name="Description">The background.</param>
/// <param name="Rating">The picked cell of the matrix, or <see langword="null"/>.</param>
/// <param name="ImpactMh">The known impact in man-hours, or <see langword="null"/>.</param>
/// <param name="Response">What the team does about it, or <see langword="null"/>.</param>
/// <param name="ResponseNote">The details of the response.</param>
/// <param name="WorkItemId">The linked work item, or <see langword="null"/>.</param>
/// <param name="BoundaryId">The linked boundary, or <see langword="null"/>.</param>
/// <param name="ModuleId">The own module, or <see langword="null"/>.</param>
public sealed record DeletedRisk(
    IReadOnlyList<Guid> PreviousRiskIds,
    RiskText Text,
    RiskDescription Description,
    RiskRating? Rating,
    RiskImpactMh? ImpactMh,
    RiskResponse? Response,
    RiskResponseNote ResponseNote,
    Guid? WorkItemId,
    Guid? BoundaryId,
    Guid? ModuleId);
