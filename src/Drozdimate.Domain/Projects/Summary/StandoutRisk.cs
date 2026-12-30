using Drozdimate.Domain.Projects.Risks;

namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// A risk that costs much on average.
/// </summary>
/// <param name="Risk">The risk, which is rated.</param>
/// <param name="Impact">The extra effort if it happens, in man-hours.</param>
/// <param name="Expected">The impact weighted by the probability, in man-hours.</param>
/// <param name="ShareOfProject">The expected extra effort in percent of the expected effort of the project.</param>
public sealed record StandoutRisk(ProjectRisk Risk, double Impact, double Expected, double ShareOfProject);
