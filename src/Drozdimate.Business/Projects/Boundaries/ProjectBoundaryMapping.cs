using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using MartinDrozdik.DDD.Enumerations;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Business.Projects.Boundaries;

/// <summary>
/// What the boundary requests share: the mapping between the API contracts and the domain.
/// </summary>
internal static class ProjectBoundaryMapping
{
    /// <summary>
    /// Maps one boundary.
    /// </summary>
    /// <param name="boundary">The boundary.</param>
    /// <returns>The model.</returns>
    public static ProjectBoundaryModel ToModel(ProjectBoundary boundary) => new()
    {
        Id = boundary.Id,
        Type = boundary.Type.ToStructEnum<ProjectBoundaryTypeModel>(),
        Position = boundary.Position,
        Text = boundary.Text.Value,
        Description = boundary.Description.Value,
        SourceDocumentId = boundary.SourceDocumentId,
        Version = boundary.ConcurrencyToken,
        ModuleId = boundary.ModuleId,
        ModuleVersion = boundary.ModuleConcurrencyToken,
    };

    /// <summary>
    /// Maps several boundaries.
    /// </summary>
    /// <param name="boundaries">The boundaries, in their order.</param>
    /// <returns>The model.</returns>
    public static ProjectBoundariesModel ToModel(IEnumerable<ProjectBoundary> boundaries) => new() { Items = [.. boundaries.Select(ToModel)] };

    /// <summary>
    /// Maps the copy of a deleted boundary.
    /// </summary>
    /// <param name="deleted">The copy.</param>
    /// <returns>The model the person's browser keeps for the undo.</returns>
    public static DeletedProjectBoundaryModel ToModel(DeletedBoundary deleted) => new()
    {
        Type = deleted.Type.ToStructEnum<ProjectBoundaryTypeModel>(),
        PreviousBoundaryIds = deleted.PreviousBoundaryIds,
        Text = deleted.Text.Value,
        Description = deleted.Description.Value,
        SourceDocumentId = deleted.SourceDocumentId,
        ModuleId = deleted.ModuleId,
        LinkedRiskIds = deleted.LinkedRiskIds,
    };

    /// <summary>
    /// Maps the copy the browser sent back.
    /// </summary>
    /// <param name="request">The request of the undo.</param>
    /// <returns>The copy.</returns>
    /// <exception cref="BusinessRuleValidationException">The text or the description breaks its rule.</exception>
    public static DeletedBoundary ToDeletedBoundary(RestoreProjectBoundaryRequest request) => new(
        BoundaryType.FromStructEnum(request.Type),
        request.PreviousBoundaryIds,
        BoundaryText.CreateOrThrow(request.Text),
        BoundaryDescription.CreateOrThrow(request.Description),
        request.SourceDocumentId,
        request.ModuleId,
        request.LinkedRiskIds);
}
