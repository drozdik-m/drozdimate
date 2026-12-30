using Drozdimate.Domain.Projects.Risks;

namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// The numbers of all risks together.
/// </summary>
/// <param name="Reserve">The risk reserve, and how many risks it leaves out.</param>
/// <param name="ReserveShare">The reserve in percent of the expected effort; <see langword="null"/> without a reserve or without an effort above 0.</param>
/// <param name="CountByLevel">The number of rated risks for every level, also for one without risks.</param>
/// <param name="Cases">How much effort the project may take with risks; empty when nothing is estimated or no risk counts.</param>
public sealed record RiskSummary(RiskReserve Reserve, double? ReserveShare, IReadOnlyDictionary<RiskLevel, int> CountByLevel, IReadOnlyList<RiskCase> Cases);
