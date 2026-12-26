namespace Drozdimate.Business.Seeds;

/// <summary>
/// The estimate of a seeded work item, in man-hours.
/// </summary>
/// <param name="Optimistic">The effort if everything goes well.</param>
/// <param name="MostLikely">The most probable effort.</param>
/// <param name="Pessimistic">The effort if most things go wrong.</param>
internal sealed record SeedEstimate(decimal Optimistic, decimal MostLikely, decimal Pessimistic);
