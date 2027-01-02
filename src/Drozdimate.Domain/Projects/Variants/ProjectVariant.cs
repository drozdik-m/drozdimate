using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// A version of the project that could be delivered: everything without a module, and the modules it contains.
/// </summary>
/// <remarks>
/// Only <see cref="VariantPlan"/> creates and changes variants, so it can keep names unique and positions without gaps.
/// </remarks>
public class ProjectVariant : IDomainEntity<Guid>
{
    private readonly List<ProjectVariantModule> _modules = [];

    private ProjectVariant()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the place in the list, from 1 to the number of variants.
    /// </summary>
    public int Position { get; private set; }

    /// <summary>
    /// Gets the name, unique among the variants of the project.
    /// </summary>
    public VariantName Name { get; private set; } = VariantName.Empty;

    /// <summary>
    /// Gets the entries of the modules the variant contains, in no particular order.
    /// </summary>
    public IReadOnlyList<ProjectVariantModule> Modules => _modules;

    /// <summary>
    /// Gets the modules the variant contains, each once and in no particular order.
    /// </summary>
    public IEnumerable<Guid> ModuleIds => _modules.Select(e => e.ModuleId);

    /// <summary>
    /// Gets the version of the name, regenerated when it changes.
    /// </summary>
    /// <remarks>
    /// Adding or removing a module leaves it alone: two members who do the same have the same result.
    /// </remarks>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Creates a variant.
    /// </summary>
    /// <param name="position">The place in the list.</param>
    /// <param name="name">The name.</param>
    /// <param name="moduleIds">The modules of the same project that it contains, each once.</param>
    /// <returns>The variant.</returns>
    internal static ProjectVariant Create(int position, VariantName name, IEnumerable<Guid> moduleIds)
    {
        var variant = new ProjectVariant { Position = position, Name = name };
        variant._modules.AddRange(moduleIds.Select(ProjectVariantModule.Create));
        return variant;
    }

    /// <summary>
    /// Replaces the name and regenerates the version.
    /// </summary>
    /// <param name="name">The new name.</param>
    internal void Rename(VariantName name)
    {
        Name = name;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Adds or removes a module; the version stays.
    /// </summary>
    /// <param name="moduleId">A module of the same project.</param>
    /// <param name="isIncluded">Whether the variant contains it afterwards.</param>
    /// <returns><see langword="false"/> when that was the case before, so nothing changed.</returns>
    internal bool Include(Guid moduleId, bool isIncluded)
    {
        if (_modules.Exists(e => e.ModuleId == moduleId) == isIncluded)
        {
            return false;
        }

        if (isIncluded)
        {
            _modules.Add(ProjectVariantModule.Create(moduleId));
        }
        else
        {
            _modules.RemoveAll(e => e.ModuleId == moduleId);
        }

        return true;
    }

    /// <summary>
    /// Changes the place; the version stays.
    /// </summary>
    /// <param name="position">The new place in the list.</param>
    internal void SetPosition(int position) => Position = position;
}
