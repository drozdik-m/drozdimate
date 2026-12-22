using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// A large part of a project's work that needs its own speciality, such as analysis, design or implementation.
/// </summary>
/// <remarks>
/// Only <see cref="Project"/> creates and changes areas, so it can keep names unique and positions without gaps.
/// Later features attach requirements, work breakdowns and estimates to an area.
/// </remarks>
public class ProjectArea : IDomainEntity<Guid>
{
    private ProjectArea()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the area's name, unique within its project.
    /// </summary>
    public ProjectAreaName Name { get; private set; } = ProjectAreaName.Empty;

    /// <summary>
    /// Gets what work the area covers; may be empty.
    /// </summary>
    public ProjectAreaDescription Description { get; private set; } = ProjectAreaDescription.Empty;

    /// <summary>
    /// Gets the share of the project's effort that estimates will recommend for the area.
    /// </summary>
    public WorkloadShare TargetWorkloadShare { get; private set; } = WorkloadShare.Empty;

    /// <summary>
    /// Gets the area's place in the project's order, from 1 to the number of areas.
    /// </summary>
    public int Position { get; private set; }

    /// <summary>
    /// Gets the version of the area's content, regenerated when its name, description or share change.
    /// </summary>
    /// <remarks>
    /// A move does not change it, so a person's unsaved edits of an area can still be saved after someone reorders the list.
    /// </remarks>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Creates an area at a position.
    /// </summary>
    /// <param name="definition">The area's content.</param>
    /// <param name="position">The area's place in the order.</param>
    /// <returns>The area.</returns>
    internal static ProjectArea Create(ProjectAreaDefinition definition, int position) => new()
    {
        Name = definition.Name,
        Description = definition.Description,
        TargetWorkloadShare = definition.TargetWorkloadShare,
        Position = position,
    };

    /// <summary>
    /// Replaces the area's content and regenerates its version.
    /// </summary>
    /// <param name="definition">The new content.</param>
    internal void Update(ProjectAreaDefinition definition)
    {
        Name = definition.Name;
        Description = definition.Description;
        TargetWorkloadShare = definition.TargetWorkloadShare;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Moves the area to another place in the order; its version stays.
    /// </summary>
    /// <param name="position">The new place.</param>
    internal void SetPosition(int position) => Position = position;
}
