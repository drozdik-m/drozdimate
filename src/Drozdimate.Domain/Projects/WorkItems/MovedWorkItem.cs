using Drozdimate.Domain.Projects.Variants;

namespace Drozdimate.Domain.Projects.WorkItems;

/// <summary>
/// The result of moving an item with everything below it.
/// </summary>
/// <param name="Item">The moved item.</param>
/// <param name="ModuleChanges">The own modules the move removed, because the items now follow another one.</param>
public sealed record MovedWorkItem(ProjectWorkItem Item, IReadOnlyList<ModuleChange> ModuleChanges);
