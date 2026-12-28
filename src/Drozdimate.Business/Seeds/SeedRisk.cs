using Drozdimate.Domain.Projects.Risks;

namespace Drozdimate.Business.Seeds;

/// <summary>
/// A risk of a seeded project.
/// </summary>
/// <param name="Text">What may happen, and why.</param>
internal sealed record SeedRisk(string Text)
{
    /// <summary>
    /// Gets the background of the risk; may be empty.
    /// </summary>
    public string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the cell of the matrix, if the risk is rated.
    /// </summary>
    public RiskRating? Rating { get; init; }

    /// <summary>
    /// Gets the known impact in man-hours, if there is one.
    /// </summary>
    public decimal? ImpactMh { get; init; }

    /// <summary>
    /// Gets what the team does about the risk, if it is decided.
    /// </summary>
    public RiskResponse? Response { get; init; }

    /// <summary>
    /// Gets the note about the response; may be empty.
    /// </summary>
    public string ResponseNote { get; init; } = string.Empty;

    /// <summary>
    /// Gets the names that lead to the linked work item, from its area down; empty without a link.
    /// </summary>
    public IReadOnlyList<string> WorkItem { get; init; } = [];

    /// <summary>
    /// Gets the text of the linked boundary, if there is one.
    /// </summary>
    public string? Boundary { get; init; }
}
