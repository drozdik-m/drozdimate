using Drozdimate.Business.Api.Projects.Variants;

namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// One risk of a project, as a row of the Risks section and its details show it.
/// </summary>
/// <remarks>
/// It holds no calculated number, because an answer about one risk would be out of date after the next estimate.
/// </remarks>
public class ProjectRiskModel
{
    /// <summary>
    /// Gets the risk's id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the place in the list, from 1 to the number of risks.
    /// </summary>
    public required int Position { get; init; }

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
    /// Gets the version of the content. Every change of a value sends it back; the server refuses it with <see cref="ProjectRiskErrorCodes.RiskChanged"/>
    /// when someone changed the risk in between. A move does not change it, and neither does a link that disappears with its work item or boundary.
    /// </summary>
    public required Guid Version { get; init; }

    /// <summary>
    /// Gets the own module of the risk, or <see langword="null"/>. A risk without one follows its work item.
    /// </summary>
    public required Guid? ModuleId { get; init; }

    /// <summary>
    /// Gets the version of the own module. An assignment sends it back; the server refuses it with <see cref="ProjectVariantErrorCodes.EntryModuleChanged"/>
    /// when someone changed the module in between. No other change of the risk needs it.
    /// </summary>
    public required Guid ModuleVersion { get; init; }
}
