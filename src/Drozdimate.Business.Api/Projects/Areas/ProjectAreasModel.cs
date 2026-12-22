namespace Drozdimate.Business.Api.Projects.Areas;

/// <summary>
/// All areas of a project in their order, with the list version and the share total.
/// </summary>
/// <remarks>
/// Every area request answers with it, so the caller always holds the current list version.
/// </remarks>
public class ProjectAreasModel
{
    /// <summary>
    /// Gets the version of the area list. Moves send it back; the server refuses a move with
    /// <see cref="ProjectAreaErrorCodes.AreasChanged"/> when any area changed in between.
    /// </summary>
    public required Guid Version { get; init; }

    /// <summary>
    /// Gets the sum of the areas' shares, in percent; 0 without areas.
    /// </summary>
    public required int ShareTotal { get; init; }

    /// <summary>
    /// Gets a value indicating whether the project has areas and their shares total exactly 100 %.
    /// </summary>
    public required bool SharesComplete { get; init; }

    /// <summary>
    /// Gets the areas, ordered by <see cref="ProjectAreaModel.Position"/>.
    /// </summary>
    public required IReadOnlyList<ProjectAreaModel> Items { get; init; } = [];
}
