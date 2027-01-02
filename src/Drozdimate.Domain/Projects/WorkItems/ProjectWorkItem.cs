using Drozdimate.Domain.Projects.Estimation;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.WorkItems;

/// <summary>
/// A piece of work that needs to get done, placed in the tree of one project area.
/// </summary>
/// <remarks>
/// An item with children is a branch, one without is a leaf; <see cref="WorkBreakdown.IsBranch"/> derives it.
/// Only <see cref="Project"/> creates and changes items, through its <see cref="WorkBreakdown"/>, which keeps the tree valid.
/// </remarks>
public class ProjectWorkItem : IDomainEntity<Guid>
{
    private ProjectWorkItem()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the area the item belongs to; the same as its parent's.
    /// </summary>
    public Guid AreaId { get; private set; }

    /// <summary>
    /// Gets the item this one is a part of; <see langword="null"/> at the top level of the area.
    /// </summary>
    public Guid? ParentWorkItemId { get; private set; }

    /// <summary>
    /// Gets the item's place among its siblings, from 1 to their number.
    /// </summary>
    public int Position { get; private set; }

    /// <summary>
    /// Gets the item's name.
    /// </summary>
    public WorkItemName Name { get; private set; } = WorkItemName.Empty;

    /// <summary>
    /// Gets the item's description; may be empty.
    /// </summary>
    public WorkItemDescription Description { get; private set; } = WorkItemDescription.Empty;

    /// <summary>
    /// Gets the version of the item's content, regenerated when its name or description changes.
    /// </summary>
    /// <remarks>
    /// A move does not change it, so a person's unsaved text can still be saved after someone moves the item.
    /// </remarks>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the item's estimate; <see langword="null"/> when it is not estimated.
    /// </summary>
    /// <remarks>
    /// Only the estimates of leaves count. An item that becomes a branch keeps its estimate, so it is back when the item becomes a leaf again.
    /// </remarks>
    public ThreePointEstimate? Estimate { get; private set; }

    /// <summary>
    /// Gets the version of the estimate, regenerated when the estimate is stored or removed.
    /// </summary>
    /// <remarks>
    /// It is separate from <see cref="ConcurrencyToken"/>, so one person can estimate an item while another one describes it.
    /// </remarks>
    public Guid EstimateConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the item's own module, or <see langword="null"/>.
    /// </summary>
    /// <remarks>
    /// Everything below the item follows it, so no item below has one of its own. <see cref="WorkBreakdown.ModuleOf"/> also finds the module an item follows.
    /// </remarks>
    public Guid? ModuleId { get; private set; }

    /// <summary>
    /// Gets the version of the own module, regenerated whenever it is set or removed.
    /// </summary>
    /// <remarks>
    /// It is separate from <see cref="ConcurrencyToken"/> and <see cref="EstimateConcurrencyToken"/>, so an assignment never refuses another member's edit, nor the other way round.
    /// </remarks>
    public Guid ModuleConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Creates an item at a place in the tree.
    /// </summary>
    /// <param name="areaId">The area.</param>
    /// <param name="parentWorkItemId">The parent, or <see langword="null"/> at the top level.</param>
    /// <param name="position">The place among the siblings.</param>
    /// <param name="name">The name.</param>
    /// <param name="description">The description.</param>
    /// <param name="estimate">The estimate, or <see langword="null"/> when the item is not estimated.</param>
    /// <param name="moduleId">The own module, or <see langword="null"/>.</param>
    /// <returns>The item.</returns>
    internal static ProjectWorkItem Create(
        Guid areaId, Guid? parentWorkItemId, int position, WorkItemName name, WorkItemDescription description, ThreePointEstimate? estimate, Guid? moduleId) => new()
    {
        AreaId = areaId,
        ParentWorkItemId = parentWorkItemId,
        Position = position,
        Name = name,
        Description = description,
        Estimate = estimate,
        ModuleId = moduleId,
    };

    /// <summary>
    /// Replaces the name and regenerates the version.
    /// </summary>
    /// <param name="name">The new name.</param>
    internal void Rename(WorkItemName name)
    {
        Name = name;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Replaces the description and regenerates the version.
    /// </summary>
    /// <param name="description">The new description.</param>
    internal void Describe(WorkItemDescription description)
    {
        Description = description;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Replaces or removes the estimate and regenerates its version.
    /// </summary>
    /// <param name="estimate">The new estimate, or <see langword="null"/> to remove it.</param>
    internal void SetEstimate(ThreePointEstimate? estimate)
    {
        Estimate = estimate;
        EstimateConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Sets or removes the own module and regenerates its version. The module it already has changes nothing.
    /// </summary>
    /// <param name="moduleId">A module of the project, or <see langword="null"/> for none.</param>
    internal void AssignTo(Guid? moduleId)
    {
        if (ModuleId == moduleId)
        {
            return;
        }

        ModuleId = moduleId;
        ModuleConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Shifts the item among its siblings; its version stays.
    /// </summary>
    /// <param name="position">The new place.</param>
    internal void SetPosition(int position) => Position = position;

    /// <summary>
    /// Puts the item under another parent; its version stays.
    /// </summary>
    /// <param name="parentWorkItemId">The new parent, or <see langword="null"/> at the top level.</param>
    /// <param name="position">The place among the new siblings.</param>
    internal void SetPlace(Guid? parentWorkItemId, int position)
    {
        ParentWorkItemId = parentWorkItemId;
        Position = position;
    }

    /// <summary>
    /// Assigns the item to an area, when its subtree moves there; its version stays.
    /// </summary>
    /// <param name="areaId">The new area.</param>
    internal void SetArea(Guid areaId) => AreaId = areaId;
}
