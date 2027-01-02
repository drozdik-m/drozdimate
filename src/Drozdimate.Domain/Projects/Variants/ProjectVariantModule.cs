using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// A module that a variant contains.
/// </summary>
public class ProjectVariantModule : IDomainEntity<Guid>
{
    private ProjectVariantModule()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the module.
    /// </summary>
    public Guid ModuleId { get; private set; }

    /// <summary>
    /// Creates the entry of a module in a variant.
    /// </summary>
    /// <param name="moduleId">A module of the same project.</param>
    /// <returns>The entry.</returns>
    internal static ProjectVariantModule Create(Guid moduleId) => new() { ModuleId = moduleId };
}
