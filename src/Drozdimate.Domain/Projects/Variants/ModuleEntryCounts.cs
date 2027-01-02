namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// How many entries have a module, their own or one they follow.
/// </summary>
/// <param name="WorkItems">The number of work items without children.</param>
/// <param name="Risks">The number of risks.</param>
/// <param name="Boundaries">The number of boundaries.</param>
public sealed record ModuleEntryCounts(int WorkItems, int Risks, int Boundaries);
