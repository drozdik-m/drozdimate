namespace Drozdimate.Domain.Projects.WorkItems;

/// <summary>
/// The result of putting removed items back.
/// </summary>
/// <param name="Items">The new items, each parent before its children.</param>
/// <param name="NewIds">The new id of each item by the id it had before it was removed.</param>
/// <param name="AtTopLevel">Whether the items went to the end of the area's top level, because the former parent is gone or cannot hold them.</param>
/// <param name="ModuleRemoved">Whether an item returned without its own module, because the module no longer exists.</param>
public sealed record RestoredWorkItems(IReadOnlyList<ProjectWorkItem> Items, IReadOnlyDictionary<Guid, Guid> NewIds, bool AtTopLevel, bool ModuleRemoved);
