namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// The effort to keep aside for the risks of a project. It is no part of any estimate or total.
/// </summary>
/// <remarks>
/// A risk that cannot be calculated is counted but never treated as 0, so a reserve cannot look finished while it is too low.
/// </remarks>
/// <param name="RiskCount">The number of risks.</param>
/// <param name="NotRatedCount">The number of risks without a rating.</param>
/// <param name="WithoutImpactCount">The number of rated risks without a known impact, while nothing in the project is estimated.</param>
/// <param name="Effort">The expected extra effort of all other risks in man-hours; <see langword="null"/> when there are none.</param>
public sealed record RiskReserve(int RiskCount, int NotRatedCount, int WithoutImpactCount, double? Effort)
{
    /// <summary>
    /// Adds up risks.
    /// </summary>
    /// <param name="risks">The risks.</param>
    /// <param name="projectEffort">The expected effort of the project in man-hours, or <see langword="null"/> when nothing is estimated.</param>
    /// <returns>The reserve.</returns>
    internal static RiskReserve Of(IEnumerable<ProjectRisk> risks, double? projectEffort)
    {
        var (riskCount, notRatedCount, withoutImpactCount) = (0, 0, 0);
        double? effort = null;
        foreach (var risk in risks)
        {
            riskCount++;
            if (risk.Rating is null)
            {
                notRatedCount++;
            }
            else if (risk.EffortIn(projectEffort).Expected is { } expected)
            {
                effort = (effort ?? 0) + expected;
            }
            else
            {
                withoutImpactCount++;
            }
        }

        return new RiskReserve(riskCount, notRatedCount, withoutImpactCount, effort);
    }
}
