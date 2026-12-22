namespace Drozdimate.Domain.Projects;

/// <summary>
/// The content of an area: what a person enters to create an area or to change one.
/// </summary>
/// <remarks>
/// It holds only valid values, so it has no rules of its own. The rules that span areas, such as unique names, belong to <see cref="Project"/>.
/// </remarks>
/// <param name="Name">The area's name.</param>
/// <param name="Description">The area's description.</param>
/// <param name="TargetWorkloadShare">The area's share of the project's effort.</param>
public sealed record ProjectAreaDefinition(ProjectAreaName Name, ProjectAreaDescription Description, WorkloadShare TargetWorkloadShare);
