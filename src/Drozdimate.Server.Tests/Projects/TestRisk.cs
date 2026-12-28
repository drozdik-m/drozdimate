using Drozdimate.Domain.Projects.Risks;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// A risk of a test project.
/// </summary>
/// <param name="Text">The statement.</param>
/// <param name="Description">The background.</param>
/// <param name="Rating">The picked cell of the matrix.</param>
/// <param name="ImpactMh">The known impact in man-hours.</param>
/// <param name="Response">What the team does about it.</param>
/// <param name="ResponseNote">The details of the response.</param>
/// <param name="WorkItem">The name of the linked work item.</param>
/// <param name="Boundary">The text of the linked boundary.</param>
public sealed record TestRisk(
    string Text,
    string Description = "",
    RiskRating? Rating = null,
    decimal? ImpactMh = null,
    RiskResponse? Response = null,
    string ResponseNote = "",
    string? WorkItem = null,
    string? Boundary = null);
