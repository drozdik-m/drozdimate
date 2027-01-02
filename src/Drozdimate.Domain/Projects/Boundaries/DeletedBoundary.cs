namespace Drozdimate.Domain.Projects.Boundaries;

/// <summary>
/// A copy of a removed boundary, holding what is needed to put it back.
/// </summary>
/// <remarks>
/// Content added to <see cref="ProjectBoundary"/> later must be added here too, or an undo would lose it. A unit test compares the two.
/// </remarks>
/// <param name="Type">The type.</param>
/// <param name="PreviousBoundaryIds">The boundaries of the type that were before the removed one, the nearest first.</param>
/// <param name="Text">The statement.</param>
/// <param name="Description">The background.</param>
/// <param name="SourceDocumentId">The document it came from, or <see langword="null"/>.</param>
/// <param name="ModuleId">The own module, or <see langword="null"/>.</param>
/// <param name="LinkedRiskIds">The risks that lost their link to the boundary.</param>
public sealed record DeletedBoundary(
    BoundaryType Type,
    IReadOnlyList<Guid> PreviousBoundaryIds,
    BoundaryText Text,
    BoundaryDescription Description,
    Guid? SourceDocumentId,
    Guid? ModuleId,
    IReadOnlyList<Guid> LinkedRiskIds);
