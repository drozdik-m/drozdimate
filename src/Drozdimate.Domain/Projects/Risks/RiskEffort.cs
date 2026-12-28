namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// The extra effort of one risk in man-hours. The numbers are not rounded.
/// </summary>
/// <param name="Impact">The extra effort if the risk happens, or <see langword="null"/> when it cannot be calculated.</param>
/// <param name="Expected">The impact weighted by the probability of the risk, or <see langword="null"/> without a rating or an impact.</param>
public sealed record RiskEffort(double? Impact, double? Expected);
