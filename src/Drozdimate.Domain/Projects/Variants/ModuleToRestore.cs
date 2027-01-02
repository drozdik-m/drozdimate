namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// The own module that a work item lost when an item above it got one.
/// </summary>
/// <param name="WorkItemId">The work item.</param>
/// <param name="ModuleId">The module it had.</param>
/// <param name="ExpectedVersion">The <see cref="WorkItems.ProjectWorkItem.ModuleConcurrencyToken"/> it got when it lost the module.</param>
public sealed record ModuleToRestore(Guid WorkItemId, Guid ModuleId, Guid ExpectedVersion);
