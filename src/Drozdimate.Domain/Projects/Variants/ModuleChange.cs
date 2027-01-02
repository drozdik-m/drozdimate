namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// A change of the own module of a work item.
/// </summary>
/// <param name="WorkItemId">The work item.</param>
/// <param name="ModuleId">Its own module now, or <see langword="null"/>.</param>
/// <param name="PreviousModuleId">Its own module before, or <see langword="null"/>.</param>
/// <param name="Version">The new <see cref="WorkItems.ProjectWorkItem.ModuleConcurrencyToken"/>.</param>
public sealed record ModuleChange(Guid WorkItemId, Guid? ModuleId, Guid? PreviousModuleId, Guid Version);
